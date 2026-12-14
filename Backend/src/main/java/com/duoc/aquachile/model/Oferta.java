package com.duoc.aquachile.model;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "ofertas")
public class Oferta {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String tituloCargo;

    @Column(nullable = false, length = 100)
    private String familiaCargo;

    @Column(length = 150)
    private String ubicacion;

    @Column(length = 50)
    private String modalidad; // Presencial, Híbrida o Remota

    @Column(columnDefinition = "TEXT")
    private String descripcion;

    @Column(name = "funciones_principales", columnDefinition = "TEXT")
    private String funcionesPrincipales;

    @Column(columnDefinition = "TEXT")
    private String requisitos;

    @Column(columnDefinition = "TEXT")
    private String beneficios;

    @Column(name = "rango_salarial", length = 100)
    private String rangoSalarial;

    // EFT-E06: reemplaza al antiguo booleano estado_activo (ver migración 20261210210000).
    @Enumerated(EnumType.STRING)
    @Column(name = "estado", nullable = false, length = 20)
    private EstadoOferta estado = EstadoOferta.BORRADOR;

    // Columna antigua. Java ya no decide nada con ella: solo se mantiene sincronizada
    // (true solo si PUBLICADA) para poder volver a la versión anterior del backend sin
    // inconsistencias. Se elimina más adelante (ver guía tarea5, sección "estado_activo").
    @Getter(AccessLevel.NONE)
    @Setter(AccessLevel.NONE)
    @JsonIgnore
    @Column(name = "estado_activo", nullable = false)
    private Boolean estadoActivoLegacy = false;

    @Column(nullable = false)
    private Integer cuposDisponibles;

    @Column(name = "fecha_publicacion", updatable = false)
    private LocalDateTime fechaPublicacion;

    @PrePersist
    protected void onCreate() {
        this.fechaPublicacion = LocalDateTime.now();
        sincronizarEstadoActivo();
    }

    @PreUpdate
    protected void sincronizarEstadoActivo() {
        this.estadoActivoLegacy = estado == EstadoOferta.PUBLICADA;
    }

    /**
     * Compatibilidad con el front actual (GestionOfertas.jsx lee "estadoActivo"). Solo lectura y
     * calculado desde "estado". Se puede quitar cuando el front use "estado".
     */
    @JsonProperty(value = "estadoActivo", access = JsonProperty.Access.READ_ONLY)
    public boolean isEstadoActivo() {
        return estado == EstadoOferta.PUBLICADA;
    }
}