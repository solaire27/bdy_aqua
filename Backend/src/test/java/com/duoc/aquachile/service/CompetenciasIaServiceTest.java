package com.duoc.aquachile.service;

import com.duoc.aquachile.service.CompetenciasIaService.CompetenciaIa;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CompetenciasIaServiceTest {

    private static final String RESPUESTA = """
            Puntaje orientativo: 7/10

            Fortalezas:
            - Experiencia en centros de cultivo

            Brechas:
            - Sin manejo de software de alimentación

            Competencias:
            - Liderazgo de equipos: 8/10 - Dirigió turnos de 14x14 con 12 operarios
            - **Gestión de crisis**: 6 / 10 – Poca evidencia ante mortalidades
            - Bioseguridad: 9/10

            Preguntas sugeridas:
            1) Pregunta: 5/10 no debe leerse
            """;

    @Mock
    private JdbcTemplate jdbcTemplate;

    @InjectMocks
    private CompetenciasIaService service;

    @Test
    void parsear_LeeSoloLaSeccionCompetencias() {
        List<CompetenciaIa> lista = CompetenciasIaService.parsear(RESPUESTA);
        assertEquals(3, lista.size());
        assertEquals(new CompetenciaIa("Liderazgo de equipos", 8, "Dirigió turnos de 14x14 con 12 operarios"), lista.get(0));
        assertEquals("Gestión de crisis", lista.get(1).nombre());
        assertEquals(6, lista.get(1).puntaje());
        assertEquals(new CompetenciaIa("Bioseguridad", 9, ""), lista.get(2));
    }

    @Test
    void parsear_SinSeccion_DevuelveVacio() {
        assertTrue(CompetenciasIaService.parsear("Puntaje orientativo: 7/10\nFortalezas:\n- algo").isEmpty());
        assertTrue(CompetenciasIaService.parsear(null).isEmpty());
    }

    @Test
    void parsear_AcotaPuntajeYLargoDelNombre() {
        String nombreLargo = "x".repeat(80);
        List<CompetenciaIa> lista = CompetenciasIaService.parsear("Competencias:\n- " + nombreLargo + ": 0/10 - nada");
        assertEquals(1, lista.size());
        assertEquals(1, lista.get(0).puntaje());
        assertEquals(50, lista.get(0).nombre().length());
    }

    @Test
    void guardar_ConTresCompetencias_ReemplazaLasDeLaEntrevista() {
        assertEquals(3, service.guardar(7L, RESPUESTA));
        verify(jdbcTemplate).update("DELETE FROM Detalle_Competencias WHERE Entrevista_ID = ?", 7L);
        verify(jdbcTemplate).update(contains("INSERT INTO Detalle_Competencias"), eq(7L), eq("Liderazgo de equipos"), eq(8), anyString());
        verify(jdbcTemplate, times(3)).update(contains("INSERT INTO Detalle_Competencias"), any(), any(), any(), any());
    }

    @Test
    void guardar_ConMenosDeTres_LasGuardaIgual() {
        assertEquals(2, service.guardar(7L, "Competencias:\n- Liderazgo: 8/10 - ok\n- Crisis: 6/10 - ok"));
        verify(jdbcTemplate).update("DELETE FROM Detalle_Competencias WHERE Entrevista_ID = ?", 7L);
        verify(jdbcTemplate, times(2)).update(contains("INSERT INTO Detalle_Competencias"), any(), any(), any(), any());
    }

    @Test
    void guardar_ConCuatro_GuardaLasCuatro() {
        String r = "Competencias:\n- A: 8/10\n- B: 7/10\n- C: 6/10\n- D: 5/10";
        assertEquals(4, service.guardar(7L, r));
        verify(jdbcTemplate, times(4)).update(contains("INSERT INTO Detalle_Competencias"), any(), any(), any(), any());
    }

    @Test
    void guardar_SinSeccion_NoTocaLaTabla() {
        assertEquals(0, service.guardar(7L, "Puntaje orientativo: 7/10"));
        verifyNoInteractions(jdbcTemplate);
    }
}
