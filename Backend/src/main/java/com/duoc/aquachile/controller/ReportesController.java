package com.duoc.aquachile.controller;

import com.duoc.aquachile.service.ReportesService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Sección "Reportes RRHH" (BDY1103). El contrato está documentado en
 * Frontend/src/services/reportes.js.
 */
@RestController
@RequestMapping("/api/reportes")
@PreAuthorize("hasAnyRole('ADMIN','PSICOLOGO')")
@Tag(name = "Reportes RRHH", description = "PL/SQL de PKG_RRHH_SALMONERA y auditoría de triggers (Oracle)")
public class ReportesController {

    public record CambioEstadoDTO(Integer estadoId, String resultado) {}

    public record CambioDecisionDTO(Integer decisionId) {}

    private final ReportesService reportesService;

    public ReportesController(ReportesService reportesService) {
        this.reportesService = reportesService;
    }

    @Operation(summary = "PRC_GENERAR_REPORTE_ESTADOS (cursores anidados), salida de DBMS_OUTPUT")
    @GetMapping("/estados")
    public Map<String, List<String>> estados() {
        return Map.of("lineas", reportesService.reporteEstados());
    }

    @Operation(summary = "FN_CALCULAR_PROMEDIO_IA por entrevista (-1 = evaluación incompleta)")
    @GetMapping("/promedios")
    public List<Map<String, Object>> promedios() {
        return reportesService.promedios();
    }

    @Operation(summary = "PRC_RESUMEN_CANDIDATO (RECORD y parámetro OUT)")
    @GetMapping("/resumen/{id}")
    public Map<String, String> resumen(@PathVariable Long id) {
        return Map.of("texto", String.valueOf(reportesService.resumen(id)));
    }

    @Operation(summary = "PRC_ACTUALIZAR_POTENTIAL_MAN (sobrecargado); sin umbral usa 85")
    @PostMapping("/talentos")
    public Map<String, List<String>> ejecutarTalentos(@RequestParam(required = false) Double umbral) {
        return Map.of("lineas", reportesService.actualizarTalentos(umbral));
    }

    @Operation(summary = "Filas de Candidatos_Potenciales")
    @GetMapping("/talentos")
    public List<Map<String, Object>> talentos() {
        return reportesService.talentos();
    }

    @Operation(summary = "Auditoria_RRHH (trigger de fila TRG_AUDITAR_DECISION)")
    @GetMapping("/auditoria/decisiones")
    public List<Map<String, Object>> auditoriaDecisiones() {
        return reportesService.auditoriaDecisiones();
    }

    @Operation(summary = "Auditoria_Sentencias (trigger de sentencia TRG_AUDITAR_SENTENCIA_ENTREVISTA)")
    @GetMapping("/auditoria/sentencias")
    public List<Map<String, Object>> auditoriaSentencias() {
        return reportesService.auditoriaSentencias();
    }

    @Operation(summary = "Cambia el estado de una entrevista; 409 con ORA-20001 si TRG_VALIDAR_EVALUACION lo rechaza")
    @PutMapping("/entrevistas/{id}/estado")
    public ResponseEntity<Map<String, String>> cambiarEstado(@PathVariable Long id, @RequestBody CambioEstadoDTO body) {
        if (body == null || body.estadoId() == null) {
            throw new IllegalArgumentException("estadoId es obligatorio");
        }
        reportesService.cambiarEstado(id, body.estadoId(), body.resultado());
        return ResponseEntity.ok(Map.of("mensaje", "Estado de la entrevista " + id + " actualizado"));
    }

    @Operation(summary = "Asigna la decisión de una entrevista (dispara la auditoría)")
    @PutMapping("/entrevistas/{id}/decision")
    public ResponseEntity<Map<String, String>> cambiarDecision(@PathVariable Long id, @RequestBody CambioDecisionDTO body) {
        if (body == null || body.decisionId() == null) {
            throw new IllegalArgumentException("decisionId es obligatorio");
        }
        reportesService.cambiarDecision(id, body.decisionId());
        return ResponseEntity.ok(Map.of("mensaje", "Decisión de la entrevista " + id + " actualizada"));
    }
}
