package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.PlazosResumenDTO;
import com.duoc.aquachile.model.*;
import com.duoc.aquachile.repository.SolicitudRepository;
import com.duoc.aquachile.repository.UsuarioRepository;
import com.duoc.aquachile.service.PlazoService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MetricaControllerTest {

    @Mock private UsuarioRepository usuarioRepository;
    @Mock private SolicitudRepository solicitudRepository;
    @Mock private PlazoService plazoService;

    @InjectMocks
    private MetricaController controller;

    @Test
    void obtenerMetricasPsicologos_CalculaEstadisticas() {
        Usuario psi = new Usuario();
        psi.setId(1L);
        psi.setNombre("Dra. Soto");
        psi.setCorreo("soto@aquachile.cl");
        psi.setRol(RolUsuario.PSICOLOGO);

        Evaluacion ev = new Evaluacion();
        ev.setResultadoGeneral("Apto");
        ev.setFechaEvaluacion(LocalDateTime.now());

        SolicitudEvaluacion s1 = new SolicitudEvaluacion();
        s1.setResponsable(psi);
        s1.setEstado(EstadoSolicitud.FINALIZADA);
        s1.setFechaSolicitud(LocalDateTime.now().minusDays(2));
        s1.setEvaluacion(ev);

        SolicitudEvaluacion s2 = new SolicitudEvaluacion();
        s2.setResponsable(null);
        s2.setEstado(EstadoSolicitud.NUEVA_POSTULACION);

        when(usuarioRepository.findAll()).thenReturn(List.of(psi));
        when(solicitudRepository.findAll()).thenReturn(List.of(s1, s2));

        Map<String, Object> body = controller.obtenerMetricasPsicologos().getBody();

        assertNotNull(body);
        assertEquals(1, body.get("totalPsicologos"));
        assertEquals(1, body.get("totalAsignadasPsicologos"));
        assertEquals(1L, body.get("sinAsignar"));
    }

    @Test
    void obtenerPlazos_delegaEnPlazoServiceConFiltro() {
        PlazosResumenDTO resumen = new PlazosResumenDTO();
        resumen.setTotalAtrasadas(3);
        when(plazoService.calcular(7L)).thenReturn(resumen);

        PlazosResumenDTO body = controller.obtenerPlazos(7L).getBody();

        assertSame(resumen, body);
        verify(plazoService).calcular(7L);
    }
}
