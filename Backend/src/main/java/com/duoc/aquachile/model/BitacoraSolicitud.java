package com.duoc.aquachile.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.LocalDateTime;

/**
 * Bitácora de trazabilidad de una solicitud (tabla `bitacora_solicitud`):
 * qué pasó (tipo_evento), de qué estado a cuál, cuándo y quién lo hizo.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "bitacora_solicitud")
public class BitacoraSolicitud {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // En la BD es FK con ON DELETE CASCADE: al eliminar la solicitud se borra su bitácora.
    @Column(name = "solicitud_id", nullable = false)
    private Long solicitudId;

    // Usuario responsable del evento. Null = acción del sistema o del postulante (portal público).
    // Si se borra el usuario, la bitácora se conserva con usuario_id = NULL (ON DELETE SET NULL).
    @ManyToOne
    @JoinColumn(name = "usuario_id")
    @OnDelete(action = OnDeleteAction.SET_NULL)
    private Usuario usuario;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo_evento", nullable = false, length = 30)
    private TipoEventoBitacora tipoEvento;

    @Column(name = "estado_anterior", length = 50)
    private String estadoAnterior;

    @Column(name = "estado_nuevo", length = 50)
    private String estadoNuevo;

    @Lob
    private String observacion;

    @CreationTimestamp
    @Column(name = "fecha_registro", nullable = false, updatable = false)
    private LocalDateTime fechaRegistro;
}
