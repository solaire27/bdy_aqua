package com.duoc.aquachile.dto;

import com.duoc.aquachile.model.EstadoSolicitud;
import lombok.Data;
import java.time.LocalDateTime;

@Data
public class SolicitudResponseDTO {

    private Long id;

    private Long candidatoId;
    private String nombreCandidato;
    private String rutCandidato;
    private String urlCv;

    private Long responsableId;
    private String nombreResponsable;

    private String cargo;
    private String familiaCargo;
    private LocalDateTime fechaSolicitud;
    private EstadoSolicitud estado;
    private String observaciones;

    private String resultadoEvaluacion;
    private String observacionEvaluacion;

    private String recomendacionIa;

    // --- Entrevista Agendada ---
    private LocalDateTime fechaEntrevista;
    private Integer duracionEntrevistaMinutos;
    private String modalidadEntrevista;
    private String notasEntrevista;
    // --- Reserva en Google Calendar ---
    private String meetUrl;
    private String estadoReserva;
    // --- Carpeta privada (EFT-E07): solo indicadores; los archivos se bajan por /carpeta ---
    private boolean tieneInforme;
    private boolean tieneAnotaciones;
    private boolean autorizacionTranscripcion;
}