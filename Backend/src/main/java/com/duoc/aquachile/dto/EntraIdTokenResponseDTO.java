package com.duoc.aquachile.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Respuesta del "proveedor" simulado: un id_token firmado (RS256) con los mismos claims que emite
 * Microsoft Entra ID (iss, aud, tid, oid, preferred_username, name, nonce, exp).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class EntraIdTokenResponseDTO {
    private String idToken;
    private String tokenType;
    private long expiresIn;
    private String proveedor;
}
