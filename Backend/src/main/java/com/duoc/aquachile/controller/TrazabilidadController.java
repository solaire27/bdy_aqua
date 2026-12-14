package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.BitacoraResponseDTO;
import com.duoc.aquachile.model.EnvioCorreo;
import com.duoc.aquachile.repository.EnvioCorreoRepository;
import com.duoc.aquachile.service.BitacoraService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Trazabilidad de una solicitud: bitácora de eventos y log de correos enviados (EFT-E08, E10).
 */
@RestController
@RequestMapping("/api/solicitudes")
@Tag(name = "Trazabilidad", description = "Bitácora de la solicitud y log de correos Resend")
public class TrazabilidadController {

    private final BitacoraService bitacoraService;
    private final EnvioCorreoRepository envioCorreoRepository;

    public TrazabilidadController(BitacoraService bitacoraService, EnvioCorreoRepository envioCorreoRepository) {
        this.bitacoraService = bitacoraService;
        this.envioCorreoRepository = envioCorreoRepository;
    }

    @Operation(summary = "Bitácora cronológica de la solicitud (cambios de estado, asignaciones, agendamientos y cierre)")
    @PreAuthorize("hasAnyRole('ADMIN', 'PSICOLOGO', 'ANALISTA', 'JEFATURA')")
    @GetMapping("/{id}/bitacora")
    public ResponseEntity<List<BitacoraResponseDTO>> bitacora(@PathVariable Long id) {
        return ResponseEntity.ok(bitacoraService.listarPorSolicitud(id));
    }

    @Operation(summary = "Log de correos enviados por Resend para la solicitud (ENVIADO / ERROR / OMITIDO)")
    @PreAuthorize("hasAnyRole('ADMIN', 'PSICOLOGO')")
    @GetMapping("/{id}/correos")
    public ResponseEntity<List<EnvioCorreo>> correos(@PathVariable Long id) {
        return ResponseEntity.ok(envioCorreoRepository.findBySolicitudIdOrderByFechaEnvioDesc(id));
    }
}
