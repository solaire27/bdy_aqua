# Portal de Selección y Evaluaciones Psicolaborales — AquaChile (Oracle PL/SQL + MongoDB)

Plataforma web Full Stack para el proceso de reclutamiento y evaluación psicolaboral de **AquaChile**, migrada a **Oracle Autonomous Database** y **MongoDB** para el Taller de Base de Datos. Mantiene el **portal público** (vacantes, postulación con CV en PDF y seguimiento) y el **panel interno** (Kanban, agenda, análisis de CV con IA, métricas por rol), y suma una sección **Reportes RRHH** que muestra en vivo lo que producen el package, las funciones, los procedimientos y los triggers PL/SQL, además del CRUD de prompts de IA en MongoDB.

Todo el PL/SQL trabaja sobre el **flujo real de la app**: cada postulación del portal llega a las tablas del taller mediante triggers puente, la IA evalúa 3 competencias en escala de 1 a 10 y el psicólogo cierra el proceso con su dictamen.

- **Ejecución:** local con Docker Compose (app + MongoDB en `http://localhost:8080`). El despliegue en Railway de la entrega anterior está apagado.
- **Documentación API (Swagger UI):** http://localhost:8080/swagger-ui/index.html

---

## Funcionalidades Principales

### Portal Público (Candidatos)
- **Inicio e Institucional (`/` y `/sobre-nosotros`):** Presentación corporativa, presencia productiva en el sur de Chile y mapa de sedes.
- **Catálogo de Ofertas (`/cargos`):** Buscador por palabra clave, filtros por familia de cargo y modal de detalle con preselección al formulario.
- **Postulación en Línea (`/postular`):** Validación de RUT, correo, teléfono y CV en PDF, carga privada en Supabase Storage (bucket `cv_candidatos`) y correo de confirmación.
- **Seguimiento (`/estado`):** Consulta del avance de la postulación por etapas.

### Panel Interno (`/dashboard/*`)
Acceso stateless con JWT y perfiles `ADMIN`, `PSICOLOGO` y `ANALISTA` (más `JEFATURA`, de solo consulta):
- **Resumen y Métricas (`/dashboard`):** KPIs, embudo de etapas, actividad reciente y rendimiento por psicólogo.
- **Nueva Postulación (`/dashboard/nueva-postulacion`)** y **Bandeja sin Asignar (`/dashboard/bandeja`)**.
- **Tablero Kanban (`/dashboard/kanban`):** Drag & Drop entre *Nueva postulación*, *Pendiente*, *En proceso* y *Finalizada*. Al pasar a Pendiente o En proceso la IA analiza el CV y guarda las competencias en Oracle.
- **Finalizadas (`/dashboard/finalizadas`):** Procesos cerrados con dictamen (*Apto*, *Apto con Observaciones*, *No Apto*), puntaje IA y ficha PDF.
- **Agenda de Entrevistas (`/dashboard/calendario`):** Calendario mensual con invitaciones `.ics` y Google Calendar.
- **Directorio de Candidatos (`/dashboard/candidatos`)**, **Ofertas (`/dashboard/ofertas`)** y **Equipo (`/dashboard/equipo`)**.

### Reportes RRHH (`/dashboard/reportes`, perfiles `ADMIN` y `PSICOLOGO`)
Cada pestaña llama a un endpoint de `/api/reportes` que ejecuta PL/SQL y muestra el resultado (las salidas de `DBMS_OUTPUT` se ven como consola):

| Pestaña | Qué ejecuta en Oracle |
| :--- | :--- |
| **Reporte por estados** | `PKG_RRHH_SALMONERA.PRC_GENERAR_REPORTE_ESTADOS` (cursores explícitos con parámetros y loops anidados). |
| **Promedios IA** | `FN_CALCULAR_PROMEDIO_IA` por entrevista (devuelve -1 si faltan las 3 competencias) y `PRC_RESUMEN_CANDIDATO` (parámetro `OUT` y `RECORD`). |
| **Talentos** | `PRC_ACTUALIZAR_POTENTIAL_MAN`, sobrecargado (sin parámetro o con umbral; por defecto **8.5**), que llena `Candidatos_Potenciales`. |
| **Auditoría** | `Auditoria_RRHH` (cambios de decisión, trigger de fila) y `Auditoria_Sentencias` (trigger de sentencia, con filas afectadas y detalle de cada cambio). |
| **Demo de triggers** | Mueve una entrevista entre estados o la finaliza con dictamen Apto / Apto con Obs. / No Apto. Si la IA no dejó las 3 competencias, `TRG_VALIDAR_EVALUACION` lanza **ORA-20001** y la app responde **409** con el mensaje. |
| **Prompts (MongoDB)** | CRUD de la colección `promptsCV`: un documento por cargo con requisitos, palabras clave, prompt base y golden set. |

---

## Flujo Postulación → IA → PL/SQL

```text
Portal público ──► candidatos_app + solicitud_evaluacion (NUEVA_POSTULACION)
                     │  triggers puente (TRG_PUENTE_CANDIDATO / TRG_PUENTE_SOLICITUD)
                     ▼
                  Candidatos + Entrevista (mismo ID, estado 1 Solicitado)
Kanban → Pendiente / En proceso ──► la IA (OpenRouter) lee el CV desde Supabase
                     │  el backend guarda 3 competencias X/10
                     ▼
                  Detalle_Competencias ──► FN_CALCULAR_PROMEDIO_IA, talentos (umbral 8.5)
Dictamen del psicólogo ──► Entrevista.Decision_ID (TRG_PUENTE_DICTAMEN → TRG_AUDITAR_DECISION)
                         └► Estado 3 Completado: TRG_VALIDAR_EVALUACION lo bloquea (409)
                                                 si faltan las 3 competencias
```

- **Estados:** `NUEVA_POSTULACION` → 1 Solicitado · `PENDIENTE` y `EN_PROCESO` → 2 En Evaluación · `FINALIZADA` → 3 Completado.
- **Decisión:** *No Apto* → 2 No Seleccionado · *Apto* o *Apto con Observaciones* → 1 Seleccionado.
- Los IDs de `Candidatos` y `Entrevista` son los mismos de la app, así que la información se cruza sin tablas extra.

### Elementos PL/SQL del taller
- **Package `PKG_RRHH_SALMONERA`** con elementos públicos (variable `g_total_procesados`, funciones y procedimientos) y privados (constante `c_competencias_requeridas`, `FN_ES_TALENTO`).
- **Funciones** con y sin parámetros (`FN_CALCULAR_PROMEDIO_IA`, `FN_TOTAL_ENTREVISTAS`, `FN_ESTADO_TALLER`, `FN_OBTENER_CARGO`).
- **Procedimientos** con y sin parámetros, sobrecarga, `SAVEPOINT` y parámetro `OUT`.
- **RECORD**, **VARRAY**, cursores explícitos con parámetros y **excepciones** predefinidas y definidas por el usuario (`RAISE_APPLICATION_ERROR` -20001).
- **Triggers de fila** (`TRG_VALIDAR_EVALUACION`, `TRG_AUDITAR_DECISION`, puentes), **de sentencia** (`TRG_AUDITAR_SENTENCIA_ENTREVISTA`) y **compuesto** (`TRG_DETALLE_SENTENCIA_ENTREVISTA`, con `PKG_AUDITORIA_SENTENCIAS`).

### Modelo NoSQL (MongoDB)
Base `aquachile_ia`, colección `promptsCV`. Se siembra desde `prompts_cv.json` si está vacía, y `AiService` recarga los prompts tras cada escritura del CRUD. Estructura de cada documento: `cargo`, `familia_cargo`, `modelo_ia_objetivo`, `requisitos{anios_experiencia_minimos, habilidades[]}`, `palabras_clave[]`, `puntos_negativos[]`, `prompt_base`, `respuesta_guia_esperada`, `golden_set[]`.

---

## Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM 7, Axios, React Icons, CSS puro, HTML5 Drag & Drop |
| **Backend** | Java 21, Spring Boot 3.3.5, Spring Security, JWT (JJWT), Spring Data JPA, JdbcTemplate (PL/SQL), Spring Data MongoDB, Spring Retry, Apache PDFBox, SpringDoc OpenAPI |
| **Base de Datos** | Oracle Autonomous Database Always Free (driver `ojdbc11`, TLS sin wallet) · MongoDB 7 en Docker |
| **Storage** | Supabase Storage (bucket privado `cv_candidatos`), solo para los CV |
| **Servicios Externos** | OpenRouter API (análisis de CV y 3 competencias de 1 a 10) y Resend API (correos transaccionales + `.ics`) |
| **Testing** | JUnit 5, Mockito, H2 (Backend) · Vitest, React Testing Library (Frontend) |
| **Despliegue** | Docker multi-etapa (Node 20 → Maven → JRE 21) y Docker Compose |

---

## Estructura del Repositorio

```text
bdy_aqua/
├── Backend/                          # API REST Spring Boot (Java 21 + Maven)
│   ├── .env.example                  # Plantilla de variables de entorno
│   └── src/                          # Código, prompts_cv.json (semilla de Mongo) y tests
├── Frontend/                         # SPA React 19 + Vite (incluye Reportes RRHH y Gestión de Prompts)
├── BD/
│   ├── BDY1103_script_completo_v3.sql        # Tablas del taller, package, triggers y puente app → taller
│   └── BDY1103_patch_auditoria_detalle.sql   # Solo para bases que ya tenían el v3 anterior
├── demo/postulaciones/               # 10 CV ficticios en PDF + postular.py
├── docker-compose.yml                # App + MongoDB
├── docker-compose.oracle-local.yml   # Alternativa: Oracle Free 23 local en Docker
├── Dockerfile                        # Build multi-etapa unificado
└── supabase/migrations/              # Histórico de la versión PostgreSQL (ya no se usa)
```

---

## Ejecución en Entorno Local

### 1. Configurar variables de entorno
Copia `Backend/.env.example` a `Backend/.env` y completa:

```env
# Oracle Autonomous (TLS sin wallet). Entre comillas porque lleva paréntesis.
DB_URL="jdbc:oracle:thin:@(description=...(service_name=xxxx_aquachile_low.adb.oraclecloud.com)...)"
DB_USERNAME=usuario_de_la_app
DB_PASSWORD="tu_clave"

# En Docker Compose se reemplaza por mongodb://mongo:27017/aquachile_ia
MONGODB_URI=mongodb://localhost:27017/aquachile_ia

# Obligatorias
JWT_SECRET=clave_de_al_menos_32_caracteres
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_KEY=sb_secret_...            # o la service_role legacy

# IA y correos
OPENROUTER_API_KEY=sk-or-v1-...
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=AquaChile Selección <onboarding@resend.dev>
RESEND_REDIRECCION_TODOS=correo_para_la_demo   # opcional: desvía todos los correos a una dirección
```

### 2. Levantar la app

```bash
docker compose up --build -d
```

La app (frontend compilado + backend) queda en http://localhost:8080 y MongoDB en el puerto 27017. Tras cambiar código o el `.env`, se vuelve a ejecutar el mismo comando.

> Sin Oracle en la nube se puede usar Oracle Free 23 local:
> `docker compose -f docker-compose.yml -f docker-compose.oracle-local.yml up --build -d`

### 3. Crear los objetos del taller en Oracle
1. Arranca la app al menos una vez (JPA crea las tablas de la app).
2. Ejecuta **completo** `BD/BDY1103_script_completo_v3.sql` con el **mismo usuario de la app** (Run Script / F5 en SQL Developer o Database Actions).
3. Revisa la sección 8 del script: todos los objetos en `VALID` y ninguna fila en `user_errors`.

> Volver a correr el v3 borra las tablas del taller (también las competencias ya evaluadas; se recuperan con **Reintentar IA**). Si la base ya tenía una versión anterior del v3, basta con `BD/BDY1103_patch_auditoria_detalle.sql`.

### 4. Cargar postulaciones de prueba

```bash
python demo/postulaciones/postular.py            # o: python demo/postulaciones/postular.py http://localhost:8080
```

Postula 10 CV ficticios por el portal público. Aparecen en el Kanban como *Nueva postulación* y en Reportes RRHH como *Solicitado*.

### Modo desarrollo (opcional)

```bash
# Backend (http://localhost:8080), con MongoDB corriendo
cd Backend && ./mvnw spring-boot:run

# Frontend (http://localhost:5173, proxy /api -> :8080)
cd Frontend && npm install && npm run dev
```

---

## Guion de Demo
1. Postular los 10 CV con `postular.py`. En **Reportes RRHH → Reporte por estados**, todos salen como Solicitado.
2. Mover 3 o 4 postulaciones a *Pendiente* o *En proceso*: la IA lee el CV y deja 3 competencias de 1 a 10.
3. **Promedios IA:** las evaluadas muestran su nota; las demás, -1.
4. **Talentos** con umbral 8.5: aparecen solo las evaluadas fuertes.
5. **Demo de triggers:** finalizar una postulación sin evaluación IA → 409 con ORA-20001. Finalizar una evaluada → queda Completado y la tarjeta pasa a Finalizadas.
6. **Auditoría:** la fila de `TRG_AUDITAR_DECISION` y las de sentencia con su detalle.
7. **Prompts (MongoDB):** crear, editar y borrar el prompt de un cargo.

---

## Pruebas

```bash
# Backend (JUnit 5 + Mockito, base H2 en memoria)
cd Backend
./mvnw test

# Frontend (Vitest + React Testing Library)
cd Frontend
npm run test
```

- **Backend:** 197 tests en verde.
- **Frontend:** 24 archivos de prueba, 131 tests en verde.

Los tests no se conectan a Oracle ni a MongoDB reales; el PL/SQL se valida ejecutando el script v3 y la sección Reportes RRHH.

---

## Equipo de Desarrollo

Proyecto académico para la asignatura **BDY1103 Taller de Base de Datos — Duoc UC, Sede Puerto Montt** (sobre la base del portal desarrollado en DSY1104 Full Stack II):

- **Darithza Cárdenas** — Base de Datos (Oracle) y Docker
- **Amador Suárez** — Desarrollo Frontend
- **Matías Wenger** — Desarrollo Backend e Integraciones (Oracle, MongoDB e IA)
