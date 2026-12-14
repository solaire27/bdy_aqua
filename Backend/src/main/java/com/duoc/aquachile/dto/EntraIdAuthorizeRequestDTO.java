package com.duoc.aquachile.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * Lo que el usuario escribe en la pantalla (simulada) de inicio de sesión de Microsoft.
 */
@Data
public class EntraIdAuthorizeRequestDTO {

    @NotBlank(message = "El correo corporativo es obligatorio")
    @Email(message = "Debe tener un formato de correo válido")
    private String correo;

    @NotBlank(message = "La contraseña es obligatoria")
    private String password;

    /** Valor aleatorio que genera el front; vuelve dentro del id_token (protege contra replay). */
    private String nonce;
}
