package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.ArchivoDescargadoDTO;
import com.duoc.aquachile.dto.CarpetaPostulanteDTO;
import com.duoc.aquachile.model.TipoArchivoCarpeta;
import com.duoc.aquachile.service.CarpetaPostulanteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * Carpeta privada del postulante (EFT-E07). Todo exige JWT; JEFATURA no tiene acceso
 * (ni lectura ni escritura) porque son datos personales y clínicos que no necesita para supervisar.
 *
 * Permisos (mínimo privilegio):
 * - Ver carpeta y descargar CV / informe: ADMIN, PSICOLOGO, ANALISTA.
 * - Descargar anotaciones/transcripción: ADMIN, PSICOLOGO (notas clínicas de la entrevista).
 * - Subir informe y anotaciones: ADMIN, PSICOLOGO.
 */
@RestController
@RequestMapping("/api/solicitudes/{id}/carpeta")
@Tag(name = "Carpeta del postulante", description = "CV, informe psicolaboral y anotaciones/transcripción (EFT-E07)")
public class CarpetaController {

    private final CarpetaPostulanteService carpetaService;

    public CarpetaController(CarpetaPostulanteService carpetaService) {
        this.carpetaService = carpetaService;
    }

    @Operation(summary = "Lista los archivos de la carpeta privada del postulante")
    @PreAuthorize("hasAnyRole('ADMIN', 'PSICOLOGO', 'ANALISTA')")
    @GetMapping
    public ResponseEntity<CarpetaPostulanteDTO> listar(@PathVariable Long id) {
        return ResponseEntity.ok(carpetaService.obtenerCarpeta(id));
    }

    @Operation(summary = "Sube o reemplaza el informe psicolaboral (PDF o DOCX)")
    @PreAuthorize("hasAnyRole('ADMIN', 'PSICOLOGO')")
    @PostMapping(value = "/informe", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CarpetaPostulanteDTO> subirInforme(
            @PathVariable Long id,
            @RequestPart("archivo") MultipartFile archivo) {
        return ResponseEntity.ok(carpetaService.subirInforme(id, archivo));
    }

    @Operation(summary = "Sube o reemplaza anotaciones/transcripción (PDF, DOCX o TXT). Exige autorizacionTranscripcion=true")
    @PreAuthorize("hasAnyRole('ADMIN', 'PSICOLOGO')")
    @PostMapping(value = "/anotaciones", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CarpetaPostulanteDTO> subirAnotaciones(
            @PathVariable Long id,
            @RequestPart("archivo") MultipartFile archivo,
            @RequestParam(value = "autorizacionTranscripcion", required = false) Boolean autorizacionTranscripcion) {
        return ResponseEntity.ok(carpetaService.subirAnotaciones(id, archivo, autorizacionTranscripcion));
    }

    @Operation(summary = "Descarga el CV")
    @PreAuthorize("hasAnyRole('ADMIN', 'PSICOLOGO', 'ANALISTA')")
    @GetMapping("/cv")
    public ResponseEntity<byte[]> descargarCv(@PathVariable Long id) {
        return responder(carpetaService.descargar(id, TipoArchivoCarpeta.CV));
    }

    @Operation(summary = "Descarga el informe psicolaboral")
    @PreAuthorize("hasAnyRole('ADMIN', 'PSICOLOGO', 'ANALISTA')")
    @GetMapping("/informe")
    public ResponseEntity<byte[]> descargarInforme(@PathVariable Long id) {
        return responder(carpetaService.descargar(id, TipoArchivoCarpeta.INFORME));
    }

    @Operation(summary = "Descarga las anotaciones/transcripción de la entrevista")
    @PreAuthorize("hasAnyRole('ADMIN', 'PSICOLOGO')")
    @GetMapping("/anotaciones")
    public ResponseEntity<byte[]> descargarAnotaciones(@PathVariable Long id) {
        return responder(carpetaService.descargar(id, TipoArchivoCarpeta.ANOTACIONES));
    }

    private ResponseEntity<byte[]> responder(ArchivoDescargadoDTO archivo) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(archivo.contentType()));
        headers.setContentDisposition(ContentDisposition.attachment().filename(archivo.nombre()).build());
        headers.setCacheControl("no-store");
        return ResponseEntity.ok().headers(headers).body(archivo.contenido());
    }
}
