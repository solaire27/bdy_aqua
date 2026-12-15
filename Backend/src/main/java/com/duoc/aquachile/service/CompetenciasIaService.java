package com.duoc.aquachile.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * BDY1103: lleva las 3 competencias que puntúa la IA (escala 1 a 10) a la tabla del taller
 * Detalle_Competencias. La entrevista del taller tiene el mismo ID que la solicitud de la app,
 * así que FN_CALCULAR_PROMEDIO_IA, PRC_ACTUALIZAR_POTENTIAL_MAN y TRG_VALIDAR_EVALUACION
 * trabajan directo sobre lo que evaluó la IA.
 */
@Service
public class CompetenciasIaService {

    public record CompetenciaIa(String nombre, int puntaje, String comentario) {}

    // "- Liderazgo de equipos: 8/10 - Dirigió turnos de 14x14"
    private static final Pattern LINEA = Pattern.compile(
            "^\\s*(?:[-*•]|\\d+[.)])?\\s*(.+?)\\s*:\\s*(\\d{1,2})\\s*/\\s*10\\b\\s*(?:[-–—:]\\s*)?(.*)$");
    private static final Pattern ENCABEZADO = Pattern.compile("^\\s*[A-Za-zÁÉÍÓÚáéíóúÑñ ]+:\\s*$");

    private final JdbcTemplate jdbcTemplate;

    public CompetenciasIaService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Lee la sección "Competencias:" de la respuesta de la IA. Solo mira esa sección para no
     * confundirse con "Puntaje orientativo: X/10". Devuelve lista vacía si no la encuentra.
     */
    public static List<CompetenciaIa> parsear(String respuestaIa) {
        List<CompetenciaIa> resultado = new ArrayList<>();
        if (respuestaIa == null) {
            return resultado;
        }
        boolean enSeccion = false;
        for (String linea : respuestaIa.split("\\R")) {
            String limpia = linea.replace("*", "").trim();
            if (!enSeccion) {
                enSeccion = limpia.toLowerCase().startsWith("competencias");
                continue;
            }
            if (limpia.isEmpty()) {
                continue;
            }
            if (ENCABEZADO.matcher(limpia).matches()) {
                break; // empezó otra sección (Preguntas sugeridas:, Nota:, ...)
            }
            Matcher m = LINEA.matcher(limpia);
            if (m.matches()) {
                int puntaje = Math.max(1, Math.min(10, Integer.parseInt(m.group(2))));
                resultado.add(new CompetenciaIa(recortar(m.group(1), 50), puntaje, recortar(m.group(3), 500)));
            }
        }
        return resultado;
    }

    /**
     * Reemplaza las competencias de la entrevista con las que haya entregado la IA, sean 3 o no.
     * La regla de las 3 la hace cumplir la base: con otra cantidad FN_CALCULAR_PROMEDIO_IA da -1
     * y TRG_VALIDAR_EVALUACION no deja finalizar la postulación.
     * Si la respuesta no trae ninguna competencia legible, no se toca lo que ya había.
     *
     * @return cuántas competencias se guardaron
     */
    @Transactional
    public int guardar(Long entrevistaId, String respuestaIa) {
        List<CompetenciaIa> competencias = parsear(respuestaIa);
        if (competencias.isEmpty()) {
            System.err.println("La respuesta de la IA no trae la sección Competencias (entrevista " + entrevistaId + ").");
            return 0;
        }
        if (competencias.size() != 3) {
            System.err.println("La IA entregó " + competencias.size() + " competencias para la entrevista " + entrevistaId
                    + "; se guardan igual y el trigger no dejará finalizarla.");
        }
        jdbcTemplate.update("DELETE FROM Detalle_Competencias WHERE Entrevista_ID = ?", entrevistaId);
        for (CompetenciaIa c : competencias) {
            // Detalle_Competencias.ID no es IDENTITY en el script del taller
            jdbcTemplate.update("""
                    INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
                    SELECT NVL(MAX(ID), 0) + 1, ?, ?, ?, ? FROM Detalle_Competencias""",
                    entrevistaId, c.nombre(), c.puntaje(), c.comentario());
        }
        return competencias.size();
    }

    private static String recortar(String texto, int max) {
        String t = texto == null ? "" : texto.trim();
        return t.length() > max ? t.substring(0, max) : t;
    }
}
