-- =============================================================================
-- BDY1103 - Parche: auditoria de sentencias con detalle
-- Para una BD que YA tiene el script v3 corrido (no borra datos).
-- Correr con el mismo usuario de la app (el que tiene las tablas), en SQL Developer
-- o Database Actions: "Ejecutar script" (F5).
-- Si se corre el v3 completo desde cero, este parche no hace falta (ya lo incluye).
-- =============================================================================

-- Columnas nuevas (las filas antiguas quedan con Filas/Detalle vacios)
ALTER TABLE Auditoria_Sentencias ADD (Filas NUMBER, Detalle VARCHAR2(4000));

-- Variables compartidas entre los dos triggers (viven en la sesion)
CREATE OR REPLACE PACKAGE PKG_AUDITORIA_SENTENCIAS IS
    g_filas   NUMBER := 0;
    g_detalle VARCHAR2(4000);
END PKG_AUDITORIA_SENTENCIAS;
/

-- Trigger compuesto: limpia las variables al inicio de la sentencia y anota cada fila afectada
CREATE OR REPLACE TRIGGER TRG_DETALLE_SENTENCIA_ENTREVISTA
FOR INSERT OR UPDATE OR DELETE ON Entrevista
COMPOUND TRIGGER

    FUNCTION FN_NOMBRE_ESTADO(p_id IN NUMBER) RETURN VARCHAR2 IS
        v_nombre Estado.Tipo_Estado%TYPE;
    BEGIN
        IF p_id IS NULL THEN RETURN 'sin estado'; END IF;
        SELECT MIN(Tipo_Estado) INTO v_nombre FROM Estado WHERE ID = p_id;
        RETURN NVL(v_nombre, TO_CHAR(p_id));
    END FN_NOMBRE_ESTADO;

    FUNCTION FN_NOMBRE_DECISION(p_id IN NUMBER) RETURN VARCHAR2 IS
        v_nombre Decision.Resultado%TYPE;
    BEGIN
        IF p_id IS NULL THEN RETURN 'sin decision'; END IF;
        SELECT MIN(Resultado) INTO v_nombre FROM Decision WHERE ID = p_id;
        RETURN NVL(v_nombre, TO_CHAR(p_id));
    END FN_NOMBRE_DECISION;

    FUNCTION FN_NOMBRE_CANDIDATO(p_id IN NUMBER) RETURN VARCHAR2 IS
        v_nombre Candidatos.Nombre%TYPE;
    BEGIN
        SELECT MIN(Nombre) INTO v_nombre FROM Candidatos WHERE Id = p_id;
        RETURN NVL(v_nombre, 'candidato ' || p_id);
    END FN_NOMBRE_CANDIDATO;

    BEFORE STATEMENT IS
    BEGIN
        PKG_AUDITORIA_SENTENCIAS.g_filas   := 0;
        PKG_AUDITORIA_SENTENCIAS.g_detalle := NULL;
    END BEFORE STATEMENT;

    AFTER EACH ROW IS
        v_linea VARCHAR2(1000);  -- en bytes: nombres con tildes ocupan mas
    BEGIN
        IF INSERTING THEN
            v_linea := 'Entrevista ' || :NEW.ID || ' (' || FN_NOMBRE_CANDIDATO(:NEW.Candidatos_Id)
                       || '): creada en estado ' || FN_NOMBRE_ESTADO(:NEW.Estado_ID);
        ELSIF DELETING THEN
            v_linea := 'Entrevista ' || :OLD.ID || ' (' || FN_NOMBRE_CANDIDATO(:OLD.Candidatos_Id)
                       || '): eliminada (estaba en ' || FN_NOMBRE_ESTADO(:OLD.Estado_ID) || ')';
        ELSE
            v_linea := 'Entrevista ' || :NEW.ID || ' (' || FN_NOMBRE_CANDIDATO(:NEW.Candidatos_Id) || '):';
            IF NVL(:OLD.Estado_ID, -1) != NVL(:NEW.Estado_ID, -1) THEN
                v_linea := v_linea || ' estado ' || FN_NOMBRE_ESTADO(:OLD.Estado_ID)
                           || ' -> ' || FN_NOMBRE_ESTADO(:NEW.Estado_ID);
            END IF;
            IF NVL(:OLD.Decision_ID, -1) != NVL(:NEW.Decision_ID, -1) THEN
                v_linea := v_linea || ' decision ' || FN_NOMBRE_DECISION(:OLD.Decision_ID)
                           || ' -> ' || FN_NOMBRE_DECISION(:NEW.Decision_ID);
            END IF;
            IF NVL(:OLD.Estado_ID, -1) = NVL(:NEW.Estado_ID, -1)
               AND NVL(:OLD.Decision_ID, -1) = NVL(:NEW.Decision_ID, -1) THEN
                v_linea := v_linea || ' sin cambio de estado ni decision (sigue en '
                           || FN_NOMBRE_ESTADO(:NEW.Estado_ID) || ')';
            END IF;
        END IF;

        PKG_AUDITORIA_SENTENCIAS.g_filas := PKG_AUDITORIA_SENTENCIAS.g_filas + 1;
        IF PKG_AUDITORIA_SENTENCIAS.g_detalle IS NULL THEN
            PKG_AUDITORIA_SENTENCIAS.g_detalle := v_linea;
        ELSIF LENGTHB(PKG_AUDITORIA_SENTENCIAS.g_detalle) + LENGTHB(v_linea) < 3900 THEN
            PKG_AUDITORIA_SENTENCIAS.g_detalle := PKG_AUDITORIA_SENTENCIAS.g_detalle || ' | ' || v_linea;
        ELSIF PKG_AUDITORIA_SENTENCIAS.g_detalle NOT LIKE '%| ...' THEN
            PKG_AUDITORIA_SENTENCIAS.g_detalle := PKG_AUDITORIA_SENTENCIAS.g_detalle || ' | ...';
        END IF;
    END AFTER EACH ROW;

END TRG_DETALLE_SENTENCIA_ENTREVISTA;
/

-- TRIGGER A NIVEL DE SENTENCIA (sin FOR EACH ROW)
--    Se dispara UNA vez por sentencia DML sobre Entrevista, sin importar cuantas filas afecte.
CREATE OR REPLACE TRIGGER TRG_AUDITAR_SENTENCIA_ENTREVISTA
AFTER INSERT OR UPDATE OR DELETE ON Entrevista
DECLARE
v_operacion VARCHAR2(10);
BEGIN
    IF INSERTING THEN
        v_operacion := 'INSERT';
    ELSIF UPDATING THEN
        v_operacion := 'UPDATE';
ELSE
        v_operacion := 'DELETE';
END IF;

INSERT INTO Auditoria_Sentencias (Usuario_BD, Operacion, Fecha_Hora, Filas, Detalle)
VALUES (USER, v_operacion, SYSTIMESTAMP, PKG_AUDITORIA_SENTENCIAS.g_filas,
        NVL(PKG_AUDITORIA_SENTENCIAS.g_detalle, 'Ninguna entrevista afectada'));

PKG_AUDITORIA_SENTENCIAS.g_filas   := 0;
PKG_AUDITORIA_SENTENCIAS.g_detalle := NULL;
END;
/

-- Verificacion. Esperado: PKG_AUDITORIA_SENTENCIAS, TRG_DETALLE_SENTENCIA_ENTREVISTA y
-- TRG_AUDITAR_SENTENCIA_ENTREVISTA en estado VALID, y ninguna fila en user_errors.
SELECT object_type, object_name, status
FROM user_objects
WHERE object_name IN ('PKG_AUDITORIA_SENTENCIAS', 'TRG_DETALLE_SENTENCIA_ENTREVISTA', 'TRG_AUDITAR_SENTENCIA_ENTREVISTA');

SELECT name, type, line, text FROM user_errors ORDER BY name, sequence;
