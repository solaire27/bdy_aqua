import React, { useMemo, useState } from 'react';
import {
    FiArchive, FiSearch, FiX, FiCalendar, FiFilter,
    FiUserCheck, FiClock, FiCpu, FiAlertTriangle, FiCheckCircle
} from 'react-icons/fi';
import { analizarEstadoIa } from '../utils/iaHelper';

const OPCIONES_FECHA = [
    { key: 'TODAS', label: 'Todas' },
    { key: 'HOY', label: 'Hoy' },
    { key: 'SEMANA', label: 'Últimos 7 días' },
    { key: 'MES', label: 'Este mes' }
];

const cumpleRangoFecha = (fechaIso, rango) => {
    if (rango === 'TODAS') return true;
    if (!fechaIso) return false;
    const fecha = new Date(fechaIso);
    if (Number.isNaN(fecha.getTime())) return false;
    const ahora = new Date();
    if (rango === 'HOY') return fecha.toDateString() === ahora.toDateString();
    if (rango === 'SEMANA') return (ahora - fecha) <= 7 * 86400000;
    if (rango === 'MES') {
        return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear();
    }
    return true;
};

const PostulacionesFinalizadas = ({
    solicitudesFinalizadas = [],
    mostrarFiltroPsicologo = false,
    psicologosOpciones = [],
    areasDisponibles = [],
    obtenerColorFamilia,
    obtenerIniciales,
    onSeleccionarSolicitud
}) => {
    const [busqueda, setBusqueda] = useState('');
    const [filtroFamilia, setFiltroFamilia] = useState('TODAS');
    const [filtroFecha, setFiltroFecha] = useState('TODAS');
    const [filtroPsicologo, setFiltroPsicologo] = useState('TODOS');

    const filtradas = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return [...solicitudesFinalizadas]
            .filter(sol => {
                const coincideTexto =
                    !q ||
                    (sol.nombreCandidato || '').toLowerCase().includes(q) ||
                    (sol.rutCandidato || '').toLowerCase().includes(q) ||
                    (sol.cargo || '').toLowerCase().includes(q) ||
                    (sol.nombreResponsable || '').toLowerCase().includes(q) ||
                    `#sol-${sol.id}`.includes(q);

                const coincideFamilia =
                    filtroFamilia === 'TODAS' || sol.familiaCargo === filtroFamilia;

                const coincideFecha = cumpleRangoFecha(sol.fechaSolicitud, filtroFecha);

                const coincidePsicologo =
                    !mostrarFiltroPsicologo ||
                    filtroPsicologo === 'TODOS' ||
                    String(sol.responsableId) === String(filtroPsicologo);

                return coincideTexto && coincideFamilia && coincideFecha && coincidePsicologo;
            })
            .sort((a, b) => new Date(b.fechaSolicitud || 0) - new Date(a.fechaSolicitud || 0));
    }, [
        solicitudesFinalizadas,
        busqueda,
        filtroFamilia,
        filtroFecha,
        filtroPsicologo,
        mostrarFiltroPsicologo
    ]);

    const hayFiltrosActivos =
        busqueda.trim() !== '' ||
        filtroFamilia !== 'TODAS' ||
        filtroFecha !== 'TODAS' ||
        (mostrarFiltroPsicologo && filtroPsicologo !== 'TODOS');

    const limpiarFiltros = () => {
        setBusqueda('');
        setFiltroFamilia('TODAS');
        setFiltroFecha('TODAS');
        setFiltroPsicologo('TODOS');
    };

    const obtenerClaseDictamen = (resultado) => {
        if (!resultado) return 'eval-green';
        if (resultado === 'No Apto') return 'eval-red';
        if (resultado.toLowerCase().includes('observaciones')) return 'eval-amber';
        return 'eval-green';
    };

    return (
        <main className="overview-container">
            <div className="overview-welcome">
                <div>
                    <h1>Postulaciones Finalizadas</h1>
                    <p>
                        {mostrarFiltroPsicologo
                            ? 'Archivo central de todos los procesos cerrados con su dictamen psicolaboral y psicólogo evaluador.'
                            : 'Historial de tus procesos psicolaborales cerrados y dictámenes emitidos.'}
                    </p>
                </div>
                <div className="finalizadas-count-chip">
                    <FiCheckCircle />
                    <span>
                        <strong>{solicitudesFinalizadas.length}</strong>{' '}
                        {solicitudesFinalizadas.length === 1 ? 'proceso cerrado' : 'procesos cerrados'}
                    </span>
                </div>
            </div>

            <section className="kanban-filter-toolbar">
                <div className="toolbar-top-row">
                    <div className="board-title-group">
                        <div className="board-icon-badge finalized-icon-badge"><FiArchive /></div>
                        <div>
                            <h2>Archivo de Procesos Cerrados</h2>
                            <span className="board-subtitle-text">
                                Mostrando <strong>{filtradas.length}</strong> de {solicitudesFinalizadas.length} postulaciones finalizadas
                            </span>
                        </div>
                    </div>

                    <div className="kanban-Controls-right">
                        {mostrarFiltroPsicologo && (
                            <div className="psi-filter-select-wrap">
                                <FiUserCheck className="psi-select-icon" />
                                <select
                                    className="psi-filter-select"
                                    value={filtroPsicologo}
                                    onChange={(e) => setFiltroPsicologo(e.target.value)}
                                    aria-label="Filtrar por psicólogo"
                                >
                                    <option value="TODOS">Todos los psicólogos</option>
                                    {psicologosOpciones.map(psi => (
                                        <option key={psi.id} value={psi.id}>
                                            {psi.nombre}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="kanban-search-box">
                            <FiSearch className="search-icon" />
                            <input
                                type="text"
                                placeholder="Buscar por candidato, RUT, cargo o #ID..."
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                            />
                            {busqueda && (
                                <button className="clear-input-btn" onClick={() => setBusqueda('')}>
                                    <FiX />
                                </button>
                            )}
                        </div>

                        {hayFiltrosActivos && (
                            <button className="btn-clear-filters" onClick={limpiarFiltros}>
                                <FiX /> Limpiar filtros
                            </button>
                        )}
                    </div>
                </div>

                {/* FILTRO POR FECHA */}
                <div className="filter-pills-row date-filter-row">
                    <span className="filter-label-tag"><FiCalendar /> Fecha de postulación:</span>
                    <div className="date-segmented-group">
                        {OPCIONES_FECHA.map(op => (
                            <button
                                key={op.key}
                                type="button"
                                className={`date-pill-btn ${filtroFecha === op.key ? 'active' : ''}`}
                                onClick={() => setFiltroFecha(op.key)}
                            >
                                {op.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* FILTRO POR ÁREA */}
                <div className="filter-pills-row">
                    <span className="filter-label-tag"><FiFilter /> Filtrar por área:</span>

                    <button
                        type="button"
                        className={`area-filter-pill ${filtroFamilia === 'TODAS' ? 'active-all' : ''}`}
                        onClick={() => setFiltroFamilia('TODAS')}
                    >
                        Todas las áreas
                        <span className="pill-counter">{solicitudesFinalizadas.length}</span>
                    </button>

                    {areasDisponibles.map(familia => {
                        const count = solicitudesFinalizadas.filter(s => s.familiaCargo === familia).length;
                        const famColor = obtenerColorFamilia(familia);
                        const isSelected = filtroFamilia === familia;

                        return (
                            <button
                                key={familia}
                                type="button"
                                className={`area-filter-pill ${isSelected ? 'active' : ''} ${count === 0 && !isSelected ? 'pill-empty' : ''}`}
                                style={
                                    isSelected
                                        ? { backgroundColor: famColor.bg, color: '#ffffff', borderColor: famColor.bg }
                                        : {}
                                }
                                onClick={() => setFiltroFamilia(isSelected ? 'TODAS' : familia)}
                            >
                                <span
                                    className="pill-color-dot"
                                    style={{ backgroundColor: isSelected ? '#ffffff' : famColor.bg }}
                                ></span>
                                {familia}
                                <span className="pill-counter">{count}</span>
                            </button>
                        );
                    })}
                </div>
            </section>

            <section className="recent-candidates-card">
                {filtradas.length === 0 ? (
                    <div className="finalizadas-empty-state">
                        <div className="inbox-empty-icon">
                            <FiArchive />
                        </div>
                        <h3>No hay postulaciones finalizadas para mostrar</h3>
                        <p>
                            {hayFiltrosActivos
                                ? 'Prueba ajustando o limpiando los filtros seleccionados.'
                                : 'Cuando se evalúe y finalice una tarjeta desde el Tablero Kanban, se almacenará automáticamente aquí.'}
                        </p>
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="ats-table">
                            <thead>
                                <tr>
                                    <th>Candidato</th>
                                    <th>Cargo / Área</th>
                                    <th>Psicólogo Evaluador</th>
                                    <th>Dictamen Final</th>
                                    <th>Análisis IA</th>
                                    <th>Fecha</th>
                                    <th>Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtradas.map(sol => {
                                    const famColor = obtenerColorFamilia(sol.familiaCargo);
                                    const infoIa = analizarEstadoIa(sol.recomendacionIa);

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
                                                    <span className="activity-psi-name">
                                                        <FiUserCheck /> {sol.nombreResponsable || 'Sin asignar'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`trello-eval-pill ${obtenerClaseDictamen(sol.resultadoEvaluacion)}`}>
                                                    {sol.resultadoEvaluacion || 'Finalizada'}
                                                </span>
                                            </td>
                                            <td>
                                                {infoIa.estado === 'ok' ? (
                                                    <span className="trello-badge ia-badge">
                                                        <FiCpu /> {infoIa.puntaje !== null ? `${infoIa.puntaje}/10` : 'Evaluado'}
                                                    </span>
                                                ) : infoIa.estado === 'error' ? (
                                                    <span className="trello-badge ia-error-badge">
                                                        <FiAlertTriangle /> Error IA
                                                    </span>
                                                ) : (
                                                    <span className="no-ia-text">Sin análisis</span>
                                                )}
                                            </td>
                                            <td className="date-cell">
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                                    <FiClock />
                                                    {sol.fechaSolicitud
                                                        ? new Date(sol.fechaSolicitud).toLocaleDateString('es-CL')
                                                        : 'Reciente'}
                                                </span>
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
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
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    );
};

export default PostulacionesFinalizadas;