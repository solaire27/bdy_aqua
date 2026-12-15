package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.EvaluacionRequestDTO;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.CallableStatement;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Reportes RRHH (BDY1103): llama a PKG_RRHH_SALMONERA y lee las tablas del taller con JDBC.
 * No usa JPA porque las tablas del taller (Entrevista, Candidatos, Auditoria_RRHH...) no son
 * entidades de la app: las creó el script BDY1103_script_completo_v3.sql.
 */
@Service
public class ReportesService {

    private final JdbcTemplate jdbcTemplate;
    private final EvaluacionService evaluacionService;

    public ReportesService(JdbcTemplate jdbcTemplate, EvaluacionService evaluacionService) {
        this.jdbcTemplate = jdbcTemplate;
        this.evaluacionService = evaluacionService;
    }

    // ---------- Procedimientos que escriben con DBMS_OUTPUT ----------

    public List<String> reporteEstados() {
        // g_total_procesados es una variable pública del package y vive en la sesión de Oracle.
        // Con el pool de conexiones la sesión se reutiliza, así que se reinicia antes de cada reporte.
        return ejecutarConSalida("BEGIN PKG_RRHH_SALMONERA.g_total_procesados := 0; "
                + "PKG_RRHH_SALMONERA.PRC_GENERAR_REPORTE_ESTADOS; END;");
    }

    public List<String> actualizarTalentos(Double umbral) {
        // Sin umbral se usa la versión sin parámetros (sobrecarga, umbral 85).
        // El procedimiento ya borra Candidatos_Potenciales antes de insertar.
        if (umbral == null) {
            return ejecutarConSalida("BEGIN PKG_RRHH_SALMONERA.PRC_ACTUALIZAR_POTENTIAL_MAN; END;");
        }
        return ejecutarConSalida("BEGIN PKG_RRHH_SALMONERA.PRC_ACTUALIZAR_POTENTIAL_MAN(?); END;", umbral);
    }

    /**
     * Ejecuta un bloque PL/SQL y devuelve lo que escribió con DBMS_OUTPUT.
     * Todo pasa en la MISMA conexión (ConnectionCallback): el buffer de DBMS_OUTPUT es de la sesión,
     * y con otra conexión del pool no se vería nada. Se hace DISABLE antes de ENABLE para vaciar
     * líneas que hubieran quedado de un uso anterior de esa conexión.
     */
    private List<String> ejecutarConSalida(String bloque, Object... parametros) {
        return jdbcTemplate.execute((ConnectionCallback<List<String>>) con -> {
            ejecutar(con, "BEGIN DBMS_OUTPUT.DISABLE; DBMS_OUTPUT.ENABLE(NULL); END;");
            try {
                try (CallableStatement cs = con.prepareCall(bloque)) {
                    for (int i = 0; i < parametros.length; i++) {
                        cs.setObject(i + 1, parametros[i]);
                    }
                    cs.execute();
                }
                List<String> lineas = new ArrayList<>();
                try (CallableStatement cs = con.prepareCall("BEGIN DBMS_OUTPUT.GET_LINE(?, ?); END;")) {
                    cs.registerOutParameter(1, Types.VARCHAR);
                    cs.registerOutParameter(2, Types.INTEGER);
                    while (true) {
                        cs.execute();
                        if (cs.getInt(2) != 0) {
                            break; // status 1 = no quedan líneas
                        }
                        String linea = cs.getString(1);
                        lineas.add(linea == null ? "" : linea);
                    }
                }
                return lineas;
            } finally {
                ejecutar(con, "BEGIN DBMS_OUTPUT.DISABLE; END;");
            }
        });
    }

    private static void ejecutar(Connection con, String bloque) throws SQLException {
        try (CallableStatement cs = con.prepareCall(bloque)) {
            cs.execute();
        }
    }

    // ---------- Función y procedimiento con parámetros ----------

    public List<Map<String, Object>> promedios() {
        return jdbcTemplate.queryForList("""
                SELECT e.ID AS "entrevistaId",
                       c.Nombre AS "candidato",
                       car.Nombre_Cargo AS "cargo",
                       PKG_RRHH_SALMONERA.FN_CALCULAR_PROMEDIO_IA(e.ID) AS "promedio"
                FROM Entrevista e
                JOIN Candidatos c ON e.Candidatos_Id = c.Id
                JOIN Cargos car ON e.Cargos_ID = car.ID
                ORDER BY e.ID""");
    }

    public String resumen(Long entrevistaId) {
        return jdbcTemplate.execute((ConnectionCallback<String>) con -> {
            try (CallableStatement cs = con.prepareCall("{call PKG_RRHH_SALMONERA.PRC_RESUMEN_CANDIDATO(?, ?)}")) {
                cs.setLong(1, entrevistaId);
                cs.registerOutParameter(2, Types.VARCHAR);
                cs.execute();
                return cs.getString(2);
            }
        });
    }

    // ---------- Tablas que llenan el procedimiento y los triggers ----------

    public List<Map<String, Object>> talentos() {
        return jdbcTemplate.queryForList("""
                SELECT Entrevista_ID AS "entrevistaId", Nombre AS "nombre", Correo AS "correo",
                       Promedio_IA AS "promedioIa"
                FROM Candidatos_Potenciales
                ORDER BY Promedio_IA DESC""");
    }

    public List<Map<String, Object>> auditoriaDecisiones() {
        return jdbcTemplate.queryForList("""
                SELECT ID_Auditoria AS "id", Entrevista_ID AS "entrevistaId", Decision_ID AS "decisionId",
                       Usuario_BD AS "usuarioBd", TO_CHAR(Fecha_Hora, 'YYYY-MM-DD HH24:MI:SS') AS "fechaHora"
                FROM Auditoria_RRHH
                ORDER BY ID_Auditoria DESC""");
    }

    public List<Map<String, Object>> auditoriaSentencias() {
        return jdbcTemplate.queryForList("""
                SELECT ID_Auditoria AS "id", TO_CHAR(Fecha_Hora, 'YYYY-MM-DD HH24:MI:SS') AS "fechaHora",
                       Operacion AS "operacion", Filas AS "filas", Detalle AS "detalle", Usuario_BD AS "usuarioBd"
                FROM Auditoria_Sentencias
                ORDER BY ID_Auditoria DESC""");
    }

    // ---------- UPDATE que disparan los triggers ----------

    /**
     * Cambia el estado en la postulación de la app (solicitud_evaluacion), no directo en Entrevista:
     * TRG_PUENTE_SOLICITUD lo copia a Entrevista, ahí corre TRG_VALIDAR_EVALUACION y el tablero
     * kanban queda igual que la tabla del taller. Si TRG_VALIDAR_EVALUACION lanza ORA-20001,
     * GlobalExceptionHandler lo devuelve como 409.
     *
     * Completado (3) no existe como columna en el kanban: en la app una postulación se finaliza con el
     * dictamen del psicólogo. Por eso el 3 registra el dictamen (Apto / Apto con Observaciones / No Apto)
     * por el mismo camino que la app: postulación FINALIZADA (TRG_PUENTE_SOLICITUD -> TRG_VALIDAR_EVALUACION)
     * y evaluación guardada (TRG_PUENTE_DICTAMEN -> Decision_ID -> TRG_AUDITAR_DECISION).
     */
    public void cambiarEstado(Long entrevistaId, Integer estadoId, String resultado) {
        if (estadoId != null && estadoId == 3) {
            if (resultado == null || resultado.isBlank()) {
                throw new IllegalArgumentException("Para finalizar hay que indicar el dictamen (Apto, Apto con Observaciones o No Apto)");
            }
            EvaluacionRequestDTO dto = new EvaluacionRequestDTO();
            dto.setSolicitudId(entrevistaId);
            dto.setResultadoGeneral(resultado.trim());
            dto.setObservaciones("Dictamen registrado desde la demo de triggers (Reportes RRHH).");
            evaluacionService.registrarEvaluacion(dto);
            return;
        }
        String estadoApp = switch (estadoId == null ? 0 : estadoId) {
            case 1 -> "NUEVA_POSTULACION";
            case 2 -> "PENDIENTE";
            default -> throw new IllegalArgumentException("estadoId debe ser 1, 2 o 3");
        };
        // Solo si cambia el estado del taller (EN_PROCESO ya es "En Evaluación": no se devuelve a PENDIENTE)
        int filas = jdbcTemplate.update(
                "UPDATE solicitud_evaluacion SET estado = ? WHERE id = ? AND FN_ESTADO_TALLER(estado) <> ?",
                estadoApp, entrevistaId, estadoId);
        if (filas > 0) {
            return;
        }
        // Ya estaba en ese estado (o la entrevista no tiene postulación): UPDATE directo, igual dispara los triggers
        filas = jdbcTemplate.update("UPDATE Entrevista SET Estado_ID = ? WHERE ID = ?", estadoId, entrevistaId);
        if (filas == 0) {
            throw new ResourceNotFoundException("No existe la entrevista " + entrevistaId);
        }
    }

    /** Dispara TRG_AUDITAR_DECISION (fila) y TRG_AUDITAR_SENTENCIA_ENTREVISTA (sentencia). */
    public void cambiarDecision(Long entrevistaId, Integer decisionId) {
        int filas = jdbcTemplate.update("UPDATE Entrevista SET Decision_ID = ? WHERE ID = ?", decisionId, entrevistaId);
        if (filas == 0) {
            throw new ResourceNotFoundException("No existe la entrevista " + entrevistaId);
        }
    }
}
