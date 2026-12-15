-- =============================================================================
-- BDY1103 - SCRIPT UNICO Y COMPLETO (AquaChile, Oracle)
-- Ejecutar completo, de una sola vez, en una base de datos NUEVA y con un usuario
-- propio (no ADMIN). En SQL Developer: abrir el archivo y usar "Run Script" (F5).
-- En Database Actions de Oracle Cloud: SQL > pegar > "Run Script".
-- Es repetible: borra y recrea todo lo anterior al comienzo.
-- Orden: limpieza > tablas > datos base > tablas nuevas > poblamiento (50 candidatos)
--        > package > triggers > verificacion de solo lectura.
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

-- Tabla Candidatos
INSERT INTO Candidatos (Id, Nombre, Link_CV, Link_formulario, Rut, Correo, Telefono, Direccion)
VALUES (1, 'Carlos Alvarado', 'onedrive.com/cv_alvarado.pdf', 'forms.office.com/r/resp1', '17123456-9', 'calvarado@mail.com', '987654321', 'Calle Sur 123');

INSERT INTO Candidatos (Id, Nombre, Link_CV, Link_formulario, Rut, Correo, Telefono, Direccion)
VALUES (2, 'Daniela Cárdenas', 'onedrive.com/cv_cardenas.pdf', 'forms.office.com/r/resp2', '18234567-0', 'dcardenas@mail.com', '912345678', 'Av. Central 456');

INSERT INTO Candidatos (Id, Nombre, Link_CV, Link_formulario, Rut, Correo, Telefono, Direccion)
VALUES (3, 'Matías Oyarzo', 'onedrive.com/cv_oyarzo.pdf', 'forms.office.com/r/resp3', '19345678-1', 'moyarzo@mail.com', '998877665', 'Pasaje Norte 789');

-- Tabla Entrevistas
INSERT INTO Entrevista (ID, Fecha, Candidatos_Id, Estado_ID, Cargos_ID, Decision_ID, Psicologo_Id, Link_Informe, Link_Pauta, Link_Entrevista, Sede_ID)
VALUES (1, TO_TIMESTAMP('2026-09-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1, 3, 1, 1, 1, 'sharepoint.com/informe_alvarado.xlsx', 'sharepoint.com/pauta_alvarado.docx', 'stream.com/rec_alvarado.mp4', 1);

INSERT INTO Entrevista (ID, Fecha, Candidatos_Id, Estado_ID, Cargos_ID, Decision_ID, Psicologo_Id, Link_Informe, Link_Pauta, Link_Entrevista, Sede_ID)
VALUES (2, TO_TIMESTAMP('2026-09-06 15:30:00', 'YYYY-MM-DD HH24:MI:SS'), 2, 2, 3, NULL, 2, NULL, 'sharepoint.com/pauta_cardenas.docx', 'stream.com/rec_cardenas.mp4', 2);

INSERT INTO Entrevista (ID, Fecha, Candidatos_Id, Estado_ID, Cargos_ID, Decision_ID, Psicologo_Id, Link_Informe, Link_Pauta, Link_Entrevista, Sede_ID)
VALUES (3, TO_TIMESTAMP('2026-09-03 11:15:00', 'YYYY-MM-DD HH24:MI:SS'), 3, 3, 2, 2, 1, 'sharepoint.com/informe_oyarzo.xlsx', 'sharepoint.com/pauta_oyarzo.docx', 'stream.com/rec_oyarzo.mp4', 3);

-- =============================================================================
-- TABLA DETALLE COMPETENCIAS (Limpiada y ajustada para el promedio PL/SQL)
-- =============================================================================

-- ENTREVISTA 1: Carlos Alvarado (Cargo: Jefe de Centro) - 3 atributos
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (1, 1, 'Liderazgo de Equipos', 85, 'Fuerte capacidad para dirigir equipos en turnos de 14x14.');
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (2, 1, 'Gestión de Crisis', 80, 'Manejo adecuado en mortalidades masivas.');
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (3, 1, 'Orientación a Resultados', 90, 'Alto enfoque en optimización del factor de conversión.');

-- ENTREVISTA 2: Daniela Cárdenas (Cargo: Operario Fileteo) - 3 atributos
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (4, 2, 'Trabajo bajo presión', 70, 'Mantiene el ritmo, pero reporta fatiga.');
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (5, 2, 'Motricidad Fina', 95, 'Excelente remoción de espinas sin dañar filete.');
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (6, 2, 'Higiene y Bioseguridad', 98, 'Apego estricto a protocolos de inocuidad.');

-- ENTREVISTA 3: Matías Oyarzo (Cargo: Asistente de Centro) - 2 atributos (Para gatillar la excepción)
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (7, 3, 'Liderazgo de Equipos', 60, 'Muestra alta dependencia jerárquica.');
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (8, 3, 'Gestión de Crisis', 65, 'Dificultad en decisiones rápidas ante bloom de algas.');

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
                                      Fecha_Hora   TIMESTAMP
);

-- =============================================================================
-- 4. POBLAMIENTO MASIVO (50 candidatos, IDs 4 al 53)
-- =============================================================================
DECLARE
v_id_detalle NUMBER := 9;
    v_nombre VARCHAR2(100);
    v_rut VARCHAR2(13);
    v_cargo NUMBER;
    v_estado NUMBER;
    v_decision NUMBER;
    v_nota1 NUMBER;
    v_nota2 NUMBER;
    v_nota3 NUMBER;
    
    TYPE t_nombres IS VARRAY(10) OF VARCHAR2(50);
    TYPE t_apellidos IS VARRAY(10) OF VARCHAR2(50);
    
    nombres t_nombres := t_nombres('Javiera', 'Andrés', 'Camila', 'Sebastián', 'Valentina', 'Felipe', 'Constanza', 'Nicolás', 'Antonia', 'Diego');
    apellidos t_apellidos := t_apellidos('Pérez', 'Rojas', 'Soto', 'Gómez', 'Silva', 'Díaz', 'Muñoz', 'Morales', 'Tapia', 'Herrera');
BEGIN
    DBMS_OUTPUT.PUT_LINE('Iniciando poblamiento de 50 candidatos (IDs 4 al 53)...');

FOR i IN 4..53 LOOP
        -- 1. Generación de identidad
        v_nombre := nombres(MOD(i, 10) + 1) || ' ' || apellidos(MOD(i * 3, 10) + 1);
        v_rut := TO_CHAR(15000000 + (i*1234)) || '-' || TO_CHAR(MOD(i, 9));
        
        -- Inserción del Candidato
INSERT INTO Candidatos (Id, Nombre, Link_CV, Link_formulario, Rut, Correo, Telefono, Direccion)
VALUES (i, v_nombre, 'cloud.com/cv_'||i||'.pdf', 'forms.com/r/resp'||i, v_rut, 'cand_'||i||'@salmonera.cl', '987654'||TO_CHAR(i,'FM000'), 'Av. Sede Central '||i);

-- 2. Variables dinámicas para la entrevista
v_cargo := MOD(i, 4) + 1;
        v_estado := MOD(i, 3) + 1; 
        
        IF v_estado = 3 THEN
            v_decision := MOD(i, 2) + 1;
ELSE
            v_decision := NULL;
END IF;

        -- Inserción de la Entrevista (CORREGIDA LA FECHA CON PARÉNTESIS)
INSERT INTO Entrevista (ID, Fecha, Candidatos_Id, Estado_ID, Cargos_ID, Decision_ID, Psicologo_Id, Link_Informe, Link_Pauta, Link_Entrevista, Sede_ID)
VALUES (i, TO_TIMESTAMP('2026-10-0' || (MOD(i,9) + 1) || ' 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), i, v_estado, v_cargo, v_decision, MOD(i, 2) + 1, NULL, NULL, NULL, MOD(i, 3) + 1);

-- 3. Generación de puntajes matemáticos
v_nota1 := 60 + MOD(i*7, 40);
        v_nota2 := 65 + MOD(i*11, 35);
        v_nota3 := 70 + MOD(i*13, 30);
        
        IF v_estado = 2 THEN 
            v_nota1 := 95; v_nota2 := 90; v_nota3 := 98;
END IF;

        -- Inserción de los Detalles de Competencia
INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (v_id_detalle, i, 'Habilidad Técnica', v_nota1, 'Procesamiento IA correcto.');
v_id_detalle := v_id_detalle + 1;

INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot)
VALUES (v_id_detalle, i, 'Trabajo en Equipo', v_nota2, 'Análisis de lenguaje corporal positivo.');
v_id_detalle := v_id_detalle + 1;

        IF i != 15 THEN
            INSERT INTO Detalle_Competencias (ID, Entrevista_ID, Nombre_Competencia, Puntaje_IA, Comentario_Copilot) 
            VALUES (v_id_detalle, i, 'Adaptabilidad', v_nota3, 'Respuestas estructuradas bajo estrés.');
            v_id_detalle := v_id_detalle + 1;
END IF;

END LOOP;

COMMIT;
DBMS_OUTPUT.PUT_LINE('=========================================================');
    DBMS_OUTPUT.PUT_LINE('50 Candidatos, Entrevistas y Competencias insertados.');
    DBMS_OUTPUT.PUT_LINE('=========================================================');
END;
/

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

    -- procedimiento SIN parametros (sobrecarga): usa el umbral estandar de 85 puntos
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
        PRC_ACTUALIZAR_POTENTIAL_MAN(85);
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

INSERT INTO Auditoria_Sentencias (Usuario_BD, Operacion, Fecha_Hora)
VALUES (USER, v_operacion, SYSTIMESTAMP);
END;
/

-- =============================================================================
-- 8. VERIFICACION (solo lectura: no modifica datos)
-- =============================================================================
-- 8.1 Objetos compilados. Esperado: PACKAGE, PACKAGE BODY y 3 TRIGGER, todos VALID
SELECT object_type, object_name, status
FROM user_objects
WHERE object_type IN ('PACKAGE','PACKAGE BODY','TRIGGER')
ORDER BY object_type, object_name;

-- 8.2 Errores de compilacion. Esperado: ninguna fila
SELECT name, type, line, text FROM user_errors ORDER BY name, sequence;

-- 8.3 Entrevistas por estado. Esperado: Solicitado 16, En Evaluacion 18, Completado 19
SELECT est.Tipo_Estado, COUNT(*) AS total
FROM Entrevista e JOIN Estado est ON e.Estado_ID = est.ID
GROUP BY est.Tipo_Estado, est.ID
ORDER BY est.ID;

-- 8.4 Total de entrevistas. Esperado: 53
SELECT PKG_RRHH_SALMONERA.FN_TOTAL_ENTREVISTAS AS total_entrevistas FROM DUAL;

-- 8.5 Promedios de las 3 entrevistas originales. Esperado: 85, 87.67 y -1
SELECT e.ID AS entrevista, c.Nombre,
       PKG_RRHH_SALMONERA.FN_CALCULAR_PROMEDIO_IA(e.ID) AS promedio
FROM Entrevista e JOIN Candidatos c ON e.Candidatos_Id = c.Id
WHERE e.ID <= 3
ORDER BY e.ID;

-- 8.6 Las tablas de auditoria deben estar vacias. Esperado: 0 y 0
SELECT (SELECT COUNT(*) FROM Auditoria_RRHH) AS auditoria_rrhh,
       (SELECT COUNT(*) FROM Auditoria_Sentencias) AS auditoria_sentencias
FROM DUAL;

-- =============================================================================
-- PRUEBAS DE DEMOSTRACION (opcionales; CAMBIAN datos, ejecutar una por una)
-- =============================================================================
-- Reporte por estados:
--   BEGIN PKG_RRHH_SALMONERA.PRC_GENERAR_REPORTE_ESTADOS; END;
--   /
-- Talentos (sin parametros usa 85; con parametro, el umbral indicado). Esperado con 85: 18 insertados
--   BEGIN PKG_RRHH_SALMONERA.PRC_ACTUALIZAR_POTENTIAL_MAN; END;
--   /
--   BEGIN PKG_RRHH_SALMONERA.PRC_ACTUALIZAR_POTENTIAL_MAN(90); END;
--   /
-- Resumen con parametro OUT:
--   DECLARE v VARCHAR2(400); BEGIN PKG_RRHH_SALMONERA.PRC_RESUMEN_CANDIDATO(1, v); DBMS_OUTPUT.PUT_LINE(v); END;
--   /
-- Trigger de fila que bloquea (esperado: ORA-20001, la entrevista 3 solo tiene 2 competencias):
--   UPDATE Entrevista SET Estado_ID = 3 WHERE ID = 3;
-- Trigger de fila que audita (esperado: 1 fila nueva en Auditoria_RRHH):
--   UPDATE Entrevista SET Decision_ID = 2 WHERE ID = 1;
--   COMMIT;
-- Trigger de sentencia (esperado: UNA fila en Auditoria_Sentencias aunque se afecten varias entrevistas):
--   UPDATE Entrevista SET Link_Informe = Link_Informe WHERE Estado_ID = 3;
--   COMMIT;
-- Elemento privado (esperado: error PLS-00302):
--   BEGIN IF PKG_RRHH_SALMONERA.FN_ES_TALENTO(90, 85) THEN NULL; END IF; END;
--   /
