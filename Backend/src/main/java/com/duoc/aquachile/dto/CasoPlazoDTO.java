package com.duoc.aquachile.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Una solicitud abierta con su plazo en la etapa actual (EFT-E10).
 * Ejemplo: lleva 6,5 días EN_PROCESO, el plazo es 7 → atrasada=false, diasAtraso=0.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CasoPlazoDTO {
    private Long solicitudId;
    private String candidatoNombre;
    private String cargo;
    private String estado;
    private Long responsableId;
    private String responsableNombre;
    /** Desde cuándo está en la etapa actual (último cambio de estado en la bitácora). */
    private LocalDateTime inicioEtapa;
    private double diasEnEtapa;
    private int plazoDias;
    private double diasAtraso;
    private boolean atrasada;
}
