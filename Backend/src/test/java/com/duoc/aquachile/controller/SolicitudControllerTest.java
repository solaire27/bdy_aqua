package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.EntrevistaRequestDTO;
import com.duoc.aquachile.dto.SolicitudEstadoUpdateDTO;
import com.duoc.aquachile.dto.SolicitudRequestDTO;
import com.duoc.aquachile.dto.SolicitudResponseDTO;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.model.*;
import com.duoc.aquachile.service.SolicitudService;
import com.duoc.aquachile.service.integration.SupabaseStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SolicitudControllerTest {

    @Mock private SolicitudService solicitudService;
    @Mock private SupabaseStorageService supabaseStorageService;

    @InjectMocks
    private SolicitudController solicitudController;

    private SolicitudEvaluacion crearSolicitudCompleta() {
        Candidato c = new Candidato();
        c.setId(1L);
        c.setNombre("Juan Pérez");
        c.setUrlCv("juan_123/cv.pdf");

        Usuario u = new Usuario();
        u.setId(2L);
        u.setNombre("Psicóloga");

        Evaluacion ev = new Evaluacion();
        ev.setResultadoGeneral("Apto");
        ev.setObservaciones("Buen perfil");

        SolicitudEvaluacion sol = new SolicitudEvaluacion();
        sol.setId(10L);
        sol.setCandidato(c);
        sol.setResponsable(u);
        sol.setEvaluacion(ev);
        sol.setCargo("Buzo");
        sol.setFamiliaCargo("Operaciones");
        sol.setEstado(EstadoSolicitud.EN_PROCESO);
        sol.setFechaEntrevista(LocalDateTime.of(2026, 12, 1, 10, 0));
        sol.setDuracionEntrevistaMinutos(45);
        sol.setModalidadEntrevista("Online");
        sol.setNotasEntrevista("Link Meet");
        return sol;
    }

    @Test
    void crudYAccionesSolicitud_Exitosos() {
        SolicitudEvaluacion sol = crearSolicitudCompleta();
        SolicitudRequestDTO reqDto = new SolicitudRequestDTO();
        SolicitudEstadoUpdateDTO estDto = new SolicitudEstadoUpdateDTO();
        EntrevistaRequestDTO entDto = new EntrevistaRequestDTO();

        when(solicitudService.crearSolicitud(reqDto)).thenReturn(sol);
        when(solicitudService.obtenerTodas()).thenReturn(List.of(sol));
        when(solicitudService.obtenerPorId(10L)).thenReturn(sol);
        when(solicitudService.actualizarEstado(10L, estDto)).thenReturn(sol);
        when(solicitudService.agendarEntrevista(10L, entDto)).thenReturn(sol);
        when(solicitudService.reintentarAnalisisIa(10L)).thenReturn(sol);

        assertEquals(HttpStatus.CREATED, solicitudController.crear(reqDto).getStatusCode());
        assertEquals(1, solicitudController.listar().getBody().size());
        assertEquals("Juan Pérez", solicitudController.obtener(10L).getBody().getNombreCandidato());
        assertEquals(HttpStatus.OK, solicitudController.actualizarEstado(10L, estDto).getStatusCode());
        assertEquals(HttpStatus.OK, solicitudController.reintentarIa(10L).getStatusCode());

        ResponseEntity<Object> entrevistaRes = solicitudController.agendarEntrevista(10L, entDto);
        assertEquals(HttpStatus.OK, entrevistaRes.getStatusCode());
        assertTrue(((Map<?, ?>) entrevistaRes.getBody()).containsKey("googleCalendarUrl"));

        Reserva reserva = new Reserva();
        reserva.setUrlMeet("https://meet.google.com/abc-defg-hij");
        reserva.setEstado(EstadoReserva.AGENDADA);
        sol.setReserva(reserva);
        Map<?, ?> conMeet = (Map<?, ?>) solicitudController.agendarEntrevista(10L, entDto).getBody();
        assertEquals("https://meet.google.com/abc-defg-hij", conMeet.get("meetUrl"));
        assertEquals("AGENDADA", conMeet.get("estadoReserva"));

        assertEquals(HttpStatus.NO_CONTENT, solicitudController.eliminar(10L).getStatusCode());
    }

    @Test
    void desasignarYObtenerCv() {
        SolicitudEvaluacion sol = crearSolicitudCompleta();
        var auth = new UsernamePasswordAuthenticationToken(
                "admin@aquachile.cl", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
        );

        when(solicitudService.desasignarSolicitud(10L, "admin@aquachile.cl", true)).thenReturn(sol);
        ResponseEntity<SolicitudResponseDTO> desasigRes = solicitudController.desasignar(10L, auth);
        assertEquals(HttpStatus.OK, desasigRes.getStatusCode());

        when(solicitudService.obtenerPorId(10L)).thenReturn(sol);
        when(supabaseStorageService.descargarCv("juan_123/cv.pdf")).thenReturn("PDF".getBytes());

        ResponseEntity<byte[]> cvRes = solicitudController.obtenerCv(10L);
        assertEquals(HttpStatus.OK, cvRes.getStatusCode());
        assertArrayEquals("PDF".getBytes(), cvRes.getBody());

        sol.getCandidato().setUrlCv("");
        assertThrows(ResourceNotFoundException.class, () -> solicitudController.obtenerCv(10L));
    }
}