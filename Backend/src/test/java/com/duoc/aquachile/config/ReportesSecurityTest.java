package com.duoc.aquachile.config;

import com.duoc.aquachile.controller.PromptController;
import com.duoc.aquachile.controller.ReportesController;
import com.duoc.aquachile.security.JwtFilter;
import com.duoc.aquachile.service.PromptService;
import com.duoc.aquachile.service.ReportesService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.UncategorizedSQLException;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.sql.SQLException;
import java.util.List;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Reportes RRHH y prompts (BDY1103) con la seguridad real: solo ADMIN y PSICOLOGO.
 * Mismo esquema que JefaturaSoloLecturaSecurityTest.
 */
@WebMvcTest(controllers = {ReportesController.class, PromptController.class})
@Import({SecurityConfig.class, CorsConfig.class, JwtFilter.class})
@TestPropertySource(properties = "jwt.secret=clave-de-prueba-solo-para-tests-0123456789abcdef")
class ReportesSecurityTest {

    @Autowired private MockMvc mockMvc;

    @MockBean private ReportesService reportesService;
    @MockBean private PromptService promptService;

    @Test
    @WithMockUser(roles = "JEFATURA")
    void jefatura_recibe403EnReportesYPrompts() throws Exception {
        mockMvc.perform(get("/api/reportes/estados")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/reportes/auditoria/decisiones")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/prompts")).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/prompts/Jefe de Planta")).andExpect(status().isForbidden());
        verifyNoInteractions(reportesService, promptService);
    }

    @Test
    @WithMockUser(roles = "ANALISTA")
    void analista_recibe403EnReportesYPrompts() throws Exception {
        mockMvc.perform(get("/api/reportes/promedios")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/reportes/talentos").param("umbral", "85")).andExpect(status().isForbidden());
        mockMvc.perform(put("/api/prompts/Operario").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(reportesService, promptService);
    }

    @Test
    void sinToken_noAccede() throws Exception {
        mockMvc.perform(get("/api/reportes/estados")).andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(roles = "PSICOLOGO")
    void psicologo_veElReporteComoLineas() throws Exception {
        when(reportesService.reporteEstados()).thenReturn(List.of("ESTADO: Solicitado", "Total de candidatos procesados: 53"));

        mockMvc.perform(get("/api/reportes/estados"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lineas[1]").value("Total de candidatos procesados: 53"));
    }

    @Test
    @WithMockUser(roles = "PSICOLOGO")
    void psicologo_ejecutaTalentosConUmbral_yRecibeLasLineas() throws Exception {
        when(reportesService.actualizarTalentos(90.0)).thenReturn(List.of("Proceso finalizado. Insertados: 2"));

        mockMvc.perform(post("/api/reportes/talentos").param("umbral", "90"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lineas[0]").value("Proceso finalizado. Insertados: 2"));
        verify(reportesService).actualizarTalentos(90.0);
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void admin_cambioDeEstadoRechazadoPorTrigger_recibe409ConOra20001() throws Exception {
        SQLException ora = new SQLException("ORA-20001: Faltan competencias\nORA-06512: en linea 5", "72000", 20001);
        doThrow(new UncategorizedSQLException("UPDATE", "UPDATE Entrevista", ora))
                .when(reportesService).cambiarEstado(3L, 3, "Apto");

        mockMvc.perform(put("/api/reportes/entrevistas/3/estado")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"estadoId\":3,\"resultado\":\"Apto\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("ORA-20001: Faltan competencias"));
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void admin_cambioDeDecision_ok() throws Exception {
        mockMvc.perform(put("/api/reportes/entrevistas/5/decision")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decisionId\":1}"))
                .andExpect(status().isOk());
        verify(reportesService).cambiarDecision(5L, 1);
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void admin_eliminaPrompt_204() throws Exception {
        mockMvc.perform(delete("/api/prompts/Jefe de Planta")).andExpect(status().isNoContent());
        verify(promptService).eliminar("Jefe de Planta");
    }
}
