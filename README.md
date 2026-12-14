# Portal de Selección y Evaluaciones Psicolaborales — AquaChile (MVP)

Plataforma web Full Stack desarrollada para centralizar y modernizar el proceso de reclutamiento y evaluación psicolaboral de **AquaChile**. Integra un **portal público** para la exploración de vacantes, postulación con CV en PDF y seguimiento en tiempo real, junto a un **panel interno** con tablero Kanban, agendamiento de entrevistas con calendario (`.ics` + Google Calendar), análisis orientativo de currículums mediante Inteligencia Artificial y métricas de gestión por rol.

- **URL de Producción (Railway):** https://proyectoaquachile-production.up.railway.app/
- **Documentación API (Swagger UI):** https://proyectoaquachile-production.up.railway.app/swagger-ui/index.html

---

## Funcionalidades Principales

### Portal Público (Candidatos)
- **Inicio e Institucional (`/` y `/sobre-nosotros`):** Presentación corporativa, presencia productiva en 5 regiones del sur de Chile, cadena operativa y mapa interactivo de sedes comerciales.
- **Catálogo de Ofertas (`/cargos`):** Buscador por palabra clave, filtros por familia de cargo (*Operativo, Administrativo, Jefatura, Gerencia, TI*) y modal de detalle con preselección directa al formulario.
- **Postulación en Línea (`/postular`):** Validación de RUT, correo, teléfono y adjunto PDF (máx. 5 MB), carga privada en Supabase Storage y correo de confirmación con código `#SOL-X`.
- **Seguimiento (`/estado`):** Consulta de avance por RUT/nombre y correo mediante línea de progreso de 4 etapas.

### Panel Interno (`/dashboard/*`)
Control de acceso Stateless con JWT y 3 perfiles (`ADMIN`, `PSICOLOGO`, `ANALISTA`):
- **Resumen y Métricas (`/dashboard`):** KPIs globales, embudo de etapas, tabla de *Actividad Reciente* y rendimiento individual del equipo de psicólogos.
- **Nueva Postulación (`/dashboard/nueva-postulacion`):** Registro manual de candidatos (*ADMIN* y *ANALISTA*) hacia la bandeja compartida.
- **Bandeja sin Asignar (`/dashboard/bandeja`):** Cola de postulaciones activas para que los evaluadores tomen casos hacia su tablero.
- **Tablero Kanban (`/dashboard/kanban`):** Gestión visual Drag & Drop, filtro por psicólogo (*ADMIN*/*ANALISTA*), modo solo lectura (*ANALISTA*), agendamiento obligatorio al pasar a *En Evaluación Psicológica* y *Zona de Cierre*.
- **Archivo de Finalizadas (`/dashboard/finalizadas`):** Historial inmutable de procesos cerrados con dictamen final, puntaje de IA y exportación de ficha PDF.
- **Agenda de Entrevistas (`/dashboard/calendario`):** Calendario mensual, envío de invitaciones/reprogramaciones con archivo `.ics` y enlace directo a Google Calendar.
- **Directorio de Candidatos (`/dashboard/candidatos`):** Búsqueda histórica con filtros por estado, fecha y área, y edición de antecedentes.
- **Administración (`/dashboard/ofertas` y `/dashboard/equipo`):** Gestión completa de vacantes (descuento automático de cupos al aprobar candidatos) y cuentas de usuario (*ADMIN*).

---

## Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM 7, Axios, React Icons, CSS Puro Modular, HTML5 Drag & Drop |
| **Backend** | Java 21, Spring Boot 3.3.5, Spring Security, JWT (JJWT), Spring Data JPA, Spring Retry, Apache PDFBox, SpringDoc OpenAPI |
| **Base de Datos y Storage** | PostgreSQL en Supabase + Supabase Storage (bucket privado `cv_candidatos`) |
| **Servicios Externos** | OpenRouter API (evaluación asíncrona de CVs con fallback multimodelo) y Resend API (correos transaccionales + `.ics`) |
| **Testing** | JUnit 5, Mockito, JaCoCo (Backend) · Vitest, React Testing Library, V8 Coverage (Frontend) |
| **Despliegue** | Docker multi-etapa (3 fases), GitHub Actions y Railway |

---

## Estructura del Repositorio

```text
ProyectoAquaChile/
├── Backend/                 # API REST Spring Boot (Java 21 + Maven)
│   ├── .env.example         # Plantilla de variables de entorno
│   └── src/                 # Código fuente, prompts_cv.json y 22 clases de test
├── Frontend/                # SPA React 19 + Vite
│   └── src/                 # Componentes, servicios, utilidades y 16 suites de test
├── supabase/migrations/     # Scripts SQL del esquema final y bucket de Storage
├── docs/coverage-backend/   # Reporte HTML de cobertura JaCoCo
├── Dockerfile               # Build multi-etapa unificado (Node 20 → Maven → JRE 21)
└── .github/workflows/       # Pipeline CI/CD (deploy.yml)
```

---

## Ejecución en Entorno Local

### 1. Configurar variables de entorno
Copia `Backend/.env.example` como referencia y define las variables requeridas en tu entorno local o IDE:

```env
DB_PASSWORD=tu_password_de_supabase
SUPABASE_URL=[https://tu-proyecto.supabase.co](https://tu-proyecto.supabase.co)
SUPABASE_KEY=tu_service_role_key_de_supabase
OPENROUTER_API_KEY=sk-or-v1-tu_api_key
RESEND_API_KEY=re_tu_api_key
RESEND_FROM_EMAIL=AquaChile Selección <onboarding@resend.dev>
FRONTEND_URL=http://localhost:5173
PORT=8080
```

### 2. Levantar Backend y Frontend (modo desarrollo)

```bash
# Terminal 1 — Backend (http://localhost:8080)
cd Backend
./mvnw spring-boot:run

# Terminal 2 — Frontend (http://localhost:5173 con proxy /api -> :8080)
cd Frontend
npm install
npm run dev
```

### 3. Ejecución con Docker (contenedor unificado)

```bash
docker build -t aquachile-portal .
docker run -p 8080:8080 --env-file Backend/.env aquachile-portal
```

---

## Pruebas y Cobertura

### Backend (JUnit 5 + Mockito + JaCoCo)

```bash
cd Backend
./mvnw test
```

- **22 clases de pruebas unitarias**
- **Cobertura global:** **89,6%** de instrucciones (3.836/4.282) y **92,7%** de líneas (891/961) — reporte disponible en `docs/coverage-backend/index.html`.

### Frontend (Vitest + React Testing Library + V8)

```bash
cd Frontend
npm run test
npm run coverage
```

- **16 archivos de pruebas**
- **Cobertura global:** **87,01%** de líneas, **85,64%** de sentencias, **78,40%** de funciones y **77,85%** de ramas.

---

## Equipo de Desarrollo

Proyecto académico desarrollado para la asignatura **DSY1104 Full Stack II — Duoc UC, Sede Puerto Montt**:

- **Darithza Cárdenas** — Base de Datos, Testing y DevOps
- **Amador Suárez** — Desarrollo Frontend
- **Matías Wenger** — Desarrollo Backend e Integraciones
