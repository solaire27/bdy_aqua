package com.duoc.aquachile.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Log de cada correo que intenta enviar el backend (tabla `envio_correo`).
 * Solo guarda metadatos: nunca el HTML, la API key, contraseñas ni el CV.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "envio_correo")
public class EnvioCorreo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Columna simple (no relación JPA): en la BD es FK con ON DELETE SET NULL,
    // así el log sobrevive aunque se elimine la solicitud. Es null en correos sin solicitud (credenciales).
    @Column(name = "solicitud_id")
    private Long solicitudId;

    @Column(nullable = false, length = 150)
    private String destinatario;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo_evento", nullable = false, length = 80)
    private TipoCorreo tipoEvento;

    @Column(nullable = false, length = 255)
    private String asunto;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ResultadoEnvio resultado;

    @Column(name = "mensaje_error", columnDefinition = "TEXT")
    private String mensajeError;

    @CreationTimestamp
    @Column(name = "fecha_envio", nullable = false, updatable = false)
    private LocalDateTime fechaEnvio;
}
