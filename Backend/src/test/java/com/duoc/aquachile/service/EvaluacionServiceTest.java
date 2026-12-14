package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.EvaluacionRequestDTO;
import com.duoc.aquachile.exception.ConflictException;
import com.duoc.aquachile.model.EstadoOferta;
import com.duoc.aquachile.model.Candidato;
import com.duoc.aquachile.model.TipoEventoBitacora;
import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.Evaluacion;
import com.duoc.aquachile.model.Oferta;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.repository.EvaluacionRepository;
import com.duoc.aquachile.repository.OfertaRepository;
import com.duoc.aquachile.repository.SolicitudRepository;
import com.duoc.aquachile.service.integration.EmailService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EvaluacionServiceTest {

    @Mock private EvaluacionRepository evaluacionRepository;
    @Mock private SolicitudService solicitudService;
    @Mock private SolicitudRepository solicitudRepository;
    @Mock private OfertaRepository ofertaRepository;
    @Mock private BitacoraService bitacoraService;
    @Mock private EmailService emailService;

    @InjectMocks
    private EvaluacionService evaluacionService;

    @Test
    void registrarEvaluacion_Apto_DescuentaCupoYDesactivaSiLlegaACero() {
        SolicitudEvaluacion solicitud = new SolicitudEvaluacion();
        solicitud.setId(10L);
        solicitud.setCargo("Buzo Comercial");

        Oferta oferta = new Oferta();
        oferta.setCuposDisponibles(1);
        oferta.setEstado(EstadoOferta.PUBLICADA);

        EvaluacionRequestDTO dto = new EvaluacionRequestDTO();
        dto.setSolicitudId(10L);
        dto.setResultadoGeneral("Apto");
        dto.setObservaciones("Excelente desempeño");

        when(solicitudService.obtenerPorId(10L)).thenReturn(solicitud);
        when(evaluacionRepository.save(any(Evaluacion.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ofertaRepository.findFirstByTituloCargoIgnoreCaseAndEstado("Buzo Comercial", EstadoOferta.PUBLICADA))
                .thenReturn(Optional.of(oferta));

        Evaluacion res = evaluacionService.registrarEvaluacion(dto);

        assertEquals("Apto", res.getResultadoGeneral());
        assertEquals(EstadoSolicitud.FINALIZADA, solicitud.getEstado());
        assertEquals(0, oferta.getCuposDisponibles());
        assertEquals(EstadoOferta.CERRADA, oferta.getEstado());
        verify(ofertaRepository).save(oferta);
    }

    @Test
    void registrarEvaluacion_NoApto_NoDescuentaCupos() {
        SolicitudEvaluacion solicitud = new SolicitudEvaluacion();
        solicitud.setId(11L);
        solicitud.setCargo("Buzo Comercial");

        EvaluacionRequestDTO dto = new EvaluacionRequestDTO();
        dto.setSolicitudId(11L);
        dto.setResultadoGeneral("No Apto");
        dto.setObservaciones("No cumple perfil");

        when(solicitudService.obtenerPorId(11L)).thenReturn(solicitud);
        when(evaluacionRepository.save(any(Evaluacion.class))).thenAnswer(inv -> inv.getArgument(0));

        evaluacionService.registrarEvaluacion(dto);

        assertEquals(EstadoSolicitud.FINALIZADA, solicitud.getEstado());
        verify(ofertaRepository, never()).save(any());
    }
    @Test
    void registrarEvaluacion_RegistraCierreEnBitacoraYEnviaCorreo() {
        Candidato c = new Candidato();
        c.setNombre("María");
        c.setCorreo("maria@test.cl");
        SolicitudEvaluacion solicitud = new SolicitudEvaluacion();
        solicitud.setId(12L);
        solicitud.setCargo("Buzo Comercial");
        solicitud.setCandidato(c);
        solicitud.setEstado(EstadoSolicitud.EN_PROCESO);

        EvaluacionRequestDTO dto = new EvaluacionRequestDTO();
        dto.setSolicitudId(12L);
        dto.setResultadoGeneral("No Apto");
        dto.setObservaciones("Dato sensible que no va en correo ni bitácora");

        when(solicitudService.obtenerPorId(12L)).thenReturn(solicitud);
        when(evaluacionRepository.save(any(Evaluacion.class))).thenAnswer(inv -> inv.getArgument(0));

        evaluacionService.registrarEvaluacion(dto);

        verify(bitacoraService).registrar(12L, TipoEventoBitacora.CIERRE,
                EstadoSolicitud.EN_PROCESO, EstadoSolicitud.FINALIZADA, "Dictamen registrado: No Apto");
        verify(emailService, timeout(2000)).enviarCierreProceso("maria@test.cl", "María", "Buzo Comercial", 12L, false);
    }

    @Test
    void registrarEvaluacion_YaFinalizada_LanzaConflicto() {
        SolicitudEvaluacion solicitud = new SolicitudEvaluacion();
        solicitud.setEstado(EstadoSolicitud.FINALIZADA);
        EvaluacionRequestDTO dto = new EvaluacionRequestDTO();
        dto.setSolicitudId(13L);
        when(solicitudService.obtenerPorId(13L)).thenReturn(solicitud);

        assertThrows(ConflictException.class, () -> evaluacionService.registrarEvaluacion(dto));
        verifyNoInteractions(bitacoraService, emailService);
    }
}
