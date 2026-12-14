package com.duoc.aquachile.config;

import com.duoc.aquachile.controller.MetricaController;
import com.duoc.aquachile.controller.SolicitudController;
import com.duoc.aquachile.controller.TrazabilidadController;
import com.duoc.aquachile.dto.PlazosResumenDTO;
import com.duoc.aquachile.model.Candidato;
import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.repository.EnvioCorreoRepository;
import com.duoc.aquachile.repository.SolicitudRepository;
import com.duoc.aquachile.repository.UsuarioRepository;
import com.duoc.aquachile.security.JwtFilter;
import com.duoc.aquachile.service.BitacoraService;
import com.duoc.aquachile.service.PlazoService;
import com.duoc.aquachile.service.SolicitudService;
import com.duoc.aquachile.service.integration.SupabaseStorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Verifica con la configuración de seguridad real (SecurityConfig + @PreAuthorize) que JEFATURA
 * puede consultar, pero no escribir (EFT-E10).
 */
@WebMvcTest(controllers = {SolicitudController.class, MetricaController.class, TrazabilidadController.class})
@Import({SecurityConfig.class, CorsConfig.class, JwtFilter.class})
@TestPropertySource(properties = "jwt.secret=clave-de-prueba-solo-para-tests-0123456789abcdef")
class JefaturaSoloLecturaSecurityTest {

    @Autowired private MockMvc mockMvc;

    @MockBean private SolicitudService solicitudService;
    @MockBean private SupabaseStorageService supabaseStorageService;
    @MockBean private PlazoService plazoService;
    @MockBean private UsuarioRepository usuarioRepository;
    @MockBean private SolicitudRepository solicitudRepository;
    @MockBean private BitacoraService bitacoraService;
    @MockBean private EnvioCorreoRepository envioCorreoRepository;

    @Test
    @WithMockUser(username = "jefatura@aquachile.cl", roles = "JEFATURA")
    void jefatura_puedeConsultarSolicitudesBitacoraYMetricas() throws Exception {
        SolicitudEvaluacion s = solicitud(EstadoSolicitud.PENDIENTE);
        when(solicitudService.obtenerTodas()).thenReturn(List.of(s));
        when(solicitudService.obtenerPorId(1L)).thenReturn(s);
        when(plazoService.calcular(null)).thenReturn(new PlazosResumenDTO());
        when(usuarioRepository.findAll()).thenReturn(List.of());
        when(solicitudRepository.findAll()).thenReturn(List.of());

        mockMvc.perform(get("/api/solicitudes")).andExpect(status().isOk());
        mockMvc.perform(get("/api/solicitudes/1")).andExpect(status().isOk());
        mockMvc.perform(get("/api/solicitudes/1/bitacora")).andExpect(status().isOk());
        mockMvc.perform(get("/api/metricas/plazos")).andExpect(status().isOk());
        mockMvc.perform(get("/api/metricas/psicologos")).andExpect(status().isOk());
    }

    @Test
    @WithMockUser(username = "jefatura@aquachile.cl", roles = "JEFATURA")
    void jefatura_noPuedeVerCvNiLogDeCorreos() throws Exception {
        mockMvc.perform(get("/api/solicitudes/1/cv")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/solicitudes/1/correos")).andExpect(status().isForbidden());
        verifyNoInteractions(supabaseStorageService, envioCorreoRepository);
    }

    @Test
    @WithMockUser(username = "jefatura@aquachile.cl", roles = "JEFATURA")
    void jefatura_recibe403EnCualquierEscritura() throws Exception {
        mockMvc.perform(post("/api/solicitudes").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/solicitudes/1/estado").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":\"EN_PROCESO\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/solicitudes/1/desasignar")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/solicitudes/1/entrevista").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/solicitudes/1")).andExpect(status().isForbidden());
        // Aunque el endpoint no exista, la regla general de SecurityConfig bloquea antes (403, no 404)
        mockMvc.perform(put("/api/endpoint-futuro")).andExpect(status().isForbidden());

        verify(solicitudService, never()).actualizarEstado(any(), any());
        verify(solicitudService, never()).eliminarSolicitud(any());
    }

    @Test
    @WithMockUser(username = "psicologo@aquachile.cl", roles = "PSICOLOGO")
    void psicologo_noPuedeVerPanelDePlazos_peroSiPuedeEscribir() throws Exception {
        mockMvc.perform(get("/api/metricas/plazos")).andExpect(status().isForbidden());

        SolicitudEvaluacion s = solicitud(EstadoSolicitud.EN_PROCESO);
        when(solicitudService.actualizarEstado(eq(1L), any())).thenReturn(s);
        mockMvc.perform(patch("/api/solicitudes/1/estado").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":\"EN_PROCESO\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void sinToken_noAccedeALaApi() throws Exception {
        mockMvc.perform(get("/api/metricas/plazos")).andExpect(status().isForbidden());
    }

    private static SolicitudEvaluacion solicitud(EstadoSolicitud estado) {
        Candidato c = new Candidato();
        c.setId(5L);
        c.setNombre("Ana Pérez");
        SolicitudEvaluacion s = new SolicitudEvaluacion();
        s.setId(1L);
        s.setEstado(estado);
        s.setCandidato(c);
        return s;
    }
}
