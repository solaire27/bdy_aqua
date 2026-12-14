package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.CandidatoRequestDTO;
import com.duoc.aquachile.model.Candidato;
import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.service.SolicitudService;
import com.duoc.aquachile.service.integration.SupabaseStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockMultipartFile;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PostulacionPublicaControllerTest {

    @Mock private SolicitudService solicitudService;
    @Mock private SupabaseStorageService supabaseStorageService;

    @InjectMocks
    private PostulacionPublicaController controller;

    @Test
    void recibirPostulacion_ConCv_SubeArchivoYCreaSolicitud() {
        CandidatoRequestDTO dto = new CandidatoRequestDTO();
        dto.setNombre("Ana Pérez");

        MockMultipartFile cv = new MockMultipartFile("cv", "cv.pdf", "application/pdf", "contenido".getBytes());
        SolicitudEvaluacion creada = new SolicitudEvaluacion();
        creada.setId(10L);

        when(supabaseStorageService.subirCv(cv, "Ana Pérez")).thenReturn("ana_123/cv.pdf");
        when(solicitudService.crearSolicitud(dto)).thenReturn(creada);

        ResponseEntity<SolicitudEvaluacion> response = controller.recibirPostulacion(dto, cv);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertEquals("ana_123/cv.pdf", dto.getUrlCv());
    }

    @Test
    void consultarEstadoPublico_MapeaResultados() {
        Candidato c = new Candidato();
        c.setNombre("Ana Pérez");
        c.setCorreo("ana@test.cl");

        SolicitudEvaluacion sol = new SolicitudEvaluacion();
        sol.setId(10L);
        sol.setCandidato(c);
        sol.setCargo("Analista");
        sol.setFamiliaCargo("TI");
        sol.setFechaSolicitud(LocalDateTime.now());
        sol.setEstado(EstadoSolicitud.NUEVA_POSTULACION);

        when(solicitudService.buscarSolicitudesPublicas("ana@test.cl", null)).thenReturn(List.of(sol));

        ResponseEntity<List<Map<String, Object>>> res = controller.consultarEstadoPublico("ana@test.cl", null);

        assertEquals(1, res.getBody().size());
        assertEquals("NUEVA_POSTULACION", res.getBody().get(0).get("estado"));
    }
}