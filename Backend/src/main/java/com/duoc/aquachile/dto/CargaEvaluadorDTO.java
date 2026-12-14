package com.duoc.aquachile.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Carga de trabajo abierta por evaluador. responsableId = null agrupa las solicitudes "Sin asignar".
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CargaEvaluadorDTO {
    private Long responsableId;
    private String nombre;
    private long abiertas;
    private long atrasadas;
}
