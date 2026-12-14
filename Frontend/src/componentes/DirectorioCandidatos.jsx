import React, { useEffect, useMemo, useState } from 'react';
import {
    FiSearch, FiEdit2, FiX, FiUser, FiAlertCircle, FiCheckCircle,
    FiFileText, FiFilter, FiCalendar, FiUsers, FiClock, FiActivity, FiFolder
} from 'react-icons/fi';
import api from '../services/api';
import { SelectorFechaNacimiento } from './SelectorFecha';
import CarpetaPostulante from './CarpetaPostulante';

const FAMILIAS_BASE = ['Operativo', 'Administrativo', 'Jefatura', 'Gerencia', 'TI'];

const RUT_REGEX = /^[0-9]+-[0-9kK]{1}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9\s]{8,15}$/;

const OPCIONES_FECHA = [
    { key: 'TODAS', label: 'Todas' },
    { key: 'HOY', label: 'Hoy' },
    { key: 'SEMANA', label: 'Últimos 7 días' },
    { key: 'MES', label: 'Este mes' }
];

const ESTADOS_POSTULACION = [
    { key: 'NUEVA_POSTULACION', label: 'Nueva Postulación', color: '#38bdf8' },
    { key: 'PENDIENTE', label: 'Pendiente de Revisión', color: '#f59e0b' },
    { key: 'EN_PROCESO', label: 'En Evaluación', color: '#a855f7' },
    { key: 'FINALIZADA', label: 'Finalizada', color: '#10b981' }
];

const COLORES_FALLBACK = {
    Operativo: { bg: '#0284c7', text: '#e0f2fe' },
    Administrativo: { bg: '#d97706', text: '#fef3c7' },
    Jefatura: { bg: '#7c3aed', text: '#ede9fe' },
    Gerencia: { bg: '#059669', text: '#d1fae5' },
    TI: { bg: '#0891b2', text: '#cffafe' }
};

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

const DirectorioCandidatos = ({
    obtenerIniciales,
    solicitudes = [],
    areasDisponibles,
    obtenerColorFamilia,
    soloLectura = false
}) => {
    const [candidatos, setCandidatos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busqueda, setBusqueda] = useState('');
    const [filtroFamilia, setFiltroFamilia] = useState('TODAS');
    const [filtroFecha, setFiltroFecha] = useState('TODAS');
    const [filtroEstado, setFiltroEstado] = useState('TODOS');

    const [carpetaCandidato, setCarpetaCandidato] = useState(null);
    const [editando, setEditando] = useState(null);
    const [erroresEdicion, setErroresEdicion] = useState({});
    const [guardando, setGuardando] = useState(false);
    const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

    const colorFamilia = (fam) => {
        if (typeof obtenerColorFamilia === 'function') return obtenerColorFamilia(fam);
        return COLORES_FALLBACK[fam] || { bg: '#475569', text: '#f1f5f9' };
    };

    const cargarCandidatos = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/candidatos');
            setCandidatos(Array.isArray(data) ? data : []);
        } catch (error) {
            setMensaje({
                tipo: 'error',
                texto: error.response?.data?.message || 'No se pudo cargar el directorio de candidatos.'
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarCandidatos();
    }, []);

    // Cruza cada candidato con su postulación más reciente (para obtener fecha, estado y dictamen)
    const ultimaSolicitudPorCandidato = useMemo(() => {
        const mapa = {};
        if (!Array.isArray(solicitudes)) return mapa;

        solicitudes.forEach(sol => {
            if (!sol?.candidatoId) return;
            const actual = mapa[sol.candidatoId];
            if (!actual) {
                mapa[sol.candidatoId] = sol;
                return;
            }
            const fechaNueva = sol.fechaSolicitud ? new Date(sol.fechaSolicitud).getTime() : 0;
            const fechaActual = actual.fechaSolicitud ? new Date(actual.fechaSolicitud).getTime() : 0;
            if (fechaNueva >= fechaActual) {
                mapa[sol.candidatoId] = sol;
            }
        });
        return mapa;
    }, [solicitudes]);

    const obtenerFechaPostulacion = (cand) =>
        ultimaSolicitudPorCandidato[cand.id]?.fechaSolicitud ||
        cand.fechaRegistro ||
        cand.fechaCreacion ||
        null;

    const obtenerEstadoCandidato = (cand) =>
        ultimaSolicitudPorCandidato[cand.id]?.estado || null;

    const areas = useMemo(() => {
        return Array.from(
            new Set([
                ...(Array.isArray(areasDisponibles) ? areasDisponibles : FAMILIAS_BASE),
                ...candidatos.map(c => c.familiaCargo).filter(Boolean)
            ])
        );
    }, [areasDisponibles, candidatos]);

    const abrirEdicion = (cand) => {
        setMensaje({ tipo: '', texto: '' });
        setErroresEdicion({});
        setEditando({
            id: cand.id,
            nombre: cand.nombre || '',
            rut: cand.rut || '',
            correo: cand.correo || '',
            telefono: cand.telefono || '',
            fechaNacimiento: cand.fechaNacimiento || '',
            familiaCargo: cand.familiaCargo || 'Operativo',
            cargoPostulacion: cand.cargoPostulacion || '',
            urlCv: cand.urlCv || ''
        });
    };

    const actualizarCampoEdicion = (campo, valor) => {
        setEditando(prev => ({ ...prev, [campo]: valor }));
        if (erroresEdicion[campo]) {
            setErroresEdicion(prev => ({ ...prev, [campo]: '' }));
        }
    };

    const validarEdicion = () => {
        const errores = {};
        const rutLimpio = (editando.rut || '').trim();
        const nombreLimpio = (editando.nombre || '').trim();
        const correoLimpio = (editando.correo || '').trim();
        const telefonoLimpio = (editando.telefono || '').trim();
        const cargoLimpio = (editando.cargoPostulacion || '').trim();

        if (!rutLimpio) {
            errores.rut = 'El RUT es obligatorio.';
        } else if (!RUT_REGEX.test(rutLimpio)) {
            errores.rut = 'Formato inválido sin puntos y con guion (Ej: 12345678-9).';
        }

        if (!nombreLimpio) {
            errores.nombre = 'El nombre completo es obligatorio.';
        }

        if (!correoLimpio) {
            errores.correo = 'El correo electrónico es obligatorio.';
        } else if (!EMAIL_REGEX.test(correoLimpio)) {
            errores.correo = 'Ingresa un correo electrónico válido.';
        }

        if (telefonoLimpio && !PHONE_REGEX.test(telefonoLimpio)) {
            errores.telefono = 'Formato inválido (Ej: +56912345678).';
        }

        if (!editando.fechaNacimiento) {
            errores.fechaNacimiento = 'La fecha de nacimiento es obligatoria.';
        }

        if (!editando.familiaCargo) {
            errores.familiaCargo = 'Selecciona una familia de cargo.';
        }

        if (!cargoLimpio) {
            errores.cargoPostulacion = 'El cargo de postulación es obligatorio.';
        }

        setErroresEdicion(errores);
        return Object.keys(errores).length === 0;
    };

    const guardarEdicion = async (e) => {
        e.preventDefault();
        if (!validarEdicion()) {
            return;
        }

        setGuardando(true);
        setMensaje({ tipo: '', texto: '' });

        try {
            await api.put(`/candidatos/${editando.id}`, {
                nombre: editando.nombre.trim(),
                rut: editando.rut.trim(),
                correo: editando.correo.trim(),
                telefono: editando.telefono.trim(),
                fechaNacimiento: editando.fechaNacimiento,
                familiaCargo: editando.familiaCargo,
                cargoPostulacion: editando.cargoPostulacion.trim(),
                urlCv: editando.urlCv
            });
            setEditando(null);
            setErroresEdicion({});
            setMensaje({ tipo: 'ok', texto: 'Datos del candidato actualizados.' });
            await cargarCandidatos();
        } catch (error) {
            setMensaje({
                tipo: 'error',
                texto: error.response?.data?.message || 'No se pudieron actualizar los datos.'
            });
        } finally {
            setGuardando(false);
        }
    };

    const filtrados = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return [...candidatos]
            .filter(c => {
                const coincideTexto =
                    !q ||
                    (c.nombre || '').toLowerCase().includes(q) ||
                    (c.rut || '').toLowerCase().includes(q) ||
                    (c.correo || '').toLowerCase().includes(q) ||
                    (c.cargoPostulacion || '').toLowerCase().includes(q);
                const coincideFamilia =
                    filtroFamilia === 'TODAS' || c.familiaCargo === filtroFamilia;
                const coincideFecha = cumpleRangoFecha(
                    obtenerFechaPostulacion(c),
                    filtroFecha
                );
                const estadoActual = obtenerEstadoCandidato(c);
                const coincideEstado =
                    filtroEstado === 'TODOS' || estadoActual === filtroEstado;

                return coincideTexto && coincideFamilia && coincideFecha && coincideEstado;
            })
            .sort((a, b) => {
                const fa = obtenerFechaPostulacion(a);
                const fb = obtenerFechaPostulacion(b);
                if (fa && fb) return new Date(fb) - new Date(fa);
                if (fb) return 1;
                if (fa) return -1;
                return (b.id || 0) - (a.id || 0);
            });
    }, [candidatos, busqueda, filtroFamilia, filtroFecha, filtroEstado, ultimaSolicitudPorCandidato]);

    const hayFiltrosActivos =
        busqueda.trim() !== '' ||
        filtroFamilia !== 'TODAS' ||
        filtroFecha !== 'TODAS' ||
        filtroEstado !== 'TODOS';

    const limpiarFiltros = () => {
        setBusqueda('');
        setFiltroFamilia('TODAS');
        setFiltroFecha('TODAS');
        setFiltroEstado('TODOS');
    };

    return (
        <main className="overview-container">
            <div className="overview-welcome">
                <div>
                    <h1>Directorio de Candidatos</h1>
                    <p>Base histórica de postulantes registrados con acceso rápido a sus datos de contacto, estado actual, carpeta consolidada y edición.</p>
                </div>
            </div>

            {mensaje.texto && (
                <div className={mensaje.tipo === 'error' ? 'create-error-banner' : 'module-success-banner'}>
                    {mensaje.tipo === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                    <span>{mensaje.texto}</span>
                </div>
            )}

            {/* BARRA DE FILTROS (BUSCADOR + FECHA + ESTADO + ÁREA) */}
            <section className="kanban-filter-toolbar">
                <div className="toolbar-top-row">
                    <div className="board-title-group">
                        <div className="board-icon-badge"><FiUsers /></div>
                        <div>
                            <h2>Postulantes Registrados</h2>
                            <span className="board-subtitle-text">
                                Mostrando <strong>{filtrados.length}</strong> de {candidatos.length} candidatos registrados
                            </span>
                        </div>
                    </div>

                    <div className="kanban-Controls-right">
                        <div className="kanban-search-box">
                            <FiSearch className="search-icon" />
                            <input
                                type="text"
                                placeholder="Buscar por nombre, RUT, correo o cargo..."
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
                    <span className="filter-label-tag"><FiCalendar /> Última postulación:</span>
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

                {/* FILTRO POR ESTADO DE POSTULACIÓN */}
                <div className="filter-pills-row date-filter-row">
                    <span className="filter-label-tag"><FiActivity /> Estado de postulación:</span>

                    <button
                        type="button"
                        className={`area-filter-pill ${filtroEstado === 'TODOS' ? 'active-all' : ''}`}
                        onClick={() => setFiltroEstado('TODOS')}
                    >
                        Todos los estados
                        <span className="pill-counter">{candidatos.length}</span>
                    </button>

                    {ESTADOS_POSTULACION.map(est => {
                        const count = candidatos.filter(c => obtenerEstadoCandidato(c) === est.key).length;
                        const isSelected = filtroEstado === est.key;

                        return (
                            <button
                                key={est.key}
                                type="button"
                                className={`area-filter-pill ${isSelected ? 'active' : ''} ${count === 0 && !isSelected ? 'pill-empty' : ''}`}
                                style={
                                    isSelected
                                        ? { backgroundColor: est.color, color: '#0f172a', borderColor: est.color, fontWeight: 700 }
                                        : {}
                                }
                                onClick={() => setFiltroEstado(isSelected ? 'TODOS' : est.key)}
                            >
                                <span
                                    className="pill-color-dot"
                                    style={{ backgroundColor: isSelected ? '#0f172a' : est.color }}
                                ></span>
                                {est.label}
                                <span className="pill-counter">{count}</span>
                            </button>
                        );
                    })}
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
                        <span className="pill-counter">{candidatos.length}</span>
                    </button>

                    {areas.map(familia => {
                        const count = candidatos.filter(c => c.familiaCargo === familia).length;
                        const famColor = colorFamilia(familia);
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
                {loading ? (
                    <p className="module-empty-msg">Cargando directorio...</p>
                ) : filtrados.length === 0 ? (
                    <p className="module-empty-msg">No se encontraron candidatos con los filtros seleccionados.</p>
                ) : (
                    <div className="table-responsive">
                        <table className="ats-table">
                            <thead>
                                <tr>
                                    <th>Candidato / RUT</th>
                                    <th>Contacto</th>
                                    <th>Fecha Nac.</th>
                                    <th>Cargo / Área</th>
                                    <th>Estado Actual</th>
                                    <th>Últ. Postulación</th>
                                    <th>CV</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtrados.map(cand => {
                                    const famColor = colorFamilia(cand.familiaCargo);
                                    const fechaPost = obtenerFechaPostulacion(cand);
                                    const solReciente = ultimaSolicitudPorCandidato[cand.id];
                                    const estadoInfo = ESTADOS_POSTULACION.find(
                                        e => e.key === solReciente?.estado
                                    );

                                    return (
                                        <tr key={cand.id}>
                                            <td>
                                                <div className="table-candidate-cell">
                                                    <div className="mini-avatar">{obtenerIniciales(cand.nombre)}</div>
                                                    <div>
                                                        <div className="candidate-strong">{cand.nombre}</div>
                                                        <div className="candidate-sub">{cand.rut || 'Sin RUT'}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <div>{cand.correo}</div>
                                                <div className="candidate-sub">{cand.telefono || 'Sin teléfono'}</div>
                                            </td>
                                            <td>{cand.fechaNacimiento || '—'}</td>
                                            <td>
                                                <span
                                                    className="trello-label-pill small"
                                                    style={{ backgroundColor: famColor.bg, color: famColor.text }}
                                                >
                                                    {cand.familiaCargo || 'General'}
                                                </span>
                                                <div className="table-cargo-text">{cand.cargoPostulacion}</div>
                                            </td>
                                            <td>
                                                {estadoInfo ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                                                        <span
                                                            className="stage-badge"
                                                            style={{ borderColor: estadoInfo.color, color: estadoInfo.color }}
                                                        >
                                                            <span className="dot" style={{ backgroundColor: estadoInfo.color }}></span>
                                                            {estadoInfo.label}
                                                        </span>
                                                        {solReciente?.resultadoEvaluacion && (
                                                            <span className="candidate-sub">
                                                                Dictamen: {solReciente.resultadoEvaluacion}
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="no-ia-text">Sin postulación</span>
                                                )}
                                            </td>
                                            <td className="date-cell">
                                                {fechaPost ? (
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                                        <FiClock />
                                                        {new Date(fechaPost).toLocaleDateString('es-CL')}
                                                    </span>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                            <td>
                                                {cand.urlCv ? (
                                                    <span className="trello-badge ia-badge" title={cand.urlCv}>
                                                        <FiFileText /> Adjunto
                                                    </span>
                                                ) : (
                                                    <span className="no-ia-text">Sin CV</span>
                                                )}
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                                    <button
                                                        type="button"
                                                        className="btn-table-view"
                                                        onClick={() => setCarpetaCandidato(cand)}
                                                    >
                                                        <FiFolder /> Ver Carpeta
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-table-view"
                                                        onClick={() => abrirEdicion(cand)}
                                                    >
                                                        <FiEdit2 /> Editar
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {carpetaCandidato && (
                <CarpetaPostulante
                    candidato={carpetaCandidato}
                    solicitudes={solicitudes}
                    obtenerIniciales={obtenerIniciales}
                    obtenerColorFamilia={obtenerColorFamilia}
                    soloLectura={soloLectura}
                    onNotificar={(texto, tipo) =>
                        setMensaje({ tipo: tipo === 'error' ? 'error' : 'ok', texto })
                    }
                    onClose={() => setCarpetaCandidato(null)}
                />
            )}

            {editando && (
                <div className="modal-overlay" onClick={() => setEditando(null)}>
                    <div className="modern-create-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="create-modal-header">
                            <div className="create-header-title">
                                <div className="create-icon-badge"><FiUser /></div>
                                <div>
                                    <h3>Editar Candidato #{editando.id}</h3>
                                    <p>Actualiza los datos personales o el cargo asociado.</p>
                                </div>
                            </div>
                            <button className="trello-modal-close" onClick={() => setEditando(null)}>
                                <FiX />
                            </button>
                        </div>

                        <form onSubmit={guardarEdicion} className="create-modal-form" noValidate>
                            <div className="create-form-grid-2">
                                <div className="create-field">
                                    <label htmlFor="edit-cand-rut">RUT <span>*</span></label>
                                    <input
                                        id="edit-cand-rut"
                                        type="text"
                                        value={editando.rut}
                                        onChange={(e) => actualizarCampoEdicion('rut', e.target.value)}
                                        maxLength={12}
                                        className={erroresEdicion.rut ? 'field-input-error' : ''}
                                        aria-invalid={Boolean(erroresEdicion.rut)}
                                    />
                                    {erroresEdicion.rut && (
                                        <span className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresEdicion.rut}
                                        </span>
                                    )}
                                </div>
                                <div className="create-field">
                                    <label htmlFor="edit-cand-nombre">Nombre Completo <span>*</span></label>
                                    <input
                                        id="edit-cand-nombre"
                                        type="text"
                                        value={editando.nombre}
                                        onChange={(e) => actualizarCampoEdicion('nombre', e.target.value)}
                                        className={erroresEdicion.nombre ? 'field-input-error' : ''}
                                        aria-invalid={Boolean(erroresEdicion.nombre)}
                                    />
                                    {erroresEdicion.nombre && (
                                        <span className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresEdicion.nombre}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="create-form-grid-2">
                                <div className="create-field">
                                    <label htmlFor="edit-cand-correo">Correo Electrónico <span>*</span></label>
                                    <input
                                        id="edit-cand-correo"
                                        type="email"
                                        value={editando.correo}
                                        onChange={(e) => actualizarCampoEdicion('correo', e.target.value)}
                                        className={erroresEdicion.correo ? 'field-input-error' : ''}
                                        aria-invalid={Boolean(erroresEdicion.correo)}
                                    />
                                    {erroresEdicion.correo && (
                                        <span className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresEdicion.correo}
                                        </span>
                                    )}
                                </div>
                                <div className="create-field">
                                    <label htmlFor="edit-cand-telefono">Teléfono</label>
                                    <input
                                        id="edit-cand-telefono"
                                        type="text"
                                        value={editando.telefono}
                                        onChange={(e) => actualizarCampoEdicion('telefono', e.target.value)}
                                        maxLength={15}
                                        className={erroresEdicion.telefono ? 'field-input-error' : ''}
                                        aria-invalid={Boolean(erroresEdicion.telefono)}
                                    />
                                    {erroresEdicion.telefono && (
                                        <span className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresEdicion.telefono}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="create-form-grid-2">
                                <div className="create-field">
                                    <label htmlFor="edit-cand-fecha">Fecha de Nacimiento <span>*</span></label>
                                    <SelectorFechaNacimiento
                                        id="edit-cand-fecha"
                                        value={editando.fechaNacimiento}
                                        theme="dark"
                                        hasError={Boolean(erroresEdicion.fechaNacimiento)}
                                        onChange={(val) => actualizarCampoEdicion('fechaNacimiento', val)}
                                    />
                                    {erroresEdicion.fechaNacimiento && (
                                        <span className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresEdicion.fechaNacimiento}
                                        </span>
                                    )}
                                </div>
                                <div className="create-field">
                                    <label htmlFor="edit-cand-familia">Familia de Cargo <span>*</span></label>
                                    <select
                                        id="edit-cand-familia"
                                        value={editando.familiaCargo}
                                        onChange={(e) => actualizarCampoEdicion('familiaCargo', e.target.value)}
                                        className={erroresEdicion.familiaCargo ? 'field-input-error' : ''}
                                        aria-invalid={Boolean(erroresEdicion.familiaCargo)}
                                    >
                                        {FAMILIAS_BASE.map(fam => (
                                            <option key={fam} value={fam}>{fam}</option>
                                        ))}
                                    </select>
                                    {erroresEdicion.familiaCargo && (
                                        <span className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresEdicion.familiaCargo}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="create-field">
                                <label htmlFor="edit-cand-cargo">Cargo de Postulación <span>*</span></label>
                                <input
                                    id="edit-cand-cargo"
                                    type="text"
                                    value={editando.cargoPostulacion}
                                    onChange={(e) => actualizarCampoEdicion('cargoPostulacion', e.target.value)}
                                    className={erroresEdicion.cargoPostulacion ? 'field-input-error' : ''}
                                    aria-invalid={Boolean(erroresEdicion.cargoPostulacion)}
                                />
                                {erroresEdicion.cargoPostulacion && (
                                    <span className="field-inline-error" role="alert">
                                        <FiAlertCircle /> {erroresEdicion.cargoPostulacion}
                                    </span>
                                )}
                            </div>

                            <div className="create-modal-footer">
                                <button type="button" className="btn-cancelar" onClick={() => setEditando(null)}>
                                    Cancelar
                                </button>
                                <button type="submit" className="btn-guardar-modern" disabled={guardando}>
                                    {guardando ? 'Guardando...' : 'Guardar Cambios'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </main>
    );
};

export default DirectorioCandidatos;