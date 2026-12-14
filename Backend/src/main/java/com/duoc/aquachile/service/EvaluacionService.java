package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.EvaluacionRequestDTO;
import com.duoc.aquachile.exception.ConflictException;
import com.duoc.aquachile.model.EstadoOferta;
import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.Evaluacion;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.model.TipoEventoBitacora;
import com.duoc.aquachile.repository.EvaluacionRepository;
import com.duoc.aquachile.repository.OfertaRepository;
import com.duoc.aquachile.repository.SolicitudRepository;
import com.duoc.aquachile.service.integration.EmailService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EvaluacionService {

    private final EvaluacionRepository evaluacionRepository;
    private final SolicitudService solicitudService;
    private final SolicitudRepository solicitudRepository;
    private final OfertaRepository ofertaRepository;
    private final BitacoraService bitacoraService;
    private final EmailService emailService;

    public EvaluacionService(EvaluacionRepository evaluacionRepository,
                             SolicitudService solicitudService,
                             SolicitudRepository solicitudRepository,
                             OfertaRepository ofertaRepository,
                             BitacoraService bitacoraService,
                             EmailService emailService) {
        this.evaluacionRepository = evaluacionRepository;
        this.solicitudService = solicitudService;
        this.solicitudRepository = solicitudRepository;
        this.ofertaRepository = ofertaRepository;
        this.bitacoraService = bitacoraService;
        this.emailService = emailService;
    }

    @Transactional
    public Evaluacion registrarEvaluacion(EvaluacionRequestDTO dto) {
        SolicitudEvaluacion solicitud = solicitudService.obtenerPorId(dto.getSolicitudId());

        if (solicitud.getEstado() == EstadoSolicitud.FINALIZADA) {
            throw new ConflictException("Esta postulación ya fue evaluada y finalizada anteriormente.");
        }

        Evaluacion evaluacion = new Evaluacion();
        evaluacion.setSolicitud(solicitud);
        evaluacion.setResultadoGeneral(dto.getResultadoGeneral());
        evaluacion.setObservaciones(dto.getObservaciones());

        Evaluacion evaluacionGuardada = evaluacionRepository.save(evaluacion);

        EstadoSolicitud estadoAnterior = solicitud.getEstado();
        solicitud.setEstado(EstadoSolicitud.FINALIZADA);
        solicitudRepository.save(solicitud);

        // Si el candidato resulta "Apto", descontar 1 cupo de la oferta PUBLICADA y cerrarla si llega a 0
        String resultado = dto.getResultadoGeneral() != null ? dto.getResultadoGeneral().trim() : "";
        boolean esAprobado = "Apto".equalsIgnoreCase(resultado)
                || "Apto con Observaciones".equalsIgnoreCase(resultado);

        // Bitácora: cierre con el resultado (las observaciones del informe NO se copian aquí)
        bitacoraService.registrar(solicitud.getId(), TipoEventoBitacora.CIERRE, estadoAnterior,
                EstadoSolicitud.FINALIZADA, "Dictamen registrado: " + resultado);

        // Correo de cierre respetuoso al postulante (después del commit)
        if (solicitud.getCandidato() != null
                && solicitud.getCandidato().getCorreo() != null
                && !solicitud.getCandidato().getCorreo().isBlank()) {
            String correo = solicitud.getCandidato().getCorreo();
            String nombre = solicitud.getCandidato().getNombre();
            String cargo = solicitud.getCargo();
            Long solicitudId = solicitud.getId();
            DespuesDelCommit.ejecutar(() ->
                    emailService.enviarCierreProceso(correo, nombre, cargo, solicitudId, esAprobado)
            );
        }

        if (esAprobado && solicitud.getCargo() != null && !solicitud.getCargo().isBlank()) {
            ofertaRepository.findFirstByTituloCargoIgnoreCaseAndEstado(solicitud.getCargo().trim(), EstadoOferta.PUBLICADA)
                    .ifPresent(oferta -> {
                        int cuposActuales = oferta.getCuposDisponibles() != null ? oferta.getCuposDisponibles() : 0;
                        int nuevosCupos = Math.max(0, cuposActuales - 1);
                        oferta.setCuposDisponibles(nuevosCupos);
                        if (nuevosCupos <= 0) {
                            oferta.setEstado(EstadoOferta.CERRADA);
                        }
                        ofertaRepository.save(oferta);
                    });
        }

        return evaluacionGuardada;
    }
}