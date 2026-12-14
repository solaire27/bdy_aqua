package com.duoc.aquachile.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Respuesta de GET /api/metricas/plazos: indicadores de plazos y casos atrasados para el panel de Jefatura.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PlazosResumenDTO {
    private LocalDateTime calculadoEn;
    /** Plazo máximo (días corridos) por etapa abierta. */
    private Map<String, Integer> plazosDias;
    private long totalAbiertas;
    private long totalAtrasadas;
    private double porcentajeAtrasadas;
    private Map<String, Long> atrasadasPorEtapa;
    /** Tiempo promedio (días) que las solicitudes pasaron en cada etapa, calculado desde la bitácora. Null = sin datos. */
    private Map<String, Double> promedioDiasPorEtapa;
    private List<CargaEvaluadorDTO> porEvaluador;
    /** Solicitudes abiertas, las más atrasadas primero. */
    private List<CasoPlazoDTO> casos;
}
