package com.duoc.aquachile.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * El front entrega al backend el id_token recibido del proveedor (Entra ID) para canjearlo por el
 * JWT propio del portal.
 */
@Data
public class EntraIdCallbackRequestDTO {

    @NotBlank(message = "El id_token es obligatorio")
    private String idToken;

    /** Opcional: si viene, debe coincidir con el nonce del id_token. */
    private String nonce;
}
