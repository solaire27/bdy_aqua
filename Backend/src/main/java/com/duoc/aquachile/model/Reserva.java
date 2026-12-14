package com.duoc.aquachile.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

/**
 * Reserva de entrevista sincronizada con Google Calendar (tabla `reserva`).
 * Una solicitud tiene como máximo una reserva: reprogramar actualiza el mismo evento.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "reserva")
public class Reserva {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @OneToOne(optional = false)
    @JoinColumn(name = "solicitud_id", nullable = false, unique = true)
    private SolicitudEvaluacion solicitud;

    @Column(name = "evento_google_id")
    private String eventoGoogleId;

    @Column(name = "fecha_entrevista", nullable = false)
    private LocalDateTime fechaEntrevista;

    @Column(name = "duracion_minutos", nullable = false)
    private Integer duracionMinutos = 45;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private EstadoReserva estado = EstadoReserva.AGENDADA;

    @Column(name = "url_meet", length = 500)
    private String urlMeet;

    @CreationTimestamp
    @Column(name = "creado_en", nullable = false, updatable = false)
    private LocalDateTime creadoEn;

    @UpdateTimestamp
    @Column(name = "actualizado_en", nullable = false)
    private LocalDateTime actualizadoEn;
}