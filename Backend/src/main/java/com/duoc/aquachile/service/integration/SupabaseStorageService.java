package com.duoc.aquachile.service.integration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.text.Normalizer;
import java.util.UUID;

@Service
public class SupabaseStorageService {

    @Value("${supabase.project.url}")
    private String supabaseUrl;

    @Value("${supabase.service.role.key}")
    private String serviceRoleKey;

    private final RestTemplate restTemplate;

    public SupabaseStorageService() {
        this.restTemplate = new RestTemplate();
    }

    /**
     * Sirve con las dos claves que entrega Supabase: la nueva secreta (sb_secret_...), que va solo en
     * el header apikey, y la legacy service_role (un JWT "eyJ..."), que además va como Bearer.
     */
    public static void autenticar(HttpHeaders headers, String clave) {
        String limpia = clave == null ? "" : clave.trim();
        headers.set("apikey", limpia);
        if (limpia.startsWith("eyJ")) {
            headers.setBearerAuth(limpia);
        }
    }

    private static final String BUCKET = "cv_candidatos";
    private static final long MAX_CV_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

    public String subirCv(MultipartFile archivo, String nombrePostulante) {
        validarArchivoPdf(archivo);

        try {
            String nombreOriginal = archivo.getOriginalFilename() != null ? archivo.getOriginalFilename() : "cv.pdf";
            String nombreLimpio = limpiarTexto(nombreOriginal);

            String rutaCarpeta = generarNombreCarpeta(nombrePostulante) + "/" + nombreLimpio;

            String endpoint = supabaseUrl + "/storage/v1/object/" + BUCKET + "/" + rutaCarpeta;

            HttpHeaders headers = new HttpHeaders();
            autenticar(headers, serviceRoleKey);
            headers.setContentType(MediaType.APPLICATION_PDF);

            HttpEntity<byte[]> requestEntity = new HttpEntity<>(archivo.getBytes(), headers);
            ResponseEntity<String> response = restTemplate.exchange(endpoint, HttpMethod.POST, requestEntity, String.class);

            if (response.getStatusCode().is2xxSuccessful()) {
                return rutaCarpeta;
            } else {
                throw new RuntimeException("Error al subir archivo a Supabase: " + response.getStatusCode());
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Excepción al subir el CV a Supabase: " + e.getMessage());
        }
    }

    private void validarArchivoPdf(MultipartFile archivo) {
        if (archivo == null || archivo.isEmpty()) {
            throw new IllegalArgumentException("El archivo CV está vacío.");
        }
        if (archivo.getSize() > MAX_CV_SIZE_BYTES) {
            throw new IllegalArgumentException("El archivo CV supera el tamaño máximo permitido de 5 MB.");
        }
        String contentType = archivo.getContentType();
        String nombre = archivo.getOriginalFilename() != null ? archivo.getOriginalFilename().toLowerCase() : "";
        boolean esPdf = "application/pdf".equalsIgnoreCase(contentType) || nombre.endsWith(".pdf");
        if (!esPdf) {
            throw new IllegalArgumentException("Formato no permitido. Solo se aceptan archivos PDF.");
        }
    }

    private String limpiarTexto(String texto) {
        return Normalizer.normalize(texto.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    /**
     * Nombre de la carpeta privada del postulante: {nombre_limpio}_{uuid8}. Es la misma regla
     * que usa el CV, para que informe y anotaciones queden juntos (EFT-E07).
     */
    public String generarNombreCarpeta(String nombrePostulante) {
        String basePostulante = (nombrePostulante != null && !nombrePostulante.isBlank())
                ? limpiarTexto(nombrePostulante).toLowerCase()
                : "postulante";
        return basePostulante + "_" + UUID.randomUUID().toString().substring(0, 8);
    }

    /**
     * Sube (o reemplaza, con x-upsert) un archivo en una ruta exacta del bucket privado.
     * La validación de formato y tamaño la hace quien llama (CarpetaPostulanteService).
     */
    public String subirArchivo(String ruta, byte[] contenido, String contentType) {
        try {
            String endpoint = supabaseUrl + "/storage/v1/object/" + BUCKET + "/" + ruta;

            HttpHeaders headers = new HttpHeaders();
            autenticar(headers, serviceRoleKey);
            headers.setContentType(MediaType.parseMediaType(contentType));
            headers.set("x-upsert", "true");

            ResponseEntity<String> response = restTemplate.exchange(
                    endpoint, HttpMethod.POST, new HttpEntity<>(contenido, headers), String.class);

            if (!response.getStatusCode().is2xxSuccessful()) {
                throw new RuntimeException("Supabase respondió " + response.getStatusCode());
            }
            return ruta;
        } catch (Exception e) {
            throw new RuntimeException("Error al subir el archivo a Supabase: " + e.getMessage());
        }
    }

    public byte[] descargarCv(String nombreArchivo) {
        return descargar(nombreArchivo, "el CV");
    }

    public byte[] descargarArchivo(String ruta) {
        return descargar(ruta, "el archivo");
    }

    private byte[] descargar(String ruta, String etiqueta) {
        try {
            String endpoint = supabaseUrl + "/storage/v1/object/" + BUCKET + "/" + ruta;

            HttpHeaders headers = new HttpHeaders();
            autenticar(headers, serviceRoleKey);

            HttpEntity<Void> requestEntity = new HttpEntity<>(headers);
            ResponseEntity<byte[]> response = restTemplate.exchange(endpoint, HttpMethod.GET, requestEntity, byte[].class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                return response.getBody();
            } else {
                throw new RuntimeException("No se pudo descargar " + etiqueta + " desde Supabase: " + response.getStatusCode());
            }
        } catch (Exception e) {
            throw new RuntimeException("Error al descargar " + etiqueta + " desde Supabase: " + e.getMessage());
        }
    }
}
