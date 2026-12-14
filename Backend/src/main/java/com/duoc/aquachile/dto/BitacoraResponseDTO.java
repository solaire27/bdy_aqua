package com.duoc.aquachile.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class BitacoraResponseDTO {
    private Long id;
    private String tipoEvento;
    private String estadoAnterior;
    private String estadoNuevo;
    private String observacion;
    private LocalDateTime fechaRegistro;
    private Long usuarioId;
    private String nombreUsuario;
}
