-- =============================================================================
-- BDY1103 - SCRIPT UNICO Y COMPLETO (AquaChile, Oracle)
-- Ejecutar completo, de una sola vez, con el MISMO usuario que usa la app (DB_USERNAME
-- del .env): los triggers puente van sobre las tablas de la app y tienen que estar en
-- el mismo esquema. En SQL Developer: abrir el archivo y usar "Run Script" (F5).
-- En Database Actions de Oracle Cloud: SQL > pegar > "Run Script".
-- Es repetible: borra y recrea todo lo anterior al comienzo.
-- Ojo: al repetirlo se pierden las competencias que ya evaluo la IA (Detalle_Competencias).
-- Se recuperan con "Reintentar IA" en la postulacion.
-- v3: los candidatos, entrevistas y competencias YA NO son datos de prueba. Llegan desde la
--     app (portal de postulacion) por los triggers puente de la seccion 7b, y las competencias
--     las escribe el backend con lo que evalua la IA (escala 1 a 10).
--     REQUISITO: la app tiene que haber arrancado una vez contra esta base, para que Hibernate
--     cree candidatos_app, solicitud_evaluacion y evaluacion.
-- Orden: limpieza > tablas > catalogos > tablas nuevas > package > triggers
--        > puente app -> taller (+ copia de lo que ya exista en la app) > verificacion.
-- Los triggers se crean AL FINAL a proposito: asi la carga de datos no genera
-- filas de auditoria.
-- =============================================================================
SET DEFINE OFF
SET SERVEROUTPUT ON

-- =============================================================================
-- 0. LIMPIEZA (ignora los errores de "no existe")
-- =============================================================================
BEGIN
FOR t IN (SELECT column_value AS nombre FROM TABLE(sys.odcivarchar2list(
        'Detalle_Competencias','Candidatos_Potenciales','Auditoria_RRHH','Auditoria_Sentencias',
        'Entrevista','Sede','Ciudad','Region','Pais','Cargos','Familia_Cargo',
        'Candidatos','Decision','Estado','Psicologo'))) LOOP
BEGIN
EXECUTE IMMEDIATE 'DROP TABLE ' || t.nombre || ' CASCADE CONSTRAINTS PURGE';
EXCEPTION
            WHEN OTHERS THEN
                IF SQLCODE != -942 THEN RAISE; END IF;
END;
END LOOP;
BEGIN
EXECUTE IMMEDIATE 'DROP PACKAGE PKG_RRHH_SALMONERA';
EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE != -4043 THEN RAISE; END IF;
END;
END;
/

-- =============================================================================
-- 1. CREACIÓN DE TABLAS (DDL)
-- =============================================================================
CREATE TABLE Candidatos
(
    Id              NUMBER  NOT NULL ,
    Nombre          VARCHAR2 (100)  NOT NULL ,
    Link_CV         VARCHAR2 (200)  NOT NULL ,
    Link_formulario VARCHAR2 (200)  NOT NULL ,
    Rut             VARCHAR2 (13)  NOT NULL ,
    Correo          VARCHAR2 (200)  NOT NULL ,
    Telefono        VARCHAR2 (13)  NOT NULL ,
    Direccion       VARCHAR2 (200)  NOT NULL
)
    LOGGING;

ALTER TABLE Candidatos ADD CONSTRAINT Candidatos_PK PRIMARY KEY ( Id ) ;

CREATE TABLE Cargos
(
    ID               NUMBER  NOT NULL ,
    Nombre_Cargo     VARCHAR2 (50)  NOT NULL ,
    Familia_Cargo_ID NUMBER  NOT NULL
)
    LOGGING;

ALTER TABLE Cargos ADD CONSTRAINT Cargos_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Ciudad
(
    ID        NUMBER  NOT NULL ,
    Ciudad    VARCHAR2 (100)  NOT NULL ,
    Region_ID NUMBER  NOT NULL
)
    LOGGING;

ALTER TABLE Ciudad ADD CONSTRAINT Ciudad_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Decision
(
    ID        NUMBER  NOT NULL ,
    Resultado VARCHAR2 (20)  NOT NULL
)
    LOGGING;

ALTER TABLE Decision ADD CONSTRAINT Decision_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Detalle_Competencias
(
    ID                 NUMBER  NOT NULL ,
    Entrevista_ID      NUMBER  NOT NULL ,
    Nombre_Competencia VARCHAR2 (50)  NOT NULL ,
    Puntaje_IA         NUMBER ,
    Comentario_Copilot VARCHAR2 (500)
)
    LOGGING;

ALTER TABLE Detalle_Competencias ADD CONSTRAINT Detalle_Competencias_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Entrevista
(
    ID              NUMBER  NOT NULL ,
    Fecha           TIMESTAMP ,
    Candidatos_Id   NUMBER  NOT NULL ,
    Estado_ID       NUMBER  NOT NULL ,
    Cargos_ID       NUMBER  NOT NULL ,
    Decision_ID     NUMBER ,
    Psicologo_Id    NUMBER ,
    Link_Informe    VARCHAR2 (200) ,
    Link_Pauta      VARCHAR2 (200) ,
    Link_Entrevista VARCHAR2 (200) ,
    Sede_ID         NUMBER  NOT NULL
)
    LOGGING;

ALTER TABLE Entrevista ADD CONSTRAINT Entrevista_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Estado
(
    ID          NUMBER  NOT NULL ,
    Tipo_Estado VARCHAR2 (20)  NOT NULL
)
    LOGGING;

ALTER TABLE Estado ADD CONSTRAINT Estado_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Familia_Cargo
(
    ID             NUMBER  NOT NULL ,
    Nombre_familia VARCHAR2 (50)  NOT NULL
)
    LOGGING;

ALTER TABLE Familia_Cargo ADD CONSTRAINT Familia_Cargo_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Pais
(
    ID          NUMBER  NOT NULL ,
    Nombre_Pais VARCHAR2 (100)  NOT NULL
)
    LOGGING;

ALTER TABLE Pais ADD CONSTRAINT Pais_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Psicologo
(
    Id     NUMBER  NOT NULL ,
    Nombre VARCHAR2 (100)  NOT NULL ,
    Rut    VARCHAR2 (13)  NOT NULL ,
    Correo VARCHAR2 (100)  NOT NULL
)
    LOGGING;

ALTER TABLE Psicologo ADD CONSTRAINT Psicologo_PK PRIMARY KEY ( Id ) ;

CREATE TABLE Region
(
    ID            NUMBER  NOT NULL ,
    Nombre_Región VARCHAR2 (100)  NOT NULL ,
    Pais_ID       NUMBER  NOT NULL
)
    LOGGING;

ALTER TABLE Region ADD CONSTRAINT Region_PK PRIMARY KEY ( ID ) ;

CREATE TABLE Sede
(
    ID            NUMBER  NOT NULL ,
    Nombre_Sede   VARCHAR2 (50)  NOT NULL ,
    Contacto_sede VARCHAR2 (14)  NOT NULL ,
    Ciudad_ID     NUMBER  NOT NULL
)
    LOGGING;

ALTER TABLE Sede ADD CONSTRAINT Sede_PK PRIMARY KEY ( ID ) ;

-- =============================================================================
-- 1b. LLAVES FORÁNEAS (CONSTRAINTS)
-- =============================================================================
ALTER TABLE Cargos ADD CONSTRAINT Cargos_Familia_Cargo_FK FOREIGN KEY (Familia_Cargo_ID) REFERENCES Familia_Cargo (ID) NOT DEFERRABLE;
ALTER TABLE Ciudad ADD CONSTRAINT Ciudad_Region_FK FOREIGN KEY (Region_ID) REFERENCES Region (ID) NOT DEFERRABLE;
ALTER TABLE Detalle_Competencias ADD CONSTRAINT Detalle_Competencias_Entrevista_FK FOREIGN KEY (Entrevista_ID) REFERENCES Entrevista (ID) NOT DEFERRABLE;
ALTER TABLE Entrevista ADD CONSTRAINT Entrevista_Candidatos_FK FOREIGN KEY (Candidatos_Id) REFERENCES Candidatos (Id) NOT DEFERRABLE;
ALTER TABLE Entrevista ADD CONSTRAINT Entrevista_Cargos_FK FOREIGN KEY (Cargos_ID) REFERENCES Cargos (ID) NOT DEFERRABLE;
ALTER TABLE Entrevista ADD CONSTRAINT Entrevista_Decision_FK FOREIGN KEY (Decision_ID) REFERENCES Decision (ID) NOT DEFERRABLE;
ALTER TABLE Entrevista ADD CONSTRAINT Entrevista_Estado_FK FOREIGN KEY (Estado_ID) REFERENCES Estado (ID) NOT DEFERRABLE;
ALTER TABLE Entrevista ADD CONSTRAINT Entrevista_Psicologo_FK FOREIGN KEY (Psicologo_Id) REFERENCES Psicologo (Id) NOT DEFERRABLE;
ALTER TABLE Entrevista ADD CONSTRAINT Entrevista_Sede_FK FOREIGN KEY (Sede_ID) REFERENCES Sede (ID) NOT DEFERRABLE;
ALTER TABLE Region ADD CONSTRAINT Region_Pais_FK FOREIGN KEY (Pais_ID) REFERENCES Pais (ID) NOT DEFERRABLE;
ALTER TABLE Sede ADD CONSTRAINT Sede_Ciudad_FK FOREIGN KEY (Ciudad_ID) REFERENCES Ciudad (ID) NOT DEFERRABLE;

-- =============================================================================
-- 2. DATOS BASE (DML)
-- =============================================================================

-- Tablas maestras de Estado y Decisión
INSERT INTO Estado (ID, Tipo_Estado) VALUES (1, 'Solicitado');
INSERT INTO Estado (ID, Tipo_Estado) VALUES (2, 'En Evaluación');
INSERT INTO Estado (ID, Tipo_Estado) VALUES (3, 'Completado');

INSERT INTO Decision (ID, Resultado) VALUES (1, 'Seleccionado');
INSERT INTO Decision (ID, Resultado) VALUES (2, 'No Seleccionado');
INSERT INTO Decision (ID, Resultado) VALUES (3, 'Pendiente');

-- Tablas de Cargos
INSERT INTO Familia_Cargo (ID, Nombre_familia) VALUES (1, 'Producción Agua Mar');
INSERT INTO Familia_Cargo (ID, Nombre_familia) VALUES (2, 'Planta de Procesos');
INSERT INTO Familia_Cargo (ID, Nombre_familia) VALUES (3, 'Administración');

INSERT INTO Cargos (ID, Nombre_Cargo, Familia_Cargo_ID) VALUES (1, 'Jefe de Centro', 1);
INSERT INTO Cargos (ID, Nombre_Cargo, Familia_Cargo_ID) VALUES (2, 'Asistente de Centro', 1);
INSERT INTO Cargos (ID, Nombre_Cargo, Familia_Cargo_ID) VALUES (3, 'Operario Fileteo', 2);
INSERT INTO Cargos (ID, Nombre_Cargo, Familia_Cargo_ID) VALUES (4, 'Analista Reclutamiento', 3);

-- Tablas de Ubicación Geográfica
INSERT INTO Pais (ID, Nombre_Pais) VALUES (1, 'Chile');

INSERT INTO Region (ID, Nombre_Región, Pais_ID) VALUES (1, 'Los Lagos', 1);
INSERT INTO Region (ID, Nombre_Región, Pais_ID) VALUES (2, 'Aysén', 1);

INSERT INTO Ciudad (ID, Ciudad, Region_ID) VALUES (1, 'Puerto Varas', 1);
INSERT INTO Ciudad (ID, Ciudad, Region_ID) VALUES (2, 'Puerto Montt', 1);
INSERT INTO Ciudad (ID, Ciudad, Region_ID) VALUES (3, 'Quellón', 1);

INSERT INTO Sede (ID, Nombre_Sede, Contacto_sede, Ciudad_ID) VALUES (1, 'Oficina Central RRHH', '+56912345678', 1);
INSERT INTO Sede (ID, Nombre_Sede, Contacto_sede, Ciudad_ID) VALUES (2, 'Planta Chinquihue', '+56987654321', 2);
INSERT INTO Sede (ID, Nombre_Sede, Contacto_sede, Ciudad_ID) VALUES (3, 'Base Quellón', '+56911223344', 3);

-- Tabla Psicólogos
INSERT INTO Psicologo (Id, Nombre, Rut, Correo) VALUES (1, 'Valentina Soto', '15234567-8', 'vsoto@salmonera.cl');
INSERT INTO Psicologo (Id, Nombre, Rut, Correo) VALUES (2, 'Felipe Mansilla', '16789012-3', 'fmansilla@salmonera.cl');

-- Candidatos, Entrevista y Detalle_Competencias parten vacias: las llena el flujo real de la app.

COMMIT;

-- =============================================================================
-- 3. TABLAS NUEVAS (las usa el package, por eso van antes que el)
-- =============================================================================
CREATE TABLE Candidatos_Potenciales (
                                        Entrevista_ID NUMBER,
                                        Nombre        VARCHAR2(100),
                                        Correo        VARCHAR2(200),
                                        Promedio_IA   NUMBER(5,2)
);

CREATE TABLE Auditoria_RRHH (
                                ID_Auditoria NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                Entrevista_ID NUMBER,
                                Usuario_BD    VARCHAR2(50),
                                Decision_ID   NUMBER,
                                Fecha_Hora    TIMESTAMP
);

CREATE TABLE Auditoria_Sentencias (
                                      ID_Auditoria NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                      Usuario_BD   VARCHAR2(50),
                                      Operacion    VARCHAR2(10),
                                      Fecha_Hora   TIMESTAMP,
                                      Filas        NUMBER,          -- filas afectadas por la sentencia
                                      Detalle      VARCHAR2(4000)   -- que entrevistas cambiaron y como
);

-- =============================================================================
-- 5. PACKAGE PKG_RRHH_SALMONERA (publico y privado)
-- =============================================================================
-- Especificacion del package (interfaz publica)
CREATE OR REPLACE PACKAGE PKG_RRHH_SALMONERA IS

    -- variable publica
    g_total_procesados NUMBER := 0;

    -- funcion CON parametro: promedio IA de una entrevista (-1 si no tiene 3 competencias)
    FUNCTION FN_CALCULAR_PROMEDIO_IA(p_entrevista_id IN NUMBER) RETURN NUMBER;

    -- funcion SIN parametros: total de entrevistas registradas
    FUNCTION FN_TOTAL_ENTREVISTAS RETURN NUMBER;

    -- procedimiento SIN parametros: reporte agrupado por estado
    PROCEDURE PRC_GENERAR_REPORTE_ESTADOS;

    -- procedimiento SIN parametros (sobrecarga): usa el umbral estandar de 8.5 (escala 1 a 10)
    PROCEDURE PRC_ACTUALIZAR_POTENTIAL_MAN;

    -- procedimiento CON parametro (sobrecarga): umbral de puntaje recibido
    PROCEDURE PRC_ACTUALIZAR_POTENTIAL_MAN(p_umbral IN NUMBER);

    -- procedimiento CON parametros IN y OUT: resumen de un candidato (usa RECORD)
    PROCEDURE PRC_RESUMEN_CANDIDATO(p_entrevista_id IN NUMBER,
                                    p_resumen       OUT VARCHAR2);

END PKG_RRHH_SALMONERA;
/

-- Cuerpo del package
CREATE OR REPLACE PACKAGE BODY PKG_RRHH_SALMONERA IS

    -- ELEMENTOS PRIVADOS (no aparecen en la especificacion)
    c_competencias_requeridas CONSTANT NUMBER := 3;

    -- funcion privada: decide si un promedio califica como talento
    FUNCTION FN_ES_TALENTO(p_promedio IN NUMBER, p_umbral IN NUMBER) RETURN BOOLEAN IS
BEGIN
RETURN (p_promedio != -1 AND p_promedio >= p_umbral);
END FN_ES_TALENTO;

    -- FUNCIONES PUBLICAS
    FUNCTION FN_CALCULAR_PROMEDIO_IA(p_entrevista_id IN NUMBER) RETURN NUMBER IS
        CURSOR c_competencias IS
SELECT Puntaje_IA
FROM Detalle_Competencias
WHERE Entrevista_ID = p_entrevista_id;

v_suma     NUMBER := 0;
        v_conteo   NUMBER := 0;
        v_promedio NUMBER(5,2);
BEGIN
FOR reg IN c_competencias LOOP
            v_suma   := v_suma + NVL(reg.Puntaje_IA, 0);
            v_conteo := v_conteo + 1;
END LOOP;

        IF v_conteo = c_competencias_requeridas THEN
            v_promedio := v_suma / c_competencias_requeridas;
RETURN ROUND(v_promedio, 2);
ELSE
            RETURN -1;
END IF;

EXCEPTION
        WHEN OTHERS THEN
            RETURN -1;
END FN_CALCULAR_PROMEDIO_IA;

    FUNCTION FN_TOTAL_ENTREVISTAS RETURN NUMBER IS
        v_total NUMBER;
BEGIN
SELECT COUNT(*) INTO v_total FROM Entrevista;
RETURN v_total;
END FN_TOTAL_ENTREVISTAS;

    -- PROCEDIMIENTO 1 (sin parametros): cursores anidados Estado > Entrevista
    PROCEDURE PRC_GENERAR_REPORTE_ESTADOS IS
        CURSOR c_estados IS
SELECT ID, Tipo_Estado FROM Estado ORDER BY ID ASC;

CURSOR c_entrevistas(p_estado_id NUMBER) IS
SELECT e.ID AS Entrevista_ID,
       c.Nombre AS Nombre_Candidato,
       car.Nombre_Cargo
FROM Entrevista e
         JOIN Candidatos c ON e.Candidatos_Id = c.Id
         JOIN Cargos car ON e.Cargos_ID = car.ID
WHERE e.Estado_ID = p_estado_id;

v_candidatos_por_estado NUMBER;
        v_promedio_candidato    NUMBER(5,2);
        exc_estado_vacio        EXCEPTION;
BEGIN
        DBMS_OUTPUT.PUT_LINE('=========================================================');
        DBMS_OUTPUT.PUT_LINE('      REPORTE DE CANDIDATOS AGRUPADOS POR ESTADO         ');
        DBMS_OUTPUT.PUT_LINE('=========================================================');

FOR reg_estado IN c_estados LOOP
            DBMS_OUTPUT.PUT_LINE('ESTADO: ' || UPPER(reg_estado.Tipo_Estado));
            v_candidatos_por_estado := 0;

BEGIN
FOR reg_entrevista IN c_entrevistas(reg_estado.ID) LOOP
                    v_candidatos_por_estado := v_candidatos_por_estado + 1;
                    g_total_procesados := g_total_procesados + 1;

                    DBMS_OUTPUT.PUT_LINE('   - Postulante: ' || reg_entrevista.Nombre_Candidato
                                         || ' (' || reg_entrevista.Nombre_Cargo || ')');

                    v_promedio_candidato := FN_CALCULAR_PROMEDIO_IA(reg_entrevista.Entrevista_ID);

                    IF v_promedio_candidato = -1 THEN
                        DBMS_OUTPUT.PUT_LINE('     => Error: Evaluaciones incompletas.');
ELSE
                        DBMS_OUTPUT.PUT_LINE('     => PROMEDIO IA: ' || v_promedio_candidato || ' pts.');
END IF;
END LOOP;

                IF v_candidatos_por_estado = 0 THEN
                    RAISE exc_estado_vacio;
END IF;

EXCEPTION
                WHEN exc_estado_vacio THEN
                    DBMS_OUTPUT.PUT_LINE('No hay nadie actualmente con este estado.');
END;
            DBMS_OUTPUT.PUT_LINE('---------------------------------------------------------');
END LOOP;

        DBMS_OUTPUT.PUT_LINE('Total de candidatos procesados: ' || g_total_procesados);
END PRC_GENERAR_REPORTE_ESTADOS;

    -- PROCEDIMIENTO 2a (sin parametros): delega en la sobrecarga con el umbral estandar
    PROCEDURE PRC_ACTUALIZAR_POTENTIAL_MAN IS
BEGIN
        PRC_ACTUALIZAR_POTENTIAL_MAN(8.5);
END PRC_ACTUALIZAR_POTENTIAL_MAN;

    -- PROCEDIMIENTO 2b (con parametro): inserta talentos sobre el umbral recibido
    PROCEDURE PRC_ACTUALIZAR_POTENTIAL_MAN(p_umbral IN NUMBER) IS
        CURSOR c_pendientes IS
SELECT e.ID, c.Nombre, c.Correo
FROM Entrevista e
         JOIN Candidatos c ON e.Candidatos_Id = c.Id
WHERE e.Estado_ID = 2;

v_promedio   NUMBER(5,2);
        v_insertados NUMBER := 0;
        v_errores    NUMBER := 0;
BEGIN
        DBMS_OUTPUT.PUT_LINE('Iniciando evaluacion masiva de talentos (umbral: ' || p_umbral || ')...');

        DELETE FROM Candidatos_Potenciales;
        DBMS_OUTPUT.PUT_LINE('Tabla de talentos reiniciada.');
FOR reg IN c_pendientes LOOP
            SAVEPOINT sp_antes_insert;

BEGIN
                v_promedio := FN_CALCULAR_PROMEDIO_IA(reg.ID);

                IF FN_ES_TALENTO(v_promedio, p_umbral) THEN
                    INSERT INTO Candidatos_Potenciales (Entrevista_ID, Nombre, Correo, Promedio_IA)
                    VALUES (reg.ID, reg.Nombre, reg.Correo, v_promedio);

                    v_insertados := v_insertados + 1;
                    DBMS_OUTPUT.PUT_LINE(' - Exito: ' || reg.Nombre || ' registrado (' || v_promedio || ' pts)');
END IF;

EXCEPTION
                WHEN OTHERS THEN
                    ROLLBACK TO sp_antes_insert;
                    v_errores := v_errores + 1;
                    DBMS_OUTPUT.PUT_LINE(' - Fallo aislado en registro: ' || reg.Nombre || ': ' || SQLERRM);
END;
END LOOP;

COMMIT;
DBMS_OUTPUT.PUT_LINE('---------------------------------------------------------');
        DBMS_OUTPUT.PUT_LINE('Proceso finalizado. Insertados: ' || v_insertados
                             || ' | Errores omitidos: ' || v_errores);

EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK;
            DBMS_OUTPUT.PUT_LINE('Error critico a nivel de procedimiento: ' || SQLERRM);
END PRC_ACTUALIZAR_POTENTIAL_MAN;

    -- PROCEDIMIENTO 3 (IN / OUT): usa RECORD; pensado para ser llamado desde otras aplicaciones
    PROCEDURE PRC_RESUMEN_CANDIDATO(p_entrevista_id IN NUMBER,
                                    p_resumen       OUT VARCHAR2) IS
        -- Los campos llevan prefijo f_ para que no choquen con nombres de tablas:
        -- un campo llamado "estado" tapaba a la tabla Estado dentro del propio
        -- RECORD y Estado.Tipo_Estado%TYPE daba PLS-00320.
        TYPE t_ficha IS RECORD (
            f_nombre    Candidatos.Nombre%TYPE,
            f_cargo     Cargos.Nombre_Cargo%TYPE,
            f_estado    Estado.Tipo_Estado%TYPE,
            f_veredicto Decision.Resultado%TYPE
        );
        v_ficha    t_ficha;
        v_promedio NUMBER;
BEGIN
SELECT c.Nombre, car.Nombre_Cargo, est.Tipo_Estado,
       NVL(d.Resultado, 'Sin veredicto')
INTO v_ficha
FROM Entrevista e
         JOIN Candidatos c   ON e.Candidatos_Id = c.Id
         JOIN Cargos car     ON e.Cargos_ID = car.ID
         JOIN Estado est     ON e.Estado_ID = est.ID
         LEFT JOIN Decision d ON e.Decision_ID = d.ID
WHERE e.ID = p_entrevista_id;

v_promedio := FN_CALCULAR_PROMEDIO_IA(p_entrevista_id);

        p_resumen := v_ficha.f_nombre || ' | ' || v_ficha.f_cargo || ' | ' || v_ficha.f_estado
                     || ' | ' || v_ficha.f_veredicto || ' | Promedio IA: '
                     || CASE WHEN v_promedio = -1 THEN 'evaluacion incompleta'
                             ELSE TO_CHAR(v_promedio) END;

EXCEPTION
        WHEN NO_DATA_FOUND THEN
            p_resumen := 'No existe la entrevista ' || p_entrevista_id;
END PRC_RESUMEN_CANDIDATO;

END PKG_RRHH_SALMONERA;
/

-- =============================================================================
-- 6. TRIGGERS DE FILA
-- =============================================================================
-- TRIGGER 1: CONTROL DE REGLA DE NEGOCIO (Validación antes de actualizar)
-- Bloquear el paso a estado "Completado" (ID 3) si el candidato no tiene exactamente 3 competencias evaluadas por Copilot.

CREATE OR REPLACE TRIGGER TRG_VALIDAR_EVALUACION
BEFORE UPDATE OF Estado_ID ON Entrevista
    FOR EACH ROW
DECLARE
v_total_procesados_competencias NUMBER;
BEGIN
    -- Si el usuario está intentando cambiar el estado a "Completado" (ID = 3)
    IF :NEW.Estado_ID = 3 THEN
        
        -- cuenta cuantas competencias tiene el candidato
SELECT COUNT(*)
INTO v_total_procesados_competencias
FROM Detalle_Competencias
WHERE Entrevista_ID = :NEW.ID;

-- Si no tiene exactamente 3, cancela la actualización con un error
IF v_total_procesados_competencias != 3 THEN
            RAISE_APPLICATION_ERROR(-20001, 'REGLA DE NEGOCIO: No se puede finalizar la entrevista. El candidato debe tener exactamente 3 competencias evaluadas por IA.');
END IF;

END IF;
END;
/


-- TRIGGER 2: AUDITORÍA DE CONTRATACIONES
-- Registrar silenciosamente en una tabla anexa cada vez que un candidato recibe una Decisión (Contratado/Rechazado).
-- ============================================================================


CREATE OR REPLACE TRIGGER TRG_AUDITAR_DECISION
AFTER UPDATE OF Decision_ID ON Entrevista
    FOR EACH ROW
BEGIN
    -- Solo audita si se le asignó una decisión válida (evitamos nulos)
    IF :NEW.Decision_ID IS NOT NULL AND :NEW.Decision_ID != NVL(:OLD.Decision_ID, -1) THEN
        
        INSERT INTO Auditoria_RRHH (Entrevista_ID, Usuario_BD, Decision_ID, Fecha_Hora)
        VALUES (:NEW.ID, USER, :NEW.Decision_ID, SYSTIMESTAMP);

END IF;
END;
/

-- =============================================================================
-- 7. TRIGGER DE SENTENCIA
-- =============================================================================
-- Un trigger de sentencia no ve las filas (no tiene :OLD/:NEW). Para que la auditoria diga QUE
-- cambio, un trigger compuesto junta el detalle fila por fila en variables de un package y el
-- trigger de sentencia las lee al final y escribe UNA sola fila en Auditoria_Sentencias.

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

-- =============================================================================
-- 7b. PUENTE APP -> TALLER (flujo real)
-- =============================================================================
-- La app (Spring/Hibernate) trabaja con candidatos_app, solicitud_evaluacion y evaluacion.
-- Estos triggers copian cada postulacion a las tablas del taller, con el MISMO ID:
--   candidatos_app.id       -> Candidatos.Id
--   solicitud_evaluacion.id -> Entrevista.ID   (el backend usa este ID para Detalle_Competencias)
-- Estados de la app -> Estado del taller:
--   NUEVA_POSTULACION -> 1 Solicitado | PENDIENTE, EN_PROCESO -> 2 En Evaluacion | FINALIZADA -> 3 Completado
-- Como el cambio de estado de la app hace UPDATE sobre Entrevista, TRG_VALIDAR_EVALUACION
-- tambien protege a la app: no se puede finalizar (dictamen) sin las 3 competencias de la IA,
-- y el ORA-20001 le llega al usuario como 409.

-- Estado de la app (texto del enum) -> ID de la tabla Estado
CREATE OR REPLACE FUNCTION FN_ESTADO_TALLER(p_estado_app IN VARCHAR2) RETURN NUMBER IS
BEGIN
    RETURN CASE p_estado_app
               WHEN 'NUEVA_POSTULACION' THEN 1
               WHEN 'PENDIENTE'         THEN 2
               WHEN 'EN_PROCESO'        THEN 2
               WHEN 'FINALIZADA'        THEN 3
               ELSE 1
           END;
END FN_ESTADO_TALLER;
/

-- Busca el cargo por nombre; si no existe lo crea (y su familia si tampoco existe)
CREATE OR REPLACE FUNCTION FN_OBTENER_CARGO(p_cargo IN VARCHAR2, p_familia IN VARCHAR2) RETURN NUMBER IS
    v_nombre    Cargos.Nombre_Cargo%TYPE := SUBSTR(TRIM(p_cargo), 1, 50);
    v_nom_fam   Familia_Cargo.Nombre_familia%TYPE := SUBSTR(TRIM(NVL(p_familia, 'Sin familia')), 1, 50);
    v_cargo_id  NUMBER;
    v_familia_id NUMBER;
BEGIN
    -- MIN() devuelve NULL si no hay filas (no lanza NO_DATA_FOUND)
    SELECT MIN(ID) INTO v_cargo_id FROM Cargos WHERE UPPER(Nombre_Cargo) = UPPER(v_nombre);
    IF v_cargo_id IS NOT NULL THEN
        RETURN v_cargo_id;
    END IF;

    SELECT MIN(ID) INTO v_familia_id FROM Familia_Cargo WHERE UPPER(Nombre_familia) = UPPER(v_nom_fam);
    IF v_familia_id IS NULL THEN
        SELECT NVL(MAX(ID), 0) + 1 INTO v_familia_id FROM Familia_Cargo;
        INSERT INTO Familia_Cargo (ID, Nombre_familia) VALUES (v_familia_id, v_nom_fam);
    END IF;

    SELECT NVL(MAX(ID), 0) + 1 INTO v_cargo_id FROM Cargos;
    INSERT INTO Cargos (ID, Nombre_Cargo, Familia_Cargo_ID) VALUES (v_cargo_id, v_nombre, v_familia_id);
    RETURN v_cargo_id;
END FN_OBTENER_CARGO;
/

-- Candidato de la app -> Candidatos (insert o update con MERGE)
CREATE OR REPLACE TRIGGER TRG_PUENTE_CANDIDATO
AFTER INSERT OR UPDATE OR DELETE ON candidatos_app
FOR EACH ROW
BEGIN
    IF DELETING THEN
        -- La app borra el candidato cuando ya no le quedan postulaciones
        DELETE FROM Candidatos WHERE Id = :OLD.id;
    ELSE
        MERGE INTO Candidatos c
        USING (SELECT :NEW.id AS id FROM DUAL) s
        ON (c.Id = s.id)
        WHEN MATCHED THEN UPDATE SET
            c.Nombre   = :NEW.nombre,
            c.Link_CV  = SUBSTR(NVL(:NEW.url_cv, 'sin CV'), 1, 200),
            c.Rut      = SUBSTR(:NEW.rut, 1, 13),
            c.Correo   = :NEW.correo,
            c.Telefono = SUBSTR(NVL(:NEW.telefono, '-'), 1, 13)
        WHEN NOT MATCHED THEN INSERT (Id, Nombre, Link_CV, Link_formulario, Rut, Correo, Telefono, Direccion)
            VALUES (:NEW.id, :NEW.nombre, SUBSTR(NVL(:NEW.url_cv, 'sin CV'), 1, 200), 'Portal de postulacion AquaChile',
                    SUBSTR(:NEW.rut, 1, 13), :NEW.correo, SUBSTR(NVL(:NEW.telefono, '-'), 1, 13), 'No informada');
    END IF;
END;
/

-- Postulacion de la app -> Entrevista (al crearla, al cambiar de estado y al borrarla)
CREATE OR REPLACE TRIGGER TRG_PUENTE_SOLICITUD
AFTER INSERT OR UPDATE OF estado OR DELETE ON solicitud_evaluacion
FOR EACH ROW
DECLARE
    v_cargo_id NUMBER;
BEGIN
    IF INSERTING THEN
        -- Se calcula antes del INSERT: FN_OBTENER_CARGO hace DML y no puede ir dentro de otra sentencia SQL
        v_cargo_id := FN_OBTENER_CARGO(:NEW.cargo, :NEW.familia_cargo);
        INSERT INTO Entrevista (ID, Fecha, Candidatos_Id, Estado_ID, Cargos_ID, Decision_ID, Psicologo_Id, Sede_ID)
        VALUES (:NEW.id, NVL(:NEW.fecha_solicitud, SYSTIMESTAMP), :NEW.candidato_id,
                FN_ESTADO_TALLER(:NEW.estado), v_cargo_id, NULL, NULL, 1);
    ELSIF UPDATING THEN
        -- Hibernate reescribe todas las columnas en cada save: solo se toca Entrevista si cambia el estado del taller
        IF FN_ESTADO_TALLER(:OLD.estado) != FN_ESTADO_TALLER(:NEW.estado) THEN
            UPDATE Entrevista SET Estado_ID = FN_ESTADO_TALLER(:NEW.estado) WHERE ID = :NEW.id;
        END IF;
    ELSE
        DELETE FROM Detalle_Competencias   WHERE Entrevista_ID = :OLD.id;
        DELETE FROM Candidatos_Potenciales WHERE Entrevista_ID = :OLD.id;
        DELETE FROM Entrevista             WHERE ID = :OLD.id;
    END IF;
END;
/

-- Dictamen del psicologo -> Decision (dispara TRG_AUDITAR_DECISION)
CREATE OR REPLACE TRIGGER TRG_PUENTE_DICTAMEN
AFTER INSERT OR UPDATE OF resultado_general ON evaluacion
FOR EACH ROW
BEGIN
    UPDATE Entrevista
    SET Decision_ID = CASE WHEN UPPER(:NEW.resultado_general) LIKE 'NO APTO%' THEN 2 ELSE 1 END
    WHERE ID = :NEW.solicitud_id;
END;
/

-- Copia lo que ya exista en la app (postulaciones hechas antes de crear el puente).
-- Va con INSERT directo, asi que no genera filas en Auditoria_RRHH.
INSERT INTO Candidatos (Id, Nombre, Link_CV, Link_formulario, Rut, Correo, Telefono, Direccion)
SELECT a.id, a.nombre, SUBSTR(NVL(a.url_cv, 'sin CV'), 1, 200), 'Portal de postulacion AquaChile',
       SUBSTR(a.rut, 1, 13), a.correo, SUBSTR(NVL(a.telefono, '-'), 1, 13), 'No informada'
FROM candidatos_app a
WHERE NOT EXISTS (SELECT 1 FROM Candidatos c WHERE c.Id = a.id);

DECLARE
    v_cargo_id NUMBER;
BEGIN
    FOR s IN (SELECT so.id, so.fecha_solicitud, so.candidato_id, so.estado, so.cargo, so.familia_cargo,
                     ev.resultado_general
              FROM solicitud_evaluacion so
              LEFT JOIN evaluacion ev ON ev.solicitud_id = so.id
              WHERE NOT EXISTS (SELECT 1 FROM Entrevista e WHERE e.ID = so.id)
              ORDER BY so.id) LOOP
        v_cargo_id := FN_OBTENER_CARGO(s.cargo, s.familia_cargo);
        INSERT INTO Entrevista (ID, Fecha, Candidatos_Id, Estado_ID, Cargos_ID, Decision_ID, Psicologo_Id, Sede_ID)
        VALUES (s.id, NVL(s.fecha_solicitud, SYSTIMESTAMP), s.candidato_id, FN_ESTADO_TALLER(s.estado), v_cargo_id,
                CASE WHEN s.resultado_general IS NULL THEN NULL
                     WHEN UPPER(s.resultado_general) LIKE 'NO APTO%' THEN 2 ELSE 1 END,
                NULL, 1);
    END LOOP;
END;
/

-- Las tablas de auditoria parten vacias (el INSERT de arriba disparo el trigger de sentencia)
DELETE FROM Auditoria_Sentencias;
COMMIT;

-- =============================================================================
-- 8. VERIFICACION (solo lectura: no modifica datos)
-- =============================================================================
-- 8.1 Objetos compilados. Esperado: 2 PACKAGE, 1 PACKAGE BODY, 2 FUNCTION y 7 TRIGGER, todos VALID
SELECT object_type, object_name, status
FROM user_objects
WHERE object_type IN ('PACKAGE','PACKAGE BODY','TRIGGER','FUNCTION')
ORDER BY object_type, object_name;

-- 8.2 Errores de compilacion. Esperado: ninguna fila
SELECT name, type, line, text FROM user_errors ORDER BY name, sequence;

-- 8.3 Entrevistas por estado (deben coincidir con el tablero de la app)
SELECT est.Tipo_Estado, COUNT(e.ID) AS total
FROM Estado est LEFT JOIN Entrevista e ON e.Estado_ID = est.ID
GROUP BY est.Tipo_Estado, est.ID
ORDER BY est.ID;

-- 8.4 Total de entrevistas. Esperado: igual a SELECT COUNT(*) FROM solicitud_evaluacion
SELECT PKG_RRHH_SALMONERA.FN_TOTAL_ENTREVISTAS AS total_entrevistas,
       (SELECT COUNT(*) FROM solicitud_evaluacion) AS postulaciones_app
FROM DUAL;

-- 8.5 Promedio IA por entrevista (-1 = la IA todavia no la evalua)
SELECT e.ID AS entrevista, c.Nombre, car.Nombre_Cargo,
       PKG_RRHH_SALMONERA.FN_CALCULAR_PROMEDIO_IA(e.ID) AS promedio
FROM Entrevista e
JOIN Candidatos c ON e.Candidatos_Id = c.Id
JOIN Cargos car ON e.Cargos_ID = car.ID
ORDER BY e.ID;

-- 8.6 Las tablas de auditoria deben estar vacias. Esperado: 0 y 0
SELECT (SELECT COUNT(*) FROM Auditoria_RRHH) AS auditoria_rrhh,
       (SELECT COUNT(*) FROM Auditoria_Sentencias) AS auditoria_sentencias
FROM DUAL;

-- =============================================================================
-- PRUEBAS DE DEMOSTRACION (opcionales; CAMBIAN datos, ejecutar una por una)
-- Lo normal es hacerlas desde la app; esto es para probar directo en SQL.
-- =============================================================================
-- Reporte por estados:
--   BEGIN PKG_RRHH_SALMONERA.PRC_GENERAR_REPORTE_ESTADOS; END;
--   /
-- Talentos (sin parametros usa 8.5; con parametro, el umbral indicado). Solo mira entrevistas
-- "En Evaluacion" (postulaciones PENDIENTE o EN_PROCESO en la app):
--   BEGIN PKG_RRHH_SALMONERA.PRC_ACTUALIZAR_POTENTIAL_MAN; END;
--   /
--   BEGIN PKG_RRHH_SALMONERA.PRC_ACTUALIZAR_POTENTIAL_MAN(7); END;
--   /
-- Resumen con parametro OUT (reemplazar 1 por un ID de entrevista):
--   DECLARE v VARCHAR2(400); BEGIN PKG_RRHH_SALMONERA.PRC_RESUMEN_CANDIDATO(1, v); DBMS_OUTPUT.PUT_LINE(v); END;
--   /
-- Trigger de fila que bloquea (esperado: ORA-20001 en una entrevista que la IA aun no evalua).
-- En la app es lo mismo que registrar el dictamen de una postulacion sin evaluacion IA:
--   UPDATE Entrevista SET Estado_ID = 3 WHERE ID = <id sin competencias>;
-- Trigger de fila que audita (esperado: 1 fila nueva en Auditoria_RRHH). En la app: registrar un dictamen.
--   UPDATE Entrevista SET Decision_ID = 2 WHERE ID = <id>;
--   COMMIT;
-- Trigger de sentencia (esperado: UNA fila en Auditoria_Sentencias aunque se afecten varias entrevistas):
--   UPDATE Entrevista SET Link_Informe = Link_Informe;
--   COMMIT;
-- Elemento privado (esperado: error PLS-00302):
--   BEGIN IF PKG_RRHH_SALMONERA.FN_ES_TALENTO(9, 8.5) THEN NULL; END IF; END;
--   /
