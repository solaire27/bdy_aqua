package com.duoc.aquachile.config;

import com.duoc.aquachile.controller.CarpetaController;
import com.duoc.aquachile.dto.ArchivoDescargadoDTO;
import com.duoc.aquachile.dto.CarpetaPostulanteDTO;
import com.duoc.aquachile.model.TipoArchivoCarpeta;
import com.duoc.aquachile.repository.UsuarioRepository;
import com.duoc.aquachile.security.JwtFilter;
import com.duoc.aquachile.service.CarpetaPostulanteService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Permisos reales (SecurityConfig + @PreAuthorize) de la carpeta privada (EFT-E07).
 */
@WebMvcTest(controllers = CarpetaController.class)
@Import({SecurityConfig.class, CorsConfig.class, JwtFilter.class})
@TestPropertySource(properties = "jwt.secret=clave-de-prueba-solo-para-tests-0123456789abcdef")
class CarpetaSecurityTest {

    @Autowired private MockMvc mockMvc;
    @MockBean private CarpetaPostulanteService carpetaService;
    @MockBean private UsuarioRepository usuarioRepository;

    private final MockMultipartFile pdf = new MockMultipartFile("archivo", "i.pdf", "application/pdf", "%PDF-1".getBytes());

    @Test
    @WithMockUser(username = "jefatura@aquachile.cl", roles = "JEFATURA")
    void jefatura_noVeNiSubeNada() throws Exception {
        mockMvc.perform(get("/api/solicitudes/1/carpeta")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/solicitudes/1/carpeta/informe")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/solicitudes/1/carpeta/anotaciones")).andExpect(status().isForbidden());
        mockMvc.perform(multipart("/api/solicitudes/1/carpeta/informe").file(pdf)).andExpect(status().isForbidden());
        verifyNoInteractions(carpetaService);
    }

    @Test
    @WithMockUser(username = "analista@aquachile.cl", roles = "ANALISTA")
    void analista_veCarpetaEInforme_peroNoAnotacionesNiSube() throws Exception {
        when(carpetaService.obtenerCarpeta(1L)).thenReturn(new CarpetaPostulanteDTO(1L, "c", false, List.of()));
        when(carpetaService.descargar(1L, TipoArchivoCarpeta.INFORME))
                .thenReturn(new ArchivoDescargadoDTO("informe.pdf", "application/pdf", new byte[]{1}));

        mockMvc.perform(get("/api/solicitudes/1/carpeta")).andExpect(status().isOk());
        mockMvc.perform(get("/api/solicitudes/1/carpeta/informe")).andExpect(status().isOk());
        mockMvc.perform(get("/api/solicitudes/1/carpeta/anotaciones")).andExpect(status().isForbidden());
        mockMvc.perform(multipart("/api/solicitudes/1/carpeta/informe").file(pdf)).andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = "psicologo@aquachile.cl", roles = "PSICOLOGO")
    void psicologo_subeAnotaciones_yErrorDeValidacionEs400() throws Exception {
        when(carpetaService.subirAnotaciones(eq(1L), any(), eq(true)))
                .thenReturn(new CarpetaPostulanteDTO(1L, "c", true, List.of()));
        when(carpetaService.subirAnotaciones(eq(1L), any(), eq(false)))
                .thenThrow(new IllegalArgumentException("Falta autorización"));

        mockMvc.perform(multipart("/api/solicitudes/1/carpeta/anotaciones").file(pdf)
                        .param("autorizacionTranscripcion", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.autorizacionTranscripcion").value(true));
        mockMvc.perform(multipart("/api/solicitudes/1/carpeta/anotaciones").file(pdf)
                        .param("autorizacionTranscripcion", "false"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Falta autorización"));
    }
}
