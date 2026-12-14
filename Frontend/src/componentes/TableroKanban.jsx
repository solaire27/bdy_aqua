import React, { useMemo, useState } from 'react';
import {
    FiSearch, FiClock, FiCpu, FiAlignLeft,
    FiFilter, FiX, FiLayers, FiAlertTriangle, FiInbox,
    FiCalendar, FiLock, FiUserCheck, FiInfo, FiArchive,
    FiArrowRight, FiCheckCircle, FiVideo
} from 'react-icons/fi';
import { analizarEstadoIa } from '../utils/iaHelper';

const OPCIONES_FECHA = [
    { key: 'TODAS', label: 'Todas' },
    { key: 'HOY', label: 'Hoy' },
    { key: 'SEMANA', label: 'Últimos 7 días' },
    { key: 'MES', label: 'Este mes' }
];

const obtenerBadgeReservaKanban = (estadoReserva) => {
    if (!estadoReserva) return null;
    if (estadoReserva === 'AGENDADA') {
        return {
            texto: 'AGENDADA',
            style: {
                display: 'inline-block',
                padding: '2px 7px',
                borderRadius: '999px',
                fontSize: '10.5px',
                fontWeight: 700,
                backgroundColor: 'rgba(16, 185, 129, 0.16)',
                color: '#6ee7b7',
                border: '1px solid rgba(16, 185, 129, 0.4)'
            }
        };
    }
    if (estadoReserva === 'REPROGRAMADA') {
        return {
            texto: 'REPROGRAMADA',
            style: {
                display: 'inline-block',
                padding: '2px 7px',
                borderRadius: '999px',
                fontSize: '10.5px',
                fontWeight: 700,
                backgroundColor: 'rgba(56, 189, 248, 0.16)',
                color: '#7dd3fc',
                border: '1px solid rgba(56, 189, 248, 0.4)'
            }
        };
    }
    if (estadoReserva === 'ERROR_CALENDAR') {
        return {
            texto: 'ERROR_CALENDAR — No se pudo crear el evento en Google Calendar; la invitación salió por correo',
            style: {
                display: 'inline-block',
                padding: '3px 7px',
                borderRadius: '6px',
                fontSize: '10.5px',
                fontWeight: 600,
                backgroundColor: 'rgba(239, 68, 68, 0.16)',
                color: '#fca5a5',
                border: '1px solid rgba(239, 68, 68, 0.4)'
            }
        };
    }
    return null;
};

const TableroKanban = ({
    solicitudes = [],
    solicitudesFiltradas = [],
    columnas = [],
    areasDisponibles = [],
    obtenerColorFamilia,
    busqueda,
    setBusqueda,
    filtroFamilia,
    setFiltroFamilia,
    filtroFecha,
    setFiltroFecha,
    mostrarFiltroPsicologo = false,
    psicologosOpciones = [],
    filtroPsicologo = 'TODOS',
    setFiltroPsicologo = () => {},
    totalFinalizadas = 0,
    onIrAFinalizadas,
    analizandoIaId,
    obtenerIniciales,
    soloLectura = false,
    onSeleccionarSolicitud,
    onDropTarjeta
}) => {
    const [columnaDragOver, setColumnaDragOver] = useState(null);
    const [mostrarInfoFinalizadas, setMostrarInfoFinalizadas] = useState(false);

    const baseSegunPsicologo = useMemo(() => {
        if (!mostrarFiltroPsicologo || filtroPsicologo === 'TODOS') {
            return solicitudes;
        }
        return solicitudes.filter(s => String(s.responsableId) === String(filtroPsicologo));
    }, [solicitudes, mostrarFiltroPsicologo, filtroPsicologo]);

    const handleDragStart = (e, id, estadoActual) => {
        if (soloLectura || estadoActual === 'FINALIZADA') return;
        e.dataTransfer.setData('solicitudId', id.toString());
        e.dataTransfer.setData('estadoActual', estadoActual);
    };

    const handleDragOver = (e, colKey) => {
        if (soloLectura) return;
        e.preventDefault();
        if (columnaDragOver !== colKey) {
            setColumnaDragOver(colKey);
        }
    };

    const handleDragLeave = () => {
        setColumnaDragOver(null);
    };

    const handleDrop = (e, nuevoEstado) => {
        if (soloLectura) return;
        e.preventDefault();
        setColumnaDragOver(null);
        const id = e.dataTransfer.getData('solicitudId');
        const estadoActual = e.dataTransfer.getData('estadoActual');
        if (!id || estadoActual === 'FINALIZADA') return;
        onDropTarjeta(id, estadoActual, nuevoEstado);
    };

    const hayFiltrosActivos =
        busqueda.trim() !== '' ||
        filtroFamilia !== 'TODAS' ||
        filtroFecha !== 'TODAS' ||
        (mostrarFiltroPsicologo && filtroPsicologo !== 'TODOS');

    const limpiarFiltros = () => {
        setBusqueda('');
        setFiltroFamilia('TODAS');
        setFiltroFecha('TODAS');
        if (mostrarFiltroPsicologo) {
            setFiltroPsicologo('TODOS');
        }
    };

    return (
        <div className="trello-board-wrapper">
            <section className="kanban-filter-toolbar">
                <div className="toolbar-top-row">
                    <div className="board-title-group">
                        <div className="board-icon-badge"><FiLayers /></div>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <h2>Tablero de Gestión de Candidatos</h2>
                                {soloLectura && (
                                    <span className="readonly-role-badge">
                                        <FiLock /> Vista Solo Lectura
                                    </span>
                                )}
                            </div>
                            <span className="board-subtitle-text">
                                Mostrando <strong>{solicitudesFiltradas.length}</strong> de {baseSegunPsicologo.length} postulaciones activas en tablero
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
                                    aria-label="Filtrar tablero por psicólogo"
                                >
                                    <option value="TODOS">Todos los tableros asignados</option>
                                    {psicologosOpciones.map(psi => (
                                        <option key={psi.id} value={psi.id}>
                                            {psi.etiqueta || psi.nombre}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="kanban-search-box">
                            <FiSearch className="search-icon" />
                            <input
                                type="text"
                                placeholder="Filtrar por nombre, RUT, cargo o #ID..."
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
                        <span className="pill-counter">{baseSegunPsicologo.length}</span>
                    </button>

                    {areasDisponibles.map(familia => {
                        const count = baseSegunPsicologo.filter(s => s.familiaCargo === familia).length;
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

            <main className="trello-lists-canvas">
                {columnas.map(col => {
                    const esColumnaFinalizadas = col.key === 'FINALIZADA';
                    const tarjetas = esColumnaFinalizadas
                        ? []
                        : solicitudesFiltradas.filter(sol => sol.estado === col.key);
                    const isOver = !soloLectura && columnaDragOver === col.key;

                    return (
                        <div
                            key={col.key}
                            className={`trello-list ${esColumnaFinalizadas ? 'trello-list-finalized-tray' : ''} ${isOver ? 'drag-over-list' : ''}`}
                            onDragOver={(e) => handleDragOver(e, col.key)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, col.key)}
                        >
                            <div className="trello-list-header" style={{ borderTop: `3px solid ${col.color}` }}>
                                <div className="list-title-wrap">
                                    <span className="list-color-bar" style={{ backgroundColor: col.color }}></span>
                                    <h3>{col.titulo}</h3>

                                    {esColumnaFinalizadas && (
                                        <button
                                            type="button"
                                            className={`info-bubble-btn ${mostrarInfoFinalizadas ? 'is-open' : ''}`}
                                            onClick={() => setMostrarInfoFinalizadas(prev => !prev)}
                                            aria-label="Información sobre Finalizadas"
                                            title="¿Cómo funciona esta columna?"
                                        >
                                            <FiInfo />
                                        </button>
                                    )}
                                </div>
                                <span className="trello-list-count">
                                    {esColumnaFinalizadas ? totalFinalizadas : tarjetas.length}
                                </span>
                            </div>

                            {esColumnaFinalizadas && mostrarInfoFinalizadas && (
                                <div className="finalized-info-popover" role="status">
                                    <div className="finalized-info-popover-top">
                                        <strong>Bandeja de Cierre de Procesos</strong>
                                        <button
                                            type="button"
                                            className="finalized-info-close"
                                            onClick={() => setMostrarInfoFinalizadas(false)}
                                            aria-label="Cerrar aviso"
                                        >
                                            <FiX />
                                        </button>
                                    </div>
                                    <p>
                                        Al arrastrar una tarjeta aquí registrarás su dictamen psicolaboral y la postulación se archivará automáticamente en la sección{' '}
                                        <strong>Postulaciones Finalizadas</strong>. Una vez finalizada, no podrá volver a moverse.
                                    </p>
                                </div>
                            )}

                            {esColumnaFinalizadas ? (
                                <div className={`finalized-dropzone-tray ${isOver ? 'is-drag-over' : ''}`}>
                                    <div className="finalized-tray-icon">
                                        {isOver ? <FiCheckCircle /> : <FiArchive />}
                                    </div>
                                    <h4>
                                        {soloLectura
                                            ? 'Archivo de Postulaciones Finalizadas'
                                            : isOver
                                                ? 'Suelta aquí para finalizar'
                                                : 'Zona de Cierre'}
                                    </h4>
                                    <p>
                                        {soloLectura
                                            ? 'Las postulaciones que completan su evaluación se almacenan automáticamente en la sección Postulaciones Finalizadas.'
                                            : 'Arrastra una tarjeta aquí para emitir su dictamen y enviarla automáticamente al archivo de Postulaciones Finalizadas.'}
                                    </p>

                                    <div className="finalized-tray-counter">
                                        <span>Archivadas actualmente:</span>
                                        <strong>{totalFinalizadas}</strong>
                                    </div>

                                    {typeof onIrAFinalizadas === 'function' && (
                                        <button
                                            type="button"
                                            className="btn-go-finalizadas"
                                            onClick={onIrAFinalizadas}
                                        >
                                            <span>Ver Postulaciones Finalizadas</span>
                                            <FiArrowRight />
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="trello-cards-stack">
                                    {tarjetas.map(sol => {
                                        const famColor = obtenerColorFamilia(sol.familiaCargo);
                                        const etapaConIa =
                                            sol.estado === 'PENDIENTE' ||
                                            sol.estado === 'EN_PROCESO' ||
                                            sol.estado === 'FINALIZADA';
                                        const infoIa = analizarEstadoIa(sol.recomendacionIa);
                                        const estaAnalizandoIa =
                                            analizandoIaId?.toString() === sol.id.toString() ||
                                            ((sol.estado === 'PENDIENTE' || sol.estado === 'EN_PROCESO') &&
                                                infoIa.estado === 'pendiente');
                                        const bloqueada = soloLectura || sol.estado === 'FINALIZADA';
                                        const badgeReserva = obtenerBadgeReservaKanban(sol.estadoReserva);

                                        return (
                                            <div
                                                key={sol.id}
                                                className={`trello-card ${bloqueada ? 'card-readonly' : ''}`}
                                                draggable={!bloqueada}
                                                onDragStart={(e) => handleDragStart(e, sol.id, sol.estado)}
                                                onClick={() => onSeleccionarSolicitud(sol)}
                                            >
                                                <div className="trello-card-labels">
                                                    <span
                                                        className="trello-label-pill"
                                                        style={{ backgroundColor: famColor.bg, color: famColor.text }}
                                                    >
                                                        {sol.familiaCargo || 'General'}
                                                    </span>
                                                    {sol.resultadoEvaluacion && (
                                                        <span
                                                            className={`trello-eval-pill ${
                                                                sol.resultadoEvaluacion === 'No Apto' ? 'eval-red' : 'eval-green'
                                                            }`}
                                                        >
                                                            {sol.resultadoEvaluacion}
                                                        </span>
                                                    )}
                                                    {mostrarFiltroPsicologo && sol.nombreResponsable && (
                                                        <span className="kanban-psi-owner-chip" title={`Psicólogo responsable: ${sol.nombreResponsable}`}>
                                                            <FiUserCheck />
                                                            <span>{sol.nombreResponsable}</span>
                                                        </span>
                                                    )}
                                                </div>

                                                <h4 className="trello-card-title">{sol.nombreCandidato}</h4>
                                                <p className="trello-card-subtitle">{sol.cargo}</p>
                                                {sol.rutCandidato && (
                                                    <span className="kanban-card-rut">RUT: {sol.rutCandidato}</span>
                                                )}

                                                {sol.fechaEntrevista && (
                                                    <div className="kanban-interview-chip" title="Entrevista agendada">
                                                        <FiCalendar />
                                                        <span>
                                                            Entrevista:{' '}
                                                            {new Date(sol.fechaEntrevista).toLocaleDateString('es-CL', {
                                                                day: '2-digit',
                                                                month: 'short'
                                                            })}{' '}
                                                            ·{' '}
                                                            {new Date(sol.fechaEntrevista).toLocaleTimeString('es-CL', {
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                            })}
                                                        </span>
                                                    </div>
                                                )}

                                                {badgeReserva && (
                                                    <div style={{ marginBottom: '8px' }}>
                                                        <span
                                                            className={`reserva-status-badge reserva-${sol.estadoReserva.toLowerCase()}`}
                                                            style={badgeReserva.style}
                                                        >
                                                            {badgeReserva.texto}
                                                        </span>
                                                    </div>
                                                )}

                                                {sol.estado === 'EN_PROCESO' && sol.meetUrl && (
                                                    <div style={{ marginBottom: '8px' }}>
                                                        <a
                                                            href={sol.meetUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="btn-agenda-gcal"
                                                            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', padding: '4px 10px' }}
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <FiVideo /> Unirse a Meet
                                                        </a>
                                                    </div>
                                                )}

                                                {estaAnalizandoIa && (
                                                    <div className="ia-analyzing-banner">
                                                        <FiCpu className="spin-icon" /> Analizando CV con IA...
                                                    </div>
                                                )}

                                                <div className="trello-card-footer">
                                                    <div className="trello-card-badges">
                                                        <span className="trello-badge" title="Identificador de solicitud">
                                                            #SOL-{sol.id}
                                                        </span>
                                                        <span className="trello-badge" title="Fecha de postulación">
                                                            <FiClock />
                                                            {sol.fechaSolicitud
                                                                ? new Date(sol.fechaSolicitud).toLocaleDateString('es-CL', {
                                                                      day: '2-digit',
                                                                      month: 'short'
                                                                  })
                                                                : 'Hoy'}
                                                        </span>

                                                        {etapaConIa && infoIa.estado === 'ok' && (
                                                            <span className="trello-badge ia-badge" title="CV evaluado por IA">
                                                                <FiCpu /> {infoIa.puntaje !== null ? `IA: ${infoIa.puntaje}/10` : 'IA'}
                                                            </span>
                                                        )}

                                                        {etapaConIa && infoIa.estado === 'error' && (
                                                            <span className="trello-badge ia-error-badge" title="Error al analizar el CV">
                                                                <FiAlertTriangle /> Error IA
                                                            </span>
                                                        )}

                                                        {(sol.observaciones || sol.observacionEvaluacion) && (
                                                            <span className="trello-badge" title="Contiene observaciones">
                                                                <FiAlignLeft />
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div
                                                        className="trello-card-avatar"
                                                        title={`Candidato: ${sol.nombreCandidato}`}
                                                    >
                                                        {obtenerIniciales(sol.nombreCandidato)}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {tarjetas.length === 0 && (
                                        <div className="trello-empty-slot">
                                            <FiInbox className="empty-slot-icon" />
                                            <span>
                                                {soloLectura
                                                    ? 'Sin candidatos en esta etapa.'
                                                    : 'Sin candidatos en esta etapa. Arrastra una tarjeta aquí o acepta casos desde la Bandeja.'}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </main>
        </div>
    );
};

export default TableroKanban;