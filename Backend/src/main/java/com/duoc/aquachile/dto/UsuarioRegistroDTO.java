package com.duoc.aquachile.dto;

import com.duoc.aquachile.model.RolUsuario;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class UsuarioRegistroDTO {

    @NotBlank(message = "El nombre es obligatorio")
    private String nombre;

    @NotBlank(message = "El correo es obligatorio")
    @Email(message = "Debe tener un formato de correo válido")
    @Pattern(
            regexp = "^[A-Za-z0-9._%+-]+@aquachile\\.cl$",
            flags = Pattern.Flag.CASE_INSENSITIVE,
            message = "El correo institucional debe pertenecer al dominio @aquachile.cl"
    )
    private String correo;

    @NotBlank(message = "La contraseña es obligatoria")
    private String password;

    @NotNull(message = "El rol es obligatorio")
    private RolUsuario rol;

    @Email(message = "El correo de notificación debe tener un formato válido")
    private String correoNotificacion;
}