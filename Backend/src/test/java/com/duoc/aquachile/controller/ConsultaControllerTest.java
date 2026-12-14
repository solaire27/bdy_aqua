package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.ConsultaEstadoRequestDTO;
import com.duoc.aquachile.model.Candidato;
import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.service.SolicitudService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConsultaControllerTest {

    @Mock private SolicitudService solicitudService;
    @InjectMocks private ConsultaController controller;

    @Test
    void consultarEstado_RetornaMapaEstado() {
        ConsultaEstadoRequestDTO dto = new ConsultaEstadoRequestDTO();
        dto.setIdentificador("12.345.678-9");
        dto.setCorreo("juan@test.cl");

        Candidato c = new Candidato();
        c.setNombre("Juan");

        SolicitudEvaluacion sol = new SolicitudEvaluacion();
        sol.setId(5L);
        sol.setCandidato(c);
        sol.setCargo("Analista");
        sol.setFamiliaCargo("TI");
        sol.setEstado(EstadoSolicitud.PENDIENTE);

        when(solicitudService.consultarSolicitudPublica("12.345.678-9", "juan@test.cl")).thenReturn(sol);

        var res = controller.consultarEstado(dto);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals("PENDIENTE", ((Map<?, ?>) res.getBody()).get("estado"));
    }
}