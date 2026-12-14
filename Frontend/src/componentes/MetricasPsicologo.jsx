import { useEffect, useMemo, useState } from 'react';
import {
    FiTrello, FiUsers, FiActivity, FiCheckCircle,
    FiCpu, FiBriefcase, FiAward, FiAlertTriangle,
    FiClock, FiUserCheck, FiSearch, FiBarChart2,
    FiAlertCircle, FiArrowRight, FiTrendingUp, FiCalendar
} from 'react-icons/fi';
import { analizarEstadoIa } from '../utils/iaHelper';
import api from '../services/api';

// Etiquetas legibles de las etapas que controla GET /api/metricas/plazos.
// Los plazos en días NO se fijan aquí: vienen del backend (plazosDias, configurables por env PLAZO_DIAS_*).
const ETAPAS_PLAZO = [
    { key: 'NUEVA_POSTULACION', titulo: 'Nuevas' },
    { key: 'PENDIENTE', titulo: 'Pendientes' },
    { key: 'EN_PROCESO', titulo: 'En evaluación' }
];

const formatearDias = (valor) => {
    if (valor === null || valor === undefined) return 'Sin datos';
    const n = Number(valor);
    return `${n.toLocaleString('es-CL', { maximumFractionDigits: 1 })} d`;
};

const estiloBadgePlazo = (atrasada) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    padding: '3px 9px',
    borderRadius: '999px',
    fontSize: '11.5px',
    fontWeight: 700,
    backgroundColor: atrasada ? 'rgba(239, 68, 68, 0.16)' : 'rgba(16, 185, 129, 0.16)',
    color: atrasada ? '#fca5a5' : '#6ee7b7',
    border: atrasada ? '1px solid rgba(239, 68, 68, 0.45)' : '1px solid rgba(16, 185, 129, 0.4)'
});

const obtenerEstadoCarga = (cargaActiva) => {
    if (cargaActiva === 0) return { label: 'Disponible', clase: 'load-free' };
    if (cargaActiva <= 5) return { label: 'Carga Óptima', clase: 'load-ok' };
    if (cargaActiva <= 10) return { label: 'Carga Alta', clase: 'load-warn' };
    return { label: 'Sobrecargado', clase: 'load-high' };
};

const describirActividadPsicologo = (sol) => {
    const responsable = sol?.nombreResponsable;

    if (!responsable) {
        return {
            responsable: 'Sin asignar',
            accion: 'Ingresó en Bandeja sin Asignar',
            sinAsignar: true
        };
    }

    if (sol.estado === 'NUEVA_POSTULACION') {
        return {
            responsable,
            accion: 'Aceptó la postulación en su tablero',
            sinAsignar: false
        };
    }

    if (sol.estado === 'PENDIENTE') {
        return {
            responsable,
            accion: 'Movió a Pendientes de Revisión',
            sinAsignar: false
        };
    }

    if (sol.estado === 'EN_PROCESO') {
        return {
            responsable,
            accion: sol.fechaEntrevista
                ? 'Agendó entrevista y pasó a Evaluación'
                : 'Inició Evaluación Psicológica',
            sinAsignar: false
        };
    }

    if (sol.estado === 'FINALIZADA') {
        return {
            responsable,
            accion: `Finalizó evaluación (${sol.resultadoEvaluacion || 'Dictamen emitido'})`,
            sinAsignar: false
        };
    }

    return {
        responsable,
        accion: 'Gestionó la postulación',
        sinAsignar: false
    };
};

const AnilloProgreso = ({ porcentaje }) => {
    const pct = Math.min(100, Math.max(0, Number(porcentaje) || 0));
    const radio = 36;
    const circunferencia = 2 * Math.PI * radio;
    const offset = circunferencia - (pct / 100) * circunferencia;

    return (
        <div className="ring-container">
            <svg width="92" height="92" viewBox="0 0 92 92" className="ring-svg">
                <circle
                    cx="46"
                    cy="46"
                    r={radio}
                    className="ring-track"
                    strokeWidth="8"
                    fill="none"
                />
                <circle
                    cx="46"
                    cy="46"
                    r={radio}
                    className="ring-progress"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={circunferencia}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                />
            </svg>
            <div className="ring-center-text">
                <strong>{pct}%</strong>
                <span>Cierre</span>
            </div>
        </div>
    );
};

const MetricasPsicologo = ({
    esAdmin,
    rolActual,
    metricasEquipo,
    solicitudes,
    solicitudesFiltradas,
    columnas,
    areasDisponibles,
    obtenerColorFamilia,
    obtenerIniciales,
    onIrAlTablero,
    onIrABandeja,
    onSeleccionarSolicitud
}) => {
    const [subVista, setSubVista] = useState('general'); // 'general' | 'plazos' | 'equipo'
    const [busquedaPsi, setBusquedaPsi] = useState('');
    const [ordenPsi, setOrdenPsi] = useState('carga'); // 'carga' | 'finalizadas' | 'tasa' | 'nombre'
    const [filtroFechaTabla, setFiltroFechaTabla] = useState('TODAS');
    const [mostrarTodosTabla, setMostrarTodosTabla] = useState(false);

    // Panel de plazos: los datos los calcula el backend (GET /api/metricas/plazos)
    const [plazos, setPlazos] = useState(null);
    const [plazosNoDisponible, setPlazosNoDisponible] = useState(rolActual === 'PSICOLOGO');
    const [errorPlazos, setErrorPlazos] = useState('');
    const [filtroResponsable, setFiltroResponsable] = useState('TODOS');
    const [evaluadores, setEvaluadores] = useState([]);
    const [filtroNivelPlazo, setFiltroNivelPlazo] = useState('TODAS'); // 'TODAS' | 'ATRASADA' | 'EN_PLAZO'
    const [filtroEtapaPlazo, setFiltroEtapaPlazo] = useState('TODAS');
    const [busquedaPlazo, setBusquedaPlazo] = useState('');

    useEffect(() => {
        // PSICOLOGO recibe 403 en este endpoint: ni siquiera se consulta
        if (rolActual === 'PSICOLOGO') return undefined;
        let activo = true;
        const params = filtroResponsable === 'TODOS' ? undefined : { responsableId: filtroResponsable };
        api.get('/metricas/plazos', params ? { params } : undefined)
            .then(({ data }) => {
                if (!activo) return;
                setPlazos(data);
                setErrorPlazos('');
                setPlazosNoDisponible(false);
                // La lista de evaluadores del filtro se toma de la consulta sin filtro
                if (filtroResponsable === 'TODOS') {
                    setEvaluadores((data?.porEvaluador || []).filter(ev => ev.responsableId !== null && ev.responsableId !== undefined));
                }
            })
            .catch((err) => {
                if (!activo) return;
                if (err?.response?.status === 403) {
                    setPlazosNoDisponible(true);
                } else {
                    setErrorPlazos(err?.response?.data?.message || 'No fue posible cargar el panel de plazos.');
                }
            });
        return () => { activo = false; };
    }, [rolActual, filtroResponsable]);

    const cumpleFecha = (fechaIso, rango) => {
        if (rango === 'TODAS' || !fechaIso) return true;
        const fecha = new Date(fechaIso);
        const ahora = new Date();
        if (rango === 'HOY') {
            return fecha.toDateString() === ahora.toDateString();
        }
        if (rango === 'SEMANA') {
            return (ahora - fecha) <= 7 * 86400000;
        }
        if (rango === 'MES') {
            return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear();
        }
        return true;
    };

    const candidatosRecientes = [...solicitudesFiltradas]
        .filter(s => cumpleFecha(s.fechaSolicitud, filtroFechaTabla))
        .sort((a, b) => new Date(b.fechaSolicitud || 0) - new Date(a.fechaSolicitud || 0));

    const candidatosVisibles = mostrarTodosTabla
        ? candidatosRecientes
        : candidatosRecientes.slice(0, 6);

    const totalSolicitudes = solicitudes.length;
    const totalNuevas = solicitudes.filter(s => s.estado === 'NUEVA_POSTULACION').length;
    const totalPendientes = solicitudes.filter(s => s.estado === 'PENDIENTE').length;
    const totalEnProceso = solicitudes.filter(s => s.estado === 'EN_PROCESO').length;
    const totalFinalizadas = solicitudes.filter(s => s.estado === 'FINALIZADA').length;
    const tasaFinalizacion = totalSolicitudes > 0 ? Math.round((totalFinalizadas / totalSolicitudes) * 100) : 0;

    const casosPlazo = useMemo(() => (Array.isArray(plazos?.casos) ? plazos.casos : []), [plazos]);
    const totalAbiertas = plazos?.totalAbiertas ?? 0;
    const totalAtrasadas = plazos?.totalAtrasadas ?? 0;
    const porcentajeAtrasadas = plazos?.porcentajeAtrasadas ?? 0;
    const plazosDias = plazos?.plazosDias || {};
    const textoPlazosVigentes = ETAPAS_PLAZO
        .filter(et => plazosDias[et.key] !== undefined)
        .map(et => `${et.titulo}: ${plazosDias[et.key]} d`)
        .join(' · ');
    const mostrarPlazos = !plazosNoDisponible;

    // Filtros de visualización sobre los casos que ya entregó el backend (no recalcula plazos)
    const plazosFiltrados = useMemo(() => {
        const q = busquedaPlazo.trim().toLowerCase();
        return casosPlazo.filter((caso) => {
            const okNivel = filtroNivelPlazo === 'TODAS'
                || (filtroNivelPlazo === 'ATRASADA' ? caso.atrasada : !caso.atrasada);
            const okEtapa = filtroEtapaPlazo === 'TODAS' || caso.estado === filtroEtapaPlazo;
            const okTexto = !q
                || (caso.candidatoNombre || '').toLowerCase().includes(q)
                || (caso.cargo || '').toLowerCase().includes(q)
                || (caso.responsableNombre || '').toLowerCase().includes(q);
            return okNivel && okEtapa && okTexto;
        });
    }, [casosPlazo, filtroNivelPlazo, filtroEtapaPlazo, busquedaPlazo]);

    const abrirCaso = (caso) => {
        const sol = solicitudes.find(s => s.id === caso.solicitudId);
        if (sol) onSeleccionarSolicitud(sol);
    };

    const conIaExitosa = solicitudes.filter(
        s => (s.estado === 'PENDIENTE' || s.estado === 'EN_PROCESO' || s.estado === 'FINALIZADA') &&
            analizarEstadoIa(s.recomendacionIa).estado === 'ok'
    ).length;

    const conErrorIa = solicitudes.filter(
        s => (s.estado === 'PENDIENTE' || s.estado === 'EN_PROCESO' || s.estado === 'FINALIZADA') &&
            analizarEstadoIa(s.recomendacionIa).estado === 'error'
    ).length;

    const aptosCount = solicitudes.filter(s => s.resultadoEvaluacion === 'Apto').length;
    const aptosObsCount = solicitudes.filter(s => s.resultadoEvaluacion === 'Apto con Observaciones').length;
    const noAptosCount = solicitudes.filter(s => s.resultadoEvaluacion === 'No Apto').length;

    const listaPsicologos = Array.isArray(metricasEquipo?.psicologos) ? metricasEquipo.psicologos : [];
    const totalPsicologos = metricasEquipo?.totalPsicologos ?? listaPsicologos.length;
    const totalAsignadasEquipo = metricasEquipo?.totalAsignadasPsicologos ?? 0;
    const sinAsignar = metricasEquipo?.sinAsignar ?? 0;
    const promedioDiasEquipo = metricasEquipo?.promedioDiasEquipo;
    const pctAsignacionGlobal = totalSolicitudes > 0
        ? Math.round((totalAsignadasEquipo / totalSolicitudes) * 100)
        : 0;

    const psicologosFiltrados = listaPsicologos
        .filter(psi => {
            const q = busquedaPsi.trim().toLowerCase();
            if (!q) return true;
            return (
                (psi.nombre || '').toLowerCase().includes(q) ||
                (psi.correo || '').toLowerCase().includes(q)
            );
        })
        .sort((a, b) => {
            if (ordenPsi === 'finalizadas') return (b.finalizadas || 0) - (a.finalizadas || 0);
            if (ordenPsi === 'tasa') return (b.tasaFinalizacion || 0) - (a.tasaFinalizacion || 0);
            if (ordenPsi === 'nombre') return (a.nombre || '').localeCompare(b.nombre || '');
            const cargaA = (a.pendientes || 0) + (a.enEvaluacion || 0);
            const cargaB = (b.pendientes || 0) + (b.enEvaluacion || 0);
            return cargaB - cargaA;
        });

    const maxCargaEquipo = Math.max(
        1,
        ...listaPsicologos.map(p => (p.totalAsignadas || 0))
    );

    const renderBadgePlazo = (caso) => (
        caso.atrasada ? (
            <span className="plazo-badge plazo-atrasada" style={estiloBadgePlazo(true)}>
                <FiAlertTriangle /> Atrasada ({formatearDias(caso.diasAtraso)})
            </span>
        ) : (
            <span className="plazo-badge plazo-en-plazo" style={estiloBadgePlazo(false)}>
                <FiCheckCircle /> En plazo
            </span>
        )
    );

    const maxAtrasadasEtapa = Math.max(1, ...ETAPAS_PLAZO.map(et => plazos?.atrasadasPorEtapa?.[et.key] || 0));
    const maxPromedioEtapa = Math.max(1, ...ETAPAS_PLAZO.map(et => plazos?.promedioDiasPorEtapa?.[et.key] || 0));

    return (
        <main className="overview-container">
            {/* CABECERA PRINCIPAL + SELECTOR DE SUBVISTAS */}
            <div className="overview-welcome-pro">
                <div className="welcome-top-row">
                    <div>
                        <h1>
                            {subVista === 'equipo' && esAdmin
                                ? 'Rendimiento del Equipo de Psicólogos'
                                : subVista === 'plazos'
                                    ? 'Control de Plazos y Postulaciones Atrasadas'
                                    : 'Panel de Control de Selección'}
                        </h1>
                        <p>
                            {subVista === 'equipo' && esAdmin
                                ? 'Supervisa la distribución de carga laboral, velocidad de cierre y calidad de dictámenes por psicólogo.'
                                : subVista === 'plazos'
                                    ? 'Monitorea el cumplimiento de tiempos SLA por etapa e identifica postulaciones vencidas o próximas a vencer.'
                                    : 'Resumen en tiempo real del flujo de postulaciones, evaluaciones psicológicas y análisis de CV con IA.'}
                        </p>
                    </div>
                    <button className="btn-go-board" onClick={onIrAlTablero}>
                        <FiTrello /> Ir al Tablero Kanban
                    </button>
                </div>

                <div className="metrics-subtabs">
                    <button
                        className={`metrics-subtab-btn ${subVista === 'general' ? 'active' : ''}`}
                        onClick={() => setSubVista('general')}
                    >
                        <FiBarChart2 /> Panorama General
                    </button>

                    {mostrarPlazos && (
                        <button
                            className={`metrics-subtab-btn ${subVista === 'plazos' ? 'active' : ''}`}
                            onClick={() => setSubVista('plazos')}
                        >
                            <FiClock /> Plazos y Atrasados
                            <span className="subtab-count">{totalAbiertas}</span>
                            {totalAtrasadas > 0 && (
                                <span
                                    className="subtab-alert-dot"
                                    title={`${totalAtrasadas} postulaciones atrasadas`}
                                >
                                    {totalAtrasadas} atrasadas
                                </span>
                            )}
                        </button>
                    )}

                    {esAdmin && (
                        <button
                            className={`metrics-subtab-btn ${subVista === 'equipo' ? 'active' : ''}`}
                            onClick={() => setSubVista('equipo')}
                        >
                            <FiUserCheck /> Rendimiento del Equipo
                            <span className="subtab-count">{totalPsicologos}</span>
                            {sinAsignar > 0 && (
                                <span className="subtab-alert-dot" title={`${sinAsignar} postulaciones sin asignar`}>
                                    {sinAsignar} sin asignar
                                </span>
                            )}
                        </button>
                    )}
                </div>
            </div>

            {/* =========================================================
                SUBVISTA A: PANORAMA GENERAL
               ========================================================= */}
            {subVista === 'general' && (
                <>
                    <section className="kpi-grid">
                        <div className="kpi-card">
                            <div className="kpi-icon-box blue"><FiUsers /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">Total Postulaciones</span>
                                <h2 className="kpi-value">{totalSolicitudes}</h2>
                                <span className="kpi-sub">{totalNuevas} nuevas sin revisar</span>
                            </div>
                        </div>

                        <div className="kpi-card">
                            <div className="kpi-icon-box purple"><FiActivity /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">En Evaluación Activa</span>
                                <h2 className="kpi-value">{totalEnProceso}</h2>
                                <span className="kpi-sub">{totalPendientes} pendientes de revisión</span>
                            </div>
                        </div>

                        <div className="kpi-card">
                            <div className="kpi-icon-box green"><FiCheckCircle /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">Tasa de Finalización</span>
                                <h2 className="kpi-value">{tasaFinalizacion}%</h2>
                                <span className="kpi-sub">{totalFinalizadas} procesos cerrados</span>
                            </div>
                        </div>

                        <div className="kpi-card">
                            <div className="kpi-icon-box cyan"><FiCpu /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">CVs Evaluados con IA</span>
                                <h2 className="kpi-value">{conIaExitosa}</h2>
                                <span className="kpi-sub">
                                    {conErrorIa > 0
                                        ? `${conErrorIa} con error al procesar`
                                        : 'Análisis exitosos de Gemini'}
                                </span>
                            </div>
                        </div>
                    </section>

                    {/* TARJETA RESUMEN DE PLAZOS Y ATRASADOS (datos de GET /api/metricas/plazos) */}
                    {mostrarPlazos && plazos && (
                        <section className="recent-candidates-card" style={{ marginBottom: '20px' }}>
                            <div className="recent-header recent-header-flex">
                                <div>
                                    <h3><FiClock /> Control de Plazos y SLA Activo</h3>
                                    <p>
                                        Plazos vigentes por etapa{textoPlazosVigentes ? ` (${textoPlazosVigentes})` : ''}.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="btn-table-view"
                                    onClick={() => setSubVista('plazos')}
                                >
                                    Ver panel de plazos <FiArrowRight />
                                </button>
                            </div>

                            <div className="evaluation-summary-boxes">
                                <div
                                    className="eval-stat-box no-apto"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => {
                                        setFiltroNivelPlazo('ATRASADA');
                                        setSubVista('plazos');
                                    }}
                                >
                                    <span className="eval-num">{totalAtrasadas}</span>
                                    <span className="eval-title">Atrasadas</span>
                                </div>
                                <div className="eval-stat-box obs">
                                    <span className="eval-num">{porcentajeAtrasadas}%</span>
                                    <span className="eval-title">% de atraso</span>
                                </div>
                                <div
                                    className="eval-stat-box apto"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => {
                                        setFiltroNivelPlazo('TODAS');
                                        setSubVista('plazos');
                                    }}
                                >
                                    <span className="eval-num">{totalAbiertas}</span>
                                    <span className="eval-title">Abiertas</span>
                                </div>
                            </div>
                        </section>
                    )}

                    <section className="charts-grid">
                        <div className="chart-card">
                            <div className="chart-header">
                                <h3><FiActivity /> Embudo del Proceso (Pipeline)</h3>
                                <span className="chart-subtitle">Candidatos por etapa actual</span>
                            </div>
                            <div className="pipeline-bars">
                                {columnas.map(col => {
                                    const count = solicitudes.filter(s => s.estado === col.key).length;
                                    const pct = totalSolicitudes > 0 ? Math.round((count / totalSolicitudes) * 100) : 0;
                                    return (
                                        <div key={col.key} className="pipeline-row">
                                            <div className="pipeline-row-label">
                                                <div className="pipeline-label-left">
                                                    <span className="dot" style={{ backgroundColor: col.color }}></span>
                                                    <span>{col.titulo}</span>
                                                </div>
                                                <strong>{count} ({pct}%)</strong>
                                            </div>
                                            <div className="pipeline-track">
                                                <div
                                                    className="pipeline-fill"
                                                    style={{ width: `${Math.max(pct, 6)}%`, backgroundColor: col.color }}
                                                ></div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="chart-card">
                            <div className="chart-header">
                                <h3><FiBriefcase /> Postulaciones por Área</h3>
                                <span className="chart-subtitle">Volumen según familia de cargo</span>
                            </div>
                            <div className="familia-distribution">
                                {areasDisponibles.map(familia => {
                                    const count = solicitudes.filter(s => s.familiaCargo === familia).length;
                                    const pct = totalSolicitudes > 0 ? Math.round((count / totalSolicitudes) * 100) : 0;
                                    const colorInfo = obtenerColorFamilia(familia);
                                    return (
                                        <div key={familia} className="familia-stat-item">
                                            <div className="familia-stat-top">
                                                <span
                                                    className="trello-label-pill"
                                                    style={{ backgroundColor: colorInfo.bg, color: colorInfo.text }}
                                                >
                                                    {familia}
                                                </span>
                                                <span className="familia-stat-number">{count} candidatos</span>
                                            </div>
                                            <div className="pipeline-track">
                                                <div
                                                    className="pipeline-fill"
                                                    style={{ width: `${Math.max(pct, 6)}%`, backgroundColor: colorInfo.bg }}
                                                ></div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="chart-card">
                            <div className="chart-header">
                                <h3><FiAward /> Dictámenes Psicolaborales</h3>
                                <span className="chart-subtitle">Desglose de candidatos evaluados</span>
                            </div>
                            <div className="evaluation-summary-boxes">
                                <div className="eval-stat-box apto">
                                    <span className="eval-num">{aptosCount}</span>
                                    <span className="eval-title">Aptos</span>
                                </div>
                                <div className="eval-stat-box obs">
                                    <span className="eval-num">{aptosObsCount}</span>
                                    <span className="eval-title">Con Observaciones</span>
                                </div>
                                <div className="eval-stat-box no-apto">
                                    <span className="eval-num">{noAptosCount}</span>
                                    <span className="eval-title">No Aptos</span>
                                </div>
                            </div>
                            <p className="eval-helper-note">
                                Al mover un candidato a <strong>Pendientes de Revisión</strong>, Gemini analiza su CV automáticamente en segundo plano.
                            </p>
                        </div>
                    </section>

                    <section className="recent-candidates-card">
                        <div className="recent-header recent-header-flex">
                            <div>
                                <h3>Actividad Reciente ({candidatosRecientes.length})</h3>
                                <p>Últimas postulaciones, psicólogo responsable y acción realizada. Haz clic en una fila para abrir la ficha.</p>
                            </div>
                            <div className="date-segmented-group">
                                {[
                                    { key: 'TODAS', label: 'Todas' },
                                    { key: 'HOY', label: 'Hoy' },
                                    { key: 'SEMANA', label: '7 días' },
                                    { key: 'MES', label: 'Este mes' }
                                ].map(op => (
                                    <button
                                        key={op.key}
                                        type="button"
                                        className={`date-pill-btn ${filtroFechaTabla === op.key ? 'active' : ''}`}
                                        onClick={() => {
                                            setFiltroFechaTabla(op.key);
                                            setMostrarTodosTabla(false);
                                        }}
                                    >
                                        {op.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="table-responsive">
                            <table className="ats-table">
                                <thead>
                                    <tr>
                                        <th>Candidato</th>
                                        <th>Cargo / Familia</th>
                                        <th>Psicólogo / Acción</th>
                                        <th>Etapa Actual</th>
                                        <th>Análisis IA (Gemini)</th>
                                        <th>Fecha</th>
                                        <th>Acción</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {candidatosVisibles.length === 0 ? (
                                        <tr>
                                            <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                                                No hay postulaciones registradas en el rango de fecha seleccionado.
                                            </td>
                                        </tr>
                                    ) : (
                                        candidatosVisibles.map(sol => {
                                            const colInfo = columnas.find(c => c.key === sol.estado) || columnas[0];
                                            const famColor = obtenerColorFamilia(sol.familiaCargo);
                                            const etapaConIa =
                                                sol.estado === 'PENDIENTE' ||
                                                sol.estado === 'EN_PROCESO' ||
                                                sol.estado === 'FINALIZADA';
                                            const infoIa = analizarEstadoIa(sol.recomendacionIa);
                                            const actividad = describirActividadPsicologo(sol);

                                            return (
                                                <tr key={sol.id} onClick={() => onSeleccionarSolicitud(sol)}>
                                                    <td>
                                                        <div className="table-candidate-cell">
                                                            <div className="mini-avatar">{obtenerIniciales(sol.nombreCandidato)}</div>
                                                            <div>
                                                                <div className="candidate-strong">{sol.nombreCandidato}</div>
                                                                <div className="candidate-sub">
                                                                    #SOL-{sol.id}{sol.rutCandidato ? ` · ${sol.rutCandidato}` : ''}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span
                                                            className="trello-label-pill small"
                                                            style={{ backgroundColor: famColor.bg, color: famColor.text }}
                                                        >
                                                            {sol.familiaCargo || 'General'}
                                                        </span>
                                                        <div className="table-cargo-text">{sol.cargo}</div>
                                                    </td>
                                                    <td>
                                                        <div className="activity-psi-cell">
                                                            <span className={`activity-psi-name ${actividad.sinAsignar ? 'is-unassigned' : ''}`}>
                                                                <FiUserCheck /> {actividad.responsable}
                                                            </span>
                                                            <span className="activity-psi-action">{actividad.accion}</span>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className="stage-badge" style={{ borderColor: colInfo.color, color: colInfo.color }}>
                                                            <span className="dot" style={{ backgroundColor: colInfo.color }}></span>
                                                            {colInfo.titulo}
                                                        </span>
                                                    </td>
                                                    <td className="ia-snippet-cell">
                                                        {!etapaConIa ? (
                                                            <span className="no-ia-text">Se genera al pasar a "Pendientes de Revisión"</span>
                                                        ) : infoIa.estado === 'error' ? (
                                                            <span className="ia-error-preview">
                                                                <FiAlertTriangle className="ia-inline-icon error" />
                                                                Error al procesar CV con IA
                                                            </span>
                                                        ) : infoIa.estado === 'sin_cv' ? (
                                                            <span className="no-ia-text">Sin CV adjunto para analizar</span>
                                                        ) : infoIa.estado === 'ok' ? (
                                                            <span className="ia-preview-text">
                                                                {infoIa.puntaje !== null && (
                                                                    <span className="trello-badge ia-score-badge">
                                                                        {infoIa.puntaje}/10
                                                                    </span>
                                                                )}
                                                                {sol.recomendacionIa.length > 70
                                                                    ? `${sol.recomendacionIa.substring(0, 70)}...`
                                                                    : sol.recomendacionIa}
                                                            </span>
                                                        ) : (
                                                            <span className="no-ia-text">Analizando CV en segundo plano...</span>
                                                        )}
                                                    </td>
                                                    <td className="date-cell">
                                                        {sol.fechaSolicitud ? new Date(sol.fechaSolicitud).toLocaleDateString('es-CL') : 'Reciente'}
                                                    </td>
                                                    <td>
                                                        <button
                                                            className="btn-table-view"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onSeleccionarSolicitud(sol);
                                                            }}
                                                        >
                                                            Ver Ficha
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {candidatosRecientes.length > 6 && (
                            <div className="table-show-more-wrap">
                                <button
                                    type="button"
                                    className="btn-show-more-rows"
                                    onClick={() => setMostrarTodosTabla(!mostrarTodosTabla)}
                                >
                                    {mostrarTodosTabla
                                        ? 'Mostrar solo las 6 más recientes'
                                        : `Ver todas las postulaciones (${candidatosRecientes.length})`}
                                </button>
                            </div>
                        )}
                    </section>
                </>
            )}

            {/* =========================================================
                SUBVISTA B: PANEL DE PLAZOS Y ATRASADOS
               ========================================================= */}
            {subVista === 'plazos' && mostrarPlazos && (
                <>
                    {errorPlazos && (
                        <div className="unassigned-alert-banner" role="alert">
                            <div className="unassigned-alert-left">
                                <div className="unassigned-icon-circle"><FiAlertCircle /></div>
                                <div><h4>{errorPlazos}</h4></div>
                            </div>
                        </div>
                    )}

                    {totalAtrasadas > 0 && (
                        <div className="unassigned-alert-banner">
                            <div className="unassigned-alert-left">
                                <div className="unassigned-icon-circle"><FiAlertTriangle /></div>
                                <div>
                                    <h4>
                                        Atención: {totalAtrasadas}{' '}
                                        {totalAtrasadas === 1
                                            ? 'postulación supera el plazo de su etapa'
                                            : 'postulaciones superan el plazo de su etapa'}
                                    </h4>
                                    <p>
                                        Plazos vigentes: {textoPlazosVigentes || 'sin configurar'}. Calculado por el servidor
                                        {plazos?.calculadoEn ? ` el ${new Date(plazos.calculadoEn).toLocaleString('es-CL')}` : ''}.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="btn-assign-now"
                                onClick={() => setFiltroNivelPlazo('ATRASADA')}
                            >
                                Filtrar atrasadas ({totalAtrasadas}) <FiArrowRight />
                            </button>
                        </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
                        <select
                            className="team-sort-select"
                            aria-label="Filtrar por evaluador"
                            value={filtroResponsable}
                            onChange={(e) => setFiltroResponsable(e.target.value)}
                        >
                            <option value="TODOS">Todos los evaluadores</option>
                            {evaluadores.map(ev => (
                                <option key={ev.responsableId} value={String(ev.responsableId)}>
                                    {ev.nombre}
                                </option>
                            ))}
                        </select>
                    </div>

                    <section className="kpi-grid">
                        <div className="kpi-card">
                            <div className="kpi-icon-box blue"><FiCalendar /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">Abiertas</span>
                                <h2 className="kpi-value">{plazos ? totalAbiertas : '…'}</h2>
                                <span className="kpi-sub">Postulaciones en curso</span>
                            </div>
                        </div>

                        <div className={`kpi-card ${totalAtrasadas > 0 ? 'kpi-card-warn' : ''}`}>
                            <div className="kpi-icon-box amber"><FiAlertTriangle /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">Atrasadas</span>
                                <h2 className="kpi-value">{totalAtrasadas}</h2>
                                <span className="kpi-sub">Fuera del plazo de su etapa</span>
                            </div>
                        </div>

                        <div className="kpi-card">
                            <div className="kpi-icon-box purple"><FiClock /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">% de atraso</span>
                                <h2 className="kpi-value">{porcentajeAtrasadas}%</h2>
                                <span className="kpi-sub">Atrasadas / abiertas</span>
                            </div>
                        </div>
                    </section>

                    <section className="charts-grid">
                        <div className="chart-card">
                            <div className="chart-header">
                                <h3><FiAlertTriangle /> Atrasadas por etapa</h3>
                            </div>
                            <div className="pipeline-bars">
                                {ETAPAS_PLAZO.map(et => {
                                    const valor = plazos?.atrasadasPorEtapa?.[et.key] || 0;
                                    return (
                                        <div key={et.key} className="pipeline-row" data-testid={`atrasadas-${et.key}`}>
                                            <div className="pipeline-row-label">
                                                <div className="pipeline-label-left">
                                                    <span>{et.titulo} (plazo {plazosDias[et.key] ?? '–'} d)</span>
                                                </div>
                                                <strong>{valor}</strong>
                                            </div>
                                            <div className="pipeline-track">
                                                <div
                                                    className="pipeline-fill"
                                                    style={{ width: `${(valor / maxAtrasadasEtapa) * 100}%`, backgroundColor: '#ef4444' }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="chart-card">
                            <div className="chart-header">
                                <h3><FiClock /> Promedio de días por etapa</h3>
                            </div>
                            <div className="pipeline-bars">
                                {ETAPAS_PLAZO.map(et => {
                                    const valor = plazos?.promedioDiasPorEtapa?.[et.key];
                                    return (
                                        <div key={et.key} className="pipeline-row" data-testid={`promedio-${et.key}`}>
                                            <div className="pipeline-row-label">
                                                <div className="pipeline-label-left">
                                                    <span>{et.titulo}</span>
                                                </div>
                                                <strong>{formatearDias(valor)}</strong>
                                            </div>
                                            <div className="pipeline-track">
                                                <div
                                                    className="pipeline-fill"
                                                    style={{ width: `${((valor || 0) / maxPromedioEtapa) * 100}%`, backgroundColor: '#38bdf8' }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </section>

                    <section className="recent-candidates-card" style={{ marginBottom: '20px' }}>
                        <div className="recent-header">
                            <h3><FiUserCheck /> Carga por evaluador</h3>
                        </div>
                        <div className="table-responsive">
                            <table className="ats-table">
                                <thead>
                                    <tr>
                                        <th>Evaluador</th>
                                        <th>Abiertas</th>
                                        <th>Atrasadas</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(plazos?.porEvaluador || []).length === 0 ? (
                                        <tr>
                                            <td colSpan="3" style={{ textAlign: 'center', padding: '18px', color: '#94a3b8' }}>
                                                Sin postulaciones abiertas.
                                            </td>
                                        </tr>
                                    ) : (
                                        plazos.porEvaluador.map(ev => (
                                            <tr key={ev.responsableId ?? 'sin-asignar'}>
                                                <td>{ev.nombre}</td>
                                                <td>{ev.abiertas}</td>
                                                <td style={ev.atrasadas > 0 ? { color: '#fca5a5', fontWeight: 700 } : undefined}>
                                                    {ev.atrasadas}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="recent-candidates-card">
                        <div className="recent-header recent-header-flex" style={{ flexWrap: 'wrap', gap: '12px' }}>
                            <div>
                                <h3>Casos ({plazosFiltrados.length})</h3>
                                <p>Los más atrasados primero (orden del servidor). Haz clic en una fila para abrir su ficha.</p>
                            </div>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                                <div className="kanban-search-box">
                                    <FiSearch className="search-icon" />
                                    <input
                                        type="text"
                                        placeholder="Buscar candidato, cargo o responsable..."
                                        value={busquedaPlazo}
                                        onChange={(e) => setBusquedaPlazo(e.target.value)}
                                    />
                                </div>

                                <select
                                    className="team-sort-select"
                                    aria-label="Filtrar por estado de plazo"
                                    value={filtroNivelPlazo}
                                    onChange={(e) => setFiltroNivelPlazo(e.target.value)}
                                >
                                    <option value="TODAS">Todos los casos ({casosPlazo.length})</option>
                                    <option value="ATRASADA">Atrasadas ({casosPlazo.filter(c => c.atrasada).length})</option>
                                    <option value="EN_PLAZO">En plazo ({casosPlazo.filter(c => !c.atrasada).length})</option>
                                </select>

                                <select
                                    className="team-sort-select"
                                    aria-label="Filtrar por etapa"
                                    value={filtroEtapaPlazo}
                                    onChange={(e) => setFiltroEtapaPlazo(e.target.value)}
                                >
                                    <option value="TODAS">Todas las etapas activas</option>
                                    {ETAPAS_PLAZO.map(et => (
                                        <option key={et.key} value={et.key}>{et.titulo}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="table-responsive">
                            <table className="ats-table">
                                <thead>
                                    <tr>
                                        <th>Candidato</th>
                                        <th>Cargo</th>
                                        <th>Responsable</th>
                                        <th>Etapa</th>
                                        <th>Días en etapa / plazo</th>
                                        <th>Estado de plazo</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {plazosFiltrados.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                                                No hay postulaciones abiertas que coincidan con el filtro seleccionado.
                                            </td>
                                        </tr>
                                    ) : (
                                        plazosFiltrados.map((caso) => {
                                            const colInfo = columnas.find(c => c.key === caso.estado) || columnas[0] || {};
                                            return (
                                                <tr
                                                    key={caso.solicitudId}
                                                    data-testid={`caso-plazo-${caso.solicitudId}`}
                                                    className={caso.atrasada ? 'fila-atrasada' : undefined}
                                                    style={caso.atrasada ? { backgroundColor: 'rgba(239, 68, 68, 0.08)' } : undefined}
                                                    onClick={() => abrirCaso(caso)}
                                                >
                                                    <td>
                                                        <div className="table-candidate-cell">
                                                            <div className="mini-avatar">{obtenerIniciales(caso.candidatoNombre)}</div>
                                                            <div>
                                                                <div className="candidate-strong">{caso.candidatoNombre}</div>
                                                                <div className="candidate-sub">#SOL-{caso.solicitudId}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td><div className="table-cargo-text">{caso.cargo}</div></td>
                                                    <td>
                                                        <span className="activity-psi-name">
                                                            <FiUserCheck /> {caso.responsableNombre || 'Sin asignar'}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span className="stage-badge" style={{ borderColor: colInfo.color, color: colInfo.color }}>
                                                            <span className="dot" style={{ backgroundColor: colInfo.color }}></span>
                                                            {colInfo.titulo || caso.estado}
                                                        </span>
                                                    </td>
                                                    <td className="date-cell">
                                                        {formatearDias(caso.diasEnEtapa)} / {caso.plazoDias} d
                                                    </td>
                                                    <td>{renderBadgePlazo(caso)}</td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            )}

            {/* =========================================================
                SUBVISTA C: RENDIMIENTO DEL EQUIPO (ADMIN / ANALISTA / JEFATURA)
               ========================================================= */}
            {subVista === 'equipo' && esAdmin && (
                <>
                    {sinAsignar > 0 && (
                        <div className="unassigned-alert-banner">
                            <div className="unassigned-alert-left">
                                <div className="unassigned-icon-circle"><FiAlertCircle /></div>
                                <div>
                                    <h4>
                                        Tienes {sinAsignar} {sinAsignar === 1 ? 'postulación sin psicólogo asignado' : 'postulaciones sin psicólogo asignado'}
                                    </h4>
                                    <p>
                                        Las postulaciones nuevas esperan en la Bandeja sin Asignar hasta que un psicólogo las acepte en su Tablero Kanban.
                                    </p>
                                </div>
                            </div>
                            {typeof onIrABandeja === 'function' ? (
                                <button className="btn-assign-now" onClick={onIrABandeja}>
                                    Ir a Bandeja sin Asignar <FiArrowRight />
                                </button>
                            ) : (
                                <button className="btn-assign-now" onClick={onIrAlTablero}>
                                    Revisar en Tablero <FiArrowRight />
                                </button>
                            )}
                        </div>
                    )}

                    <section className="kpi-grid">
                        <div className="kpi-card">
                            <div className="kpi-icon-box blue"><FiUsers /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">Psicólogos Activos</span>
                                <h2 className="kpi-value">{totalPsicologos}</h2>
                                <span className="kpi-sub">Con rol PSICOLOGO en sistema</span>
                            </div>
                        </div>

                        <div className="kpi-card">
                            <div className="kpi-icon-box purple"><FiUserCheck /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">Cartera Asignada</span>
                                <h2 className="kpi-value">{totalAsignadasEquipo}</h2>
                                <span className="kpi-sub">{pctAsignacionGlobal}% del total de postulaciones</span>
                            </div>
                        </div>

                        <div className={`kpi-card ${sinAsignar > 0 ? 'kpi-card-warn' : ''}`}>
                            <div className="kpi-icon-box amber"><FiAlertTriangle /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">Sin Asignar</span>
                                <h2 className="kpi-value">{sinAsignar}</h2>
                                <span className="kpi-sub">
                                    {sinAsignar > 0 ? 'Requieren responsable' : 'Todas las solicitudes asignadas'}
                                </span>
                            </div>
                        </div>

                        <div className="kpi-card">
                            <div className="kpi-icon-box green"><FiClock /></div>
                            <div className="kpi-details">
                                <span className="kpi-label">Tiempo Prom. Cierre</span>
                                <h2 className="kpi-value">
                                    {promedioDiasEquipo !== null && promedioDiasEquipo !== undefined
                                        ? `${promedioDiasEquipo} d`
                                        : '—'}
                                </h2>
                                <span className="kpi-sub">Desde postulación a dictamen</span>
                            </div>
                        </div>
                    </section>

                    <section className="team-controls-bar">
                        <div className="team-controls-title">
                            <h3><FiTrendingUp /> Desempeño Individual ({psicologosFiltrados.length})</h3>
                            <span>Cada tarjeta refleja carga activa, velocidad de cierre y distribución de dictámenes.</span>
                        </div>
                        <div className="team-controls-actions">
                            <div className="kanban-search-box">
                                <FiSearch className="search-icon" />
                                <input
                                    type="text"
                                    placeholder="Buscar psicólogo por nombre o correo..."
                                    value={busquedaPsi}
                                    onChange={(e) => setBusquedaPsi(e.target.value)}
                                />
                            </div>
                            <select
                                className="team-sort-select"
                                value={ordenPsi}
                                onChange={(e) => setOrdenPsi(e.target.value)}
                            >
                                <option value="carga">Ordenar: Mayor carga activa</option>
                                <option value="finalizadas">Ordenar: Más finalizadas</option>
                                <option value="tasa">Ordenar: Mayor % de cierre</option>
                                <option value="nombre">Ordenar: Nombre (A-Z)</option>
                            </select>
                        </div>
                    </section>

                    {psicologosFiltrados.length === 0 ? (
                        <div className="recent-candidates-card" style={{ textAlign: 'center', padding: '40px 24px' }}>
                            <p className="module-empty-msg" style={{ margin: 0 }}>
                                {listaPsicologos.length === 0
                                    ? 'Aún no hay usuarios con rol PSICOLOGO registrados. Puedes crearlos desde Gestión de Equipo en el menú lateral.'
                                    : 'No se encontraron psicólogos con ese criterio de búsqueda.'}
                            </p>
                        </div>
                    ) : (
                        <section className="psychologist-cards-grid">
                            {psicologosFiltrados.map(psi => {
                                const cargaActiva = (psi.pendientes || 0) + (psi.enEvaluacion || 0);
                                const estadoCarga = obtenerEstadoCarga(cargaActiva);
                                const totalDictamenes =
                                    (psi.aptos || 0) + (psi.aptosConObservaciones || 0) + (psi.noAptos || 0);
                                const tasaAprobacion = totalDictamenes > 0
                                    ? Math.round((((psi.aptos || 0) + (psi.aptosConObservaciones || 0)) / totalDictamenes) * 100)
                                    : null;

                                const pctApto = totalDictamenes > 0 ? ((psi.aptos || 0) / totalDictamenes) * 100 : 0;
                                const pctObs = totalDictamenes > 0 ? ((psi.aptosConObservaciones || 0) / totalDictamenes) * 100 : 0;
                                const pctNoApto = totalDictamenes > 0 ? ((psi.noAptos || 0) / totalDictamenes) * 100 : 0;

                                return (
                                    <article key={psi.psicologoId} className="psi-scorecard">
                                        <div className="psi-card-header">
                                            <div className="psi-identity">
                                                <div className="psi-avatar-xl">{obtenerIniciales(psi.nombre)}</div>
                                                <div>
                                                    <h4>{psi.nombre}</h4>
                                                    <span>{psi.correo}</span>
                                                </div>
                                            </div>
                                            <span className={`workload-pill ${estadoCarga.clase}`}>
                                                <span className="workload-dot"></span>
                                                {estadoCarga.label}
                                            </span>
                                        </div>

                                        <div className="psi-card-metrics-body">
                                            <AnilloProgreso porcentaje={psi.tasaFinalizacion} />

                                            <div className="psi-stat-quad">
                                                <div className="psi-mini-tile">
                                                    <span className="psi-tile-label">Asignadas</span>
                                                    <strong className="psi-tile-value">{psi.totalAsignadas}</strong>
                                                </div>
                                                <div className="psi-mini-tile">
                                                    <span className="psi-tile-label">Pendientes</span>
                                                    <strong className="psi-tile-value amber">{psi.pendientes}</strong>
                                                </div>
                                                <div className="psi-mini-tile">
                                                    <span className="psi-tile-label">En Evaluación</span>
                                                    <strong className="psi-tile-value purple">{psi.enEvaluacion}</strong>
                                                </div>
                                                <div className="psi-mini-tile">
                                                    <span className="psi-tile-label">Finalizadas</span>
                                                    <strong className="psi-tile-value green">{psi.finalizadas}</strong>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="psi-verdicts-section">
                                            <div className="psi-verdicts-top">
                                                <span>Distribución de Dictámenes</span>
                                                <strong>{totalDictamenes} emitidos</strong>
                                            </div>

                                            <div className="verdict-stacked-bar">
                                                {totalDictamenes > 0 ? (
                                                    <>
                                                        {pctApto > 0 && <div className="vbar-seg apto" style={{ width: `${pctApto}%` }} />}
                                                        {pctObs > 0 && <div className="vbar-seg obs" style={{ width: `${pctObs}%` }} />}
                                                        {pctNoApto > 0 && <div className="vbar-seg no-apto" style={{ width: `${pctNoApto}%` }} />}
                                                    </>
                                                ) : (
                                                    <div className="vbar-empty" />
                                                )}
                                            </div>

                                            <div className="verdict-legend-row">
                                                <span className="vlegend-item">
                                                    <i className="vdot apto"></i> Aptos: <strong>{psi.aptos}</strong>
                                                </span>
                                                <span className="vlegend-item">
                                                    <i className="vdot obs"></i> Con Obs.: <strong>{psi.aptosConObservaciones}</strong>
                                                </span>
                                                <span className="vlegend-item">
                                                    <i className="vdot no-apto"></i> No Aptos: <strong>{psi.noAptos}</strong>
                                                </span>
                                            </div>
                                        </div>

                                        <div className="psi-card-footer">
                                            <div className="psi-footer-metric">
                                                <span>Tasa de Aprobación</span>
                                                <strong>{tasaAprobacion !== null ? `${tasaAprobacion}%` : 'Sin datos'}</strong>
                                            </div>
                                            <div className="psi-footer-divider" />
                                            <div className="psi-footer-metric">
                                                <span>Tiempo Prom. de Cierre</span>
                                                <strong>
                                                    <FiClock />{' '}
                                                    {psi.promedioDiasResolucion !== null && psi.promedioDiasResolucion !== undefined
                                                        ? `${psi.promedioDiasResolucion} días`
                                                        : 'Sin cierres aún'}
                                                </strong>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </section>
                    )}

                    {listaPsicologos.length > 0 && (
                        <section className="recent-candidates-card">
                            <div className="recent-header">
                                <h3><FiBarChart2 /> Comparativa de Carga Laboral</h3>
                                <p>Volumen total de casos asignados (activos vs. cerrados) por psicólogo.</p>
                            </div>
                            <div className="workload-comparison-list">
                                {listaPsicologos.map(psi => {
                                    const activas = (psi.pendientes || 0) + (psi.enEvaluacion || 0);
                                    const pctActivas = Math.round((activas / maxCargaEquipo) * 100);
                                    const pctCerradas = Math.round(((psi.finalizadas || 0) / maxCargaEquipo) * 100);

                                    return (
                                        <div key={psi.psicologoId} className="workload-comp-row">
                                            <div className="workload-comp-name">
                                                <div className="mini-avatar">{obtenerIniciales(psi.nombre)}</div>
                                                <span>{psi.nombre}</span>
                                            </div>
                                            <div className="workload-comp-track">
                                                <div
                                                    className="workload-bar-active"
                                                    style={{ width: `${pctActivas}%` }}
                                                    title={`${activas} activas`}
                                                />
                                                <div
                                                    className="workload-bar-closed"
                                                    style={{ width: `${pctCerradas}%` }}
                                                    title={`${psi.finalizadas} finalizadas`}
                                                />
                                            </div>
                                            <div className="workload-comp-totals">
                                                <span className="comp-tag-active">{activas} activas</span>
                                                <span className="comp-tag-closed">{psi.finalizadas} cerradas</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    )}
                </>
            )}
        </main>
    );
};

export default MetricasPsicologo;