package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.ArchivoDescargadoDTO;
import com.duoc.aquachile.dto.CarpetaPostulanteDTO;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.model.TipoArchivoCarpeta;
import com.duoc.aquachile.repository.SolicitudRepository;
import com.duoc.aquachile.service.integration.SupabaseStorageService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Carpeta privada del postulante (EFT-E07): CV + informe psicolaboral + anotaciones/transcripción,
 * todos en la misma carpeta {nombre}_{uuid} del bucket privado cv_candidatos de Supabase.
 *
 * Reglas:
 * - Informe: PDF o DOCX. Anotaciones/transcripción: PDF, DOCX o TXT.
 * - Tamaño máximo configurable (carpeta.max-mb, 10 MB por defecto).
 * - Se valida la extensión y además la "firma" real del archivo (magic bytes), para que un .exe
 *   renombrado a .pdf no pase.
 * - Las anotaciones/transcripción solo se guardan si viene autorizacionTranscripcion=true, y ese
 *   consentimiento queda registrado en la solicitud.
 */
@Service
public class CarpetaPostulanteService {

    static final String NOMBRE_INFORME = "informe_psicolaboral";
    static final String NOMBRE_ANOTACIONES = "anotaciones_entrevista";

    private static final Set<String> FORMATOS_INFORME = Set.of("pdf", "docx");
    private static final Set<String> FORMATOS_ANOTACIONES = Set.of("pdf", "docx", "txt");

    private static final Map<String, String> CONTENT_TYPES = Map.of(
            "pdf", "application/pdf",
            "docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "txt", "text/plain"
    );

    private final SolicitudRepository solicitudRepository;
    private final SupabaseStorageService storageService;
    private final long maxBytes;

    public CarpetaPostulanteService(
            SolicitudRepository solicitudRepository,
            SupabaseStorageService storageService,
            @Value("${carpeta.max-mb:10}") long maxMb) {
        this.solicitudRepository = solicitudRepository;
        this.storageService = storageService;
        this.maxBytes = maxMb * 1024 * 1024;
    }

    @Transactional(readOnly = true)
    public CarpetaPostulanteDTO obtenerCarpeta(Long solicitudId) {
        return aDto(buscar(solicitudId));
    }

    @Transactional
    public CarpetaPostulanteDTO subirInforme(Long solicitudId, MultipartFile archivo) {
        SolicitudEvaluacion solicitud = buscar(solicitudId);
        String extension = validarArchivo(archivo, FORMATOS_INFORME);

        String ruta = carpetaDe(solicitud) + "/" + NOMBRE_INFORME + "." + extension;
        storageService.subirArchivo(ruta, leer(archivo), CONTENT_TYPES.get(extension));

        solicitud.setUrlInforme(ruta);
        return aDto(solicitudRepository.save(solicitud));
    }

    @Transactional
    public CarpetaPostulanteDTO subirAnotaciones(Long solicitudId, MultipartFile archivo, Boolean autorizacionTranscripcion) {
        if (!Boolean.TRUE.equals(autorizacionTranscripcion)) {
            throw new IllegalArgumentException(
                    "Para guardar anotaciones o la transcripción de la entrevista debes registrar "
                            + "la autorización del postulante (autorizacionTranscripcion=true).");
        }
        SolicitudEvaluacion solicitud = buscar(solicitudId);
        String extension = validarArchivo(archivo, FORMATOS_ANOTACIONES);

        String ruta = carpetaDe(solicitud) + "/" + NOMBRE_ANOTACIONES + "." + extension;
        storageService.subirArchivo(ruta, leer(archivo), CONTENT_TYPES.get(extension));

        solicitud.setUrlAnotaciones(ruta);
        solicitud.setAutorizacionTranscripcion(true);
        return aDto(solicitudRepository.save(solicitud));
    }

    @Transactional(readOnly = true)
    public ArchivoDescargadoDTO descargar(Long solicitudId, TipoArchivoCarpeta tipo) {
        SolicitudEvaluacion solicitud = buscar(solicitudId);
        String ruta = rutaDe(solicitud, tipo);
        if (ruta == null || ruta.isBlank()) {
            throw new ResourceNotFoundException("La carpeta del postulante no tiene " + etiqueta(tipo) + ".");
        }
        byte[] bytes = storageService.descargarArchivo(ruta);
        String nombre = ruta.substring(ruta.lastIndexOf('/') + 1);
        String contentType = CONTENT_TYPES.getOrDefault(extensionDe(nombre), "application/octet-stream");
        return new ArchivoDescargadoDTO(nombre, contentType, bytes);
    }

    // ----------------------------------------------------------------------------------------

    private SolicitudEvaluacion buscar(Long solicitudId) {
        return solicitudRepository.findById(solicitudId)
                .orElseThrow(() -> new ResourceNotFoundException("Solicitud no encontrada con ID: " + solicitudId));
    }

    /**
     * Carpeta del postulante: se reutiliza la del CV ({nombre}_{uuid}/cv.pdf). Si el postulante no
     * subió CV (solicitud creada internamente), se usa la de un archivo previo o se crea una nueva.
     */
    String carpetaDe(SolicitudEvaluacion solicitud) {
        String urlCv = solicitud.getCandidato() != null ? solicitud.getCandidato().getUrlCv() : null;
        for (String ruta : new String[]{urlCv, solicitud.getUrlInforme(), solicitud.getUrlAnotaciones()}) {
            if (ruta != null && ruta.contains("/")) {
                return ruta.substring(0, ruta.lastIndexOf('/'));
            }
        }
        String nombre = solicitud.getCandidato() != null ? solicitud.getCandidato().getNombre() : null;
        return storageService.generarNombreCarpeta(nombre);
    }

    private String validarArchivo(MultipartFile archivo, Set<String> formatosPermitidos) {
        if (archivo == null || archivo.isEmpty()) {
            throw new IllegalArgumentException("Debes adjuntar un archivo.");
        }
        if (archivo.getSize() > maxBytes) {
            throw new IllegalArgumentException(
                    "El archivo supera el tamaño máximo permitido de " + (maxBytes / (1024 * 1024)) + " MB.");
        }
        String extension = extensionDe(archivo.getOriginalFilename());
        if (!formatosPermitidos.contains(extension)) {
            throw new IllegalArgumentException("Formato no permitido. Formatos aceptados: "
                    + String.join(", ", formatosPermitidos.stream().sorted().toList()).toUpperCase(Locale.ROOT) + ".");
        }
        if (!firmaCoincide(leer(archivo), extension)) {
            throw new IllegalArgumentException(
                    "El contenido del archivo no corresponde a un ." + extension + " válido.");
        }
        return extension;
    }

    /** Magic bytes: PDF empieza con "%PDF-", DOCX es un ZIP ("PK\u0003\u0004"), TXT no tiene bytes nulos. */
    static boolean firmaCoincide(byte[] bytes, String extension) {
        return switch (extension) {
            case "pdf" -> empiezaCon(bytes, new byte[]{'%', 'P', 'D', 'F', '-'});
            case "docx" -> empiezaCon(bytes, new byte[]{'P', 'K', 3, 4});
            case "txt" -> {
                for (byte b : bytes) {
                    if (b == 0) yield false;
                }
                yield true;
            }
            default -> false;
        };
    }

    private static boolean empiezaCon(byte[] bytes, byte[] prefijo) {
        if (bytes.length < prefijo.length) return false;
        for (int i = 0; i < prefijo.length; i++) {
            if (bytes[i] != prefijo[i]) return false;
        }
        return true;
    }

    private static String extensionDe(String nombre) {
        if (nombre == null || !nombre.contains(".")) return "";
        return nombre.substring(nombre.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
    }

    private static byte[] leer(MultipartFile archivo) {
        try {
            return archivo.getBytes();
        } catch (IOException e) {
            throw new IllegalArgumentException("No se pudo leer el archivo adjunto.");
        }
    }

    private static String rutaDe(SolicitudEvaluacion s, TipoArchivoCarpeta tipo) {
        return switch (tipo) {
            case CV -> s.getCandidato() != null ? s.getCandidato().getUrlCv() : null;
            case INFORME -> s.getUrlInforme();
            case ANOTACIONES -> s.getUrlAnotaciones();
        };
    }

    private static String etiqueta(TipoArchivoCarpeta tipo) {
        return switch (tipo) {
            case CV -> "un CV";
            case INFORME -> "un informe psicolaboral";
            case ANOTACIONES -> "anotaciones ni transcripción";
        };
    }

    private CarpetaPostulanteDTO aDto(SolicitudEvaluacion s) {
        List<CarpetaPostulanteDTO.Archivo> archivos = List.of(
                archivo(s, TipoArchivoCarpeta.CV, "cv"),
                archivo(s, TipoArchivoCarpeta.INFORME, "informe"),
                archivo(s, TipoArchivoCarpeta.ANOTACIONES, "anotaciones"));

        String carpeta = null;
        for (TipoArchivoCarpeta t : TipoArchivoCarpeta.values()) {
            String ruta = rutaDe(s, t);
            if (ruta != null && ruta.contains("/")) {
                carpeta = ruta.substring(0, ruta.lastIndexOf('/'));
                break;
            }
        }
        return new CarpetaPostulanteDTO(s.getId(), carpeta, s.isAutorizacionTranscripcion(), archivos);
    }

    private static CarpetaPostulanteDTO.Archivo archivo(SolicitudEvaluacion s, TipoArchivoCarpeta tipo, String segmento) {
        String ruta = rutaDe(s, tipo);
        boolean disponible = ruta != null && !ruta.isBlank();
        String nombre = disponible ? ruta.substring(ruta.lastIndexOf('/') + 1) : null;
        String descarga = disponible ? "/api/solicitudes/" + s.getId() + "/carpeta/" + segmento : null;
        return new CarpetaPostulanteDTO.Archivo(tipo, nombre, disponible, descarga);
    }
}
