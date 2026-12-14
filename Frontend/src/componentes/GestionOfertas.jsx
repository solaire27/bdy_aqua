import { useEffect, useMemo, useState } from 'react';
import {
    FiBriefcase, FiPlus, FiEdit2, FiTrash2, FiX,
    FiAlertCircle, FiCheckCircle, FiMapPin, FiInfo,
    FiFileText, FiLock, FiGlobe, FiSearch
} from 'react-icons/fi';
import api from '../services/api';

const FAMILIAS = ['Operativo', 'Administrativo', 'Jefatura', 'Gerencia', 'TI'];
const MODALIDADES = ['Presencial', 'Híbrida', 'Remota'];

const ESTADOS_OFERTA = {
    BORRADOR: {
        key: 'BORRADOR',
        label: 'Borrador',
        descripcion: 'Oculta en el portal público mientras se redacta o revisa',
        bg: 'rgba(245, 158, 11, 0.16)',
        color: '#fbbf24',
        border: 'rgba(245, 158, 11, 0.4)'
    },
    PUBLICADA: {
        key: 'PUBLICADA',
        label: 'Publicada',
        descripcion: 'Visible y recibiendo postulaciones en el portal público',
        bg: 'rgba(16, 185, 129, 0.16)',
        color: '#34d399',
        border: 'rgba(16, 185, 129, 0.4)'
    },
    CERRADA: {
        key: 'CERRADA',
        label: 'Cerrada',
        descripcion: 'Vacante finalizada; oculta en el portal conservando historial',
        bg: 'rgba(148, 163, 184, 0.16)',
        color: '#cbd5e1',
        border: 'rgba(148, 163, 184, 0.35)'
    }
};

const estadoInicialForm = {
    tituloCargo: '',
    familiaCargo: 'Operativo',
    descripcion: '',
    cuposDisponibles: 1,
    ubicacion: '',
    modalidad: 'Presencial',
    funcionesPrincipales: '',
    requisitos: '',
    beneficios: '',
    rangoSalarial: '',
    estado: 'PUBLICADA'
};

const GestionOfertas = () => {
    const [ofertas, setOfertas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filtroEstado, setFiltroEstado] = useState('TODAS');
    const [busqueda, setBusqueda] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [editandoId, setEditandoId] = useState(null);
    const [form, setForm] = useState(estadoInicialForm);
    const [erroresForm, setErroresForm] = useState({});
    const [guardando, setGuardando] = useState(false);

    // Modal propio de eliminación + toasts
    const [eliminarModal, setEliminarModal] = useState({ isOpen: false, oferta: null });
    const [eliminando, setEliminando] = useState(false);
    const [toasts, setToasts] = useState([]);

    const mostrarToast = (texto, tipo = 'info') => {
        const id = Date.now() + Math.random();
        setToasts(prev => [...prev, { id, texto, tipo }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, 4200);
    };

    const cerrarToast = (id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    };

    const obtenerEstadoEfectivo = (oferta) => {
        // El estado lo define SOLO el backend (enum EstadoOferta en la columna `estado`)
        const raw = (oferta?.estado || '').toString().trim().toUpperCase();
        return ESTADOS_OFERTA[raw] ? raw : 'BORRADOR';
    };

    const cargarOfertas = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/ofertas');
            setOfertas(Array.isArray(data) ? data : []);
        } catch (error) {
            mostrarToast(
                error.response?.data?.message || 'No se pudieron cargar las ofertas.',
                'error'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarOfertas();
    }, []);

    const conteoEstados = useMemo(() => {
        const base = { TODAS: ofertas.length, BORRADOR: 0, PUBLICADA: 0, CERRADA: 0 };
        ofertas.forEach((of) => {
            const est = obtenerEstadoEfectivo(of);
            if (base[est] !== undefined) base[est] += 1;
        });
        return base;
    }, [ofertas]);

    const ofertasFiltradas = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return ofertas.filter((of) => {
            const est = obtenerEstadoEfectivo(of);
            const coincideEstado = filtroEstado === 'TODAS' || est === filtroEstado;
            const coincideTexto =
                !q ||
                (of.tituloCargo || '').toLowerCase().includes(q) ||
                (of.familiaCargo || '').toLowerCase().includes(q) ||
                (of.ubicacion || '').toLowerCase().includes(q);
            return coincideEstado && coincideTexto;
        });
    }, [ofertas, filtroEstado, busqueda]);

    const abrirCrear = () => {
        setEditandoId(null);
        setForm(estadoInicialForm);
        setErroresForm({});
        setModalOpen(true);
    };

    const abrirEditar = (oferta) => {
        setEditandoId(oferta.id);
        setErroresForm({});
        setForm({
            tituloCargo: oferta.tituloCargo || '',
            familiaCargo: oferta.familiaCargo || 'Operativo',
            descripcion: oferta.descripcion || '',
            cuposDisponibles: oferta.cuposDisponibles ?? 1,
            ubicacion: oferta.ubicacion || '',
            modalidad: oferta.modalidad || 'Presencial',
            funcionesPrincipales: oferta.funcionesPrincipales || '',
            requisitos: oferta.requisitos || '',
            beneficios: oferta.beneficios || '',
            rangoSalarial: oferta.rangoSalarial || '',
            estado: obtenerEstadoEfectivo(oferta)
        });
        setModalOpen(true);
    };

    const actualizarCampo = (campo, valor) => {
        setForm(prev => ({ ...prev, [campo]: valor }));
        if (erroresForm[campo]) {
            setErroresForm(prev => ({ ...prev, [campo]: '' }));
        }
    };

    const validarFormulario = () => {
        const errores = {};
        const tituloLimpio = (form.tituloCargo || '').trim();
        const descripcionLimpia = (form.descripcion || '').trim();
        const cuposNum = Number(form.cuposDisponibles);

        if (!tituloLimpio) {
            errores.tituloCargo = 'El título del cargo es obligatorio.';
        }

        if (!form.estado) {
            errores.estado = 'Selecciona el estado de la oferta.';
        }

        if (!form.familiaCargo) {
            errores.familiaCargo = 'Selecciona una familia de cargo.';
        }

        if (form.cuposDisponibles === '' || form.cuposDisponibles === null || Number.isNaN(cuposNum)) {
            errores.cuposDisponibles = 'Ingresa la cantidad de cupos disponibles.';
        } else if (cuposNum < 0) {
            errores.cuposDisponibles = 'Los cupos disponibles no pueden ser negativos.';
        }

        if (!descripcionLimpia) {
            errores.descripcion = 'La descripción general del cargo es obligatoria.';
        }

        setErroresForm(errores);
        return Object.keys(errores).length === 0;
    };

    const guardarOferta = async (e, estadoOverride = null) => {
        if (e) e.preventDefault();
        if (!validarFormulario()) {
            return;
        }

        setGuardando(true);

        const estadoFinal = estadoOverride || form.estado || 'PUBLICADA';
        const cuposNum = parseInt(form.cuposDisponibles, 10);
        const payload = {
            ...form,
            tituloCargo: form.tituloCargo.trim(),
            ubicacion: form.ubicacion.trim(),
            rangoSalarial: form.rangoSalarial.trim(),
            cuposDisponibles: Number.isNaN(cuposNum) ? 0 : Math.max(0, cuposNum),
            estado: estadoFinal
        };

        try {
            if (editandoId) {
                await api.put(`/ofertas/${editandoId}`, payload);
                mostrarToast(
                    `Oferta actualizada (${ESTADOS_OFERTA[estadoFinal]?.label || estadoFinal}).`,
                    'success'
                );
            } else {
                await api.post('/ofertas', payload);
                mostrarToast(
                    estadoFinal === 'BORRADOR'
                        ? 'Oferta guardada como Borrador (oculta en el portal público).'
                        : estadoFinal === 'CERRADA'
                            ? 'Oferta registrada en estado Cerrada.'
                            : 'Oferta creada y publicada correctamente.',
                    'success'
                );
            }
            setModalOpen(false);
            setErroresForm({});
            await cargarOfertas();
        } catch (error) {
            mostrarToast(
                error.response?.data?.message || 'Error al guardar la oferta.',
                'error'
            );
        } finally {
            setGuardando(false);
        }
    };

    const cambiarEstadoOferta = async (oferta, nuevoEstado) => {
        const estadoActual = obtenerEstadoEfectivo(oferta);
        if (estadoActual === nuevoEstado) return;

        try {
            await api.patch(`/ofertas/${oferta.id}/estado`, null, {
                params: { estado: nuevoEstado }
            });

            const mensajesEstado = {
                BORRADOR: `Oferta "${oferta.tituloCargo}" movida a Borrador.`,
                PUBLICADA: `Oferta "${oferta.tituloCargo}" publicada en el portal público.`,
                CERRADA: `Oferta "${oferta.tituloCargo}" cerrada en el portal.`
            };
            mostrarToast(mensajesEstado[nuevoEstado] || 'Estado de oferta actualizado.', 'info');
            await cargarOfertas();
        } catch (error) {
            mostrarToast(
                error.response?.data?.message || 'No se pudo cambiar el estado de la oferta.',
                'error'
            );
        }
    };

    const confirmarEliminarOferta = async () => {
        const oferta = eliminarModal.oferta;
        if (!oferta) return;
        setEliminando(true);

        try {
            await api.delete(`/ofertas/${oferta.id}`);
            setEliminarModal({ isOpen: false, oferta: null });
            mostrarToast(`Oferta "${oferta.tituloCargo}" eliminada correctamente.`, 'success');
            await cargarOfertas();
        } catch (error) {
            mostrarToast(
                error.response?.data?.message || 'No se pudo eliminar la oferta.',
                'error'
            );
        } finally {
            setEliminando(false);
        }
    };

    const renderIconoEstado = (estadoKey) => {
        if (estadoKey === 'PUBLICADA') return <FiGlobe />;
        if (estadoKey === 'BORRADOR') return <FiFileText />;
        return <FiLock />;
    };

    return (
        <main className="overview-container">
            <div className="overview-welcome">
                <div>
                    <h1>Gestión de Ofertas Laborales</h1>
                    <p>Administra borradores, publicaciones activas y vacantes cerradas del portal público de AquaChile.</p>
                </div>
                <button className="btn-go-board" onClick={abrirCrear}>
                    <FiPlus /> Nueva Oferta
                </button>
            </div>

            {/* BARRA DE FILTRO POR ESTADO Y BÚSQUEDA */}
            <section className="kanban-filter-toolbar" style={{ marginBottom: '18px' }}>
                <div className="toolbar-top-row" style={{ flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {[
                            { key: 'TODAS', label: 'Todas' },
                            { key: 'PUBLICADA', label: 'Publicadas' },
                            { key: 'BORRADOR', label: 'Borradores' },
                            { key: 'CERRADA', label: 'Cerradas' }
                        ].map((tab) => {
                            const activo = filtroEstado === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    className={`area-filter-pill ${activo ? 'active-all' : ''}`}
                                    onClick={() => setFiltroEstado(tab.key)}
                                >
                                    {tab.label}
                                    <span className="pill-counter">{conteoEstados[tab.key] ?? 0}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="kanban-search-box">
                        <FiSearch className="search-icon" />
                        <input
                            type="text"
                            placeholder="Buscar oferta por cargo, área o ubicación..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                        {busqueda && (
                            <button
                                type="button"
                                className="clear-input-btn"
                                onClick={() => setBusqueda('')}
                            >
                                <FiX />
                            </button>
                        )}
                    </div>
                </div>
            </section>

            <section className="recent-candidates-card">
                <div className="recent-header">
                    <h3>Vacantes Registradas ({ofertasFiltradas.length})</h3>
                    <p>Solo las vacantes en estado <strong>Publicada</strong> (con cupos disponibles) se muestran en el portal público.</p>
                </div>

                {loading ? (
                    <p className="module-empty-msg">Cargando ofertas...</p>
                ) : ofertasFiltradas.length === 0 ? (
                    <p className="module-empty-msg">
                        {ofertas.length === 0
                            ? 'No hay ofertas creadas aún. Usa el botón "Nueva Oferta" para crear la primera.'
                            : 'No hay ofertas que coincidan con el filtro seleccionado.'}
                    </p>
                ) : (
                    <div className="table-responsive">
                        <table className="ats-table">
                            <thead>
                                <tr>
                                    <th>Cargo</th>
                                    <th>Área / Familia</th>
                                    <th>Ubicación / Modalidad</th>
                                    <th>Cupos</th>
                                    <th>Estado</th>
                                    <th>Publicación</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ofertasFiltradas.map(oferta => {
                                    const estadoKey = obtenerEstadoEfectivo(oferta);
                                    const cfgEstado = ESTADOS_OFERTA[estadoKey] || ESTADOS_OFERTA.CERRADA;

                                    return (
                                        <tr key={oferta.id}>
                                            <td>
                                                <div className="candidate-strong">{oferta.tituloCargo}</div>
                                                <div className="candidate-sub">
                                                    {oferta.rangoSalarial ? `💰 ${oferta.rangoSalarial} · ` : ''}
                                                    {oferta.descripcion?.length > 60
                                                        ? `${oferta.descripcion.substring(0, 60)}...`
                                                        : oferta.descripcion}
                                                </div>
                                            </td>
                                            <td>
                                                <span className="trello-label-pill small" style={{ backgroundColor: '#0284c7', color: '#e0f2fe' }}>
                                                    {oferta.familiaCargo}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="candidate-strong" style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <FiMapPin /> {oferta.ubicacion || 'Puerto Montt'}
                                                </div>
                                                <div className="candidate-sub">{oferta.modalidad || 'Presencial'}</div>
                                            </td>
                                            <td><strong>{oferta.cuposDisponibles}</strong></td>
                                            <td>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                                                    <span
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '5px',
                                                            padding: '3px 10px',
                                                            borderRadius: '999px',
                                                            fontSize: '12px',
                                                            fontWeight: 700,
                                                            backgroundColor: cfgEstado.bg,
                                                            color: cfgEstado.color,
                                                            border: `1px solid ${cfgEstado.border}`
                                                        }}
                                                        title={cfgEstado.descripcion}
                                                    >
                                                        {renderIconoEstado(estadoKey)}
                                                        {cfgEstado.label}
                                                    </span>

                                                </div>
                                            </td>
                                            <td>
                                                {oferta.fechaPublicacion
                                                    ? new Date(oferta.fechaPublicacion).toLocaleDateString('es-CL')
                                                    : 'Reciente'}
                                            </td>
                                            <td>
                                                <div className="table-action-group">
                                                    {estadoKey === 'BORRADOR' && (
                                                        <button
                                                            type="button"
                                                            className="btn-table-view"
                                                            onClick={() => cambiarEstadoOferta(oferta, 'PUBLICADA')}
                                                        >
                                                            <FiGlobe /> Publicar
                                                        </button>
                                                    )}
                                                    {estadoKey === 'PUBLICADA' && (
                                                        <button
                                                            type="button"
                                                            className="btn-table-view"
                                                            onClick={() => cambiarEstadoOferta(oferta, 'BORRADOR')}
                                                        >
                                                            <FiFileText /> Despublicar
                                                        </button>
                                                    )}
                                                    {estadoKey === 'PUBLICADA' && (
                                                        <button
                                                            type="button"
                                                            className="btn-table-view"
                                                            onClick={() => cambiarEstadoOferta(oferta, 'CERRADA')}
                                                        >
                                                            <FiLock /> Cerrar
                                                        </button>
                                                    )}
                                                    {estadoKey === 'CERRADA' && (
                                                        <button
                                                            type="button"
                                                            className="btn-table-view"
                                                            onClick={() => cambiarEstadoOferta(oferta, 'PUBLICADA')}
                                                        >
                                                            <FiGlobe /> Reabrir
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="btn-table-view"
                                                        onClick={() => abrirEditar(oferta)}
                                                    >
                                                        <FiEdit2 /> Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-table-danger"
                                                        onClick={() => setEliminarModal({ isOpen: true, oferta })}
                                                        title="Eliminar oferta"
                                                    >
                                                        <FiTrash2 />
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

            {/* MODAL CREAR / EDITAR OFERTA */}
            {modalOpen && (
                <div className="modal-overlay" onClick={() => setModalOpen(false)}>
                    <div
                        className="modern-create-modal"
                        style={{ maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="create-modal-header">
                            <div className="create-header-title">
                                <div className="create-icon-badge"><FiBriefcase /></div>
                                <div>
                                    <h3>{editandoId ? 'Editar Oferta Laboral' : 'Nueva Oferta Laboral'}</h3>
                                    <p>Define los detalles de la vacante y su estado de publicación.</p>
                                </div>
                            </div>
                            <button className="trello-modal-close" onClick={() => setModalOpen(false)}>
                                <FiX />
                            </button>
                        </div>

                        <form onSubmit={(e) => guardarOferta(e)} className="create-modal-form" noValidate>
                            <div className="create-form-grid-2">
                                <div className="create-field">
                                    <label htmlFor="oferta-titulo">Título del Cargo <span>*</span></label>
                                    <input
                                        id="oferta-titulo"
                                        type="text"
                                        value={form.tituloCargo}
                                        onChange={(e) => actualizarCampo('tituloCargo', e.target.value)}
                                        placeholder="Ej: Operario de Planta"
                                        className={erroresForm.tituloCargo ? 'field-input-error' : ''}
                                        aria-describedby={erroresForm.tituloCargo ? 'gestionofertas-erroresForm-tituloCargo-error' : undefined}
                                        aria-invalid={Boolean(erroresForm.tituloCargo)}
                                    />
                                    {erroresForm.tituloCargo && (
                                        <span id="gestionofertas-erroresForm-tituloCargo-error" className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresForm.tituloCargo}
                                        </span>
                                    )}
                                </div>
                                <div className="create-field">
                                    <label htmlFor="oferta-estado">Estado de la Oferta <span>*</span></label>
                                    <select
                                        id="oferta-estado"
                                        aria-label="Estado de la Oferta"
                                        value={form.estado}
                                        onChange={(e) => actualizarCampo('estado', e.target.value)}
                                        className={erroresForm.estado ? 'field-input-error' : ''}
                                        aria-describedby={erroresForm.estado ? 'gestionofertas-erroresForm-estado-error' : undefined}
                                        aria-invalid={Boolean(erroresForm.estado)}
                                    >
                                        <option value="BORRADOR">Borrador (Oculta en portal)</option>
                                        <option value="PUBLICADA">Publicada (Visible en portal)</option>
                                        <option value="CERRADA">Cerrada (Sin recepción)</option>
                                    </select>
                                    {erroresForm.estado && (
                                        <span id="gestionofertas-erroresForm-estado-error" className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresForm.estado}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="create-form-grid-2">
                                <div className="create-field">
                                    <label htmlFor="oferta-familia">Familia de Cargo <span>*</span></label>
                                    <select
                                        id="oferta-familia"
                                        value={form.familiaCargo}
                                        onChange={(e) => actualizarCampo('familiaCargo', e.target.value)}
                                        className={erroresForm.familiaCargo ? 'field-input-error' : ''}
                                        aria-describedby={erroresForm.familiaCargo ? 'gestionofertas-erroresForm-familiaCargo-error' : undefined}
                                        aria-invalid={Boolean(erroresForm.familiaCargo)}
                                    >
                                        {FAMILIAS.map(fam => (
                                            <option key={fam} value={fam}>{fam}</option>
                                        ))}
                                    </select>
                                    {erroresForm.familiaCargo && (
                                        <span id="gestionofertas-erroresForm-familiaCargo-error" className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresForm.familiaCargo}
                                        </span>
                                    )}
                                </div>
                                <div className="create-field">
                                    <label htmlFor="oferta-cupos">Cupos Disponibles <span>*</span></label>
                                    <input
                                        id="oferta-cupos"
                                        type="number"
                                        min="0"
                                        value={form.cuposDisponibles}
                                        onChange={(e) => actualizarCampo('cuposDisponibles', e.target.value)}
                                        className={erroresForm.cuposDisponibles ? 'field-input-error' : ''}
                                        aria-describedby={erroresForm.cuposDisponibles ? 'gestionofertas-erroresForm-cuposDisponibles-error' : undefined}
                                        aria-invalid={Boolean(erroresForm.cuposDisponibles)}
                                    />
                                    {erroresForm.cuposDisponibles && (
                                        <span id="gestionofertas-erroresForm-cuposDisponibles-error" className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresForm.cuposDisponibles}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="create-form-grid-2">
                                <div className="create-field">
                                    <label htmlFor="oferta-ubicacion">Ubicación</label>
                                    <input
                                        id="oferta-ubicacion"
                                        type="text"
                                        value={form.ubicacion}
                                        onChange={(e) => actualizarCampo('ubicacion', e.target.value)}
                                        placeholder="Ej: Puerto Montt, Región de Los Lagos"
                                    />
                                </div>
                                <div className="create-field">
                                    <label htmlFor="oferta-modalidad">Modalidad</label>
                                    <select
                                        id="oferta-modalidad"
                                        value={form.modalidad}
                                        onChange={(e) => actualizarCampo('modalidad', e.target.value)}
                                    >
                                        {MODALIDADES.map(mod => (
                                            <option key={mod} value={mod}>{mod}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="create-field">
                                <label htmlFor="oferta-salario">Rango Salarial (Opcional)</label>
                                <input
                                    id="oferta-salario"
                                    type="text"
                                    value={form.rangoSalarial}
                                    onChange={(e) => actualizarCampo('rangoSalarial', e.target.value)}
                                    placeholder="Ej: $750.000 - $900.000 líquido / Acorde al mercado"
                                />
                            </div>

                            <div className="create-field">
                                <label htmlFor="oferta-descripcion">Descripción General <span>*</span></label>
                                <textarea
                                    id="oferta-descripcion"
                                    rows="3"
                                    value={form.descripcion}
                                    onChange={(e) => actualizarCampo('descripcion', e.target.value)}
                                    placeholder="Resumen del rol y propósito del cargo dentro de AquaChile..."
                                    className={erroresForm.descripcion ? 'field-input-error' : ''}
                                    aria-describedby={erroresForm.descripcion ? 'gestionofertas-erroresForm-descripcion-error' : undefined}
                                    aria-invalid={Boolean(erroresForm.descripcion)}
                                />
                                {erroresForm.descripcion && (
                                    <span id="gestionofertas-erroresForm-descripcion-error" className="field-inline-error" role="alert">
                                        <FiAlertCircle /> {erroresForm.descripcion}
                                    </span>
                                )}
                            </div>

                            <div className="create-field">
                                <label htmlFor="oferta-funciones">Funciones Principales</label>
                                <textarea
                                    id="oferta-funciones"
                                    rows="3"
                                    value={form.funcionesPrincipales}
                                    onChange={(e) => actualizarCampo('funcionesPrincipales', e.target.value)}
                                    placeholder="Detalla las responsabilidades diarias del puesto..."
                                />
                            </div>

                            <div className="create-form-grid-2">
                                <div className="create-field">
                                    <label htmlFor="oferta-requisitos">Requisitos</label>
                                    <textarea
                                        id="oferta-requisitos"
                                        rows="3"
                                        value={form.requisitos}
                                        onChange={(e) => actualizarCampo('requisitos', e.target.value)}
                                        placeholder="Formación, experiencia mínima, licencias o certificaciones..."
                                    />
                                </div>
                                <div className="create-field">
                                    <label htmlFor="oferta-beneficios">Beneficios</label>
                                    <textarea
                                        id="oferta-beneficios"
                                        rows="3"
                                        value={form.beneficios}
                                        onChange={(e) => actualizarCampo('beneficios', e.target.value)}
                                        placeholder="Buses de acercamiento, casino, seguro complementario, bonos..."
                                    />
                                </div>
                            </div>

                            <div className="create-modal-footer">
                                <button type="button" className="btn-cancelar" onClick={() => setModalOpen(false)}>
                                    Cancelar
                                </button>
                                {!editandoId && (
                                    <button
                                        type="button"
                                        className="btn-table-view"
                                        disabled={guardando}
                                        onClick={() => guardarOferta(null, 'BORRADOR')}
                                    >
                                        <FiFileText /> Guardar Borrador
                                    </button>
                                )}
                                <button type="submit" className="btn-guardar-modern" disabled={guardando}>
                                    {guardando
                                        ? 'Guardando...'
                                        : editandoId
                                            ? 'Guardar Cambios'
                                            : form.estado === 'BORRADOR'
                                                ? 'Guardar como Borrador'
                                                : form.estado === 'CERRADA'
                                                    ? 'Guardar como Cerrada'
                                                    : 'Publicar Oferta'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL PROPIO CONFIRMAR ELIMINACIÓN DE OFERTA */}
            {eliminarModal.isOpen && eliminarModal.oferta && (
                <div className="modal-overlay" onClick={() => setEliminarModal({ isOpen: false, oferta: null })}>
                    <div className="modal-content" style={{ textAlign: 'center', maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
                        <FiTrash2 style={{ fontSize: '40px', color: '#f87171', marginBottom: '12px' }} />
                        <h3 style={{ marginBottom: '10px', fontSize: '19px' }}>¿Eliminar oferta laboral?</h3>
                        <p style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '24px' }}>
                            Se eliminará definitivamente la vacante <strong>{eliminarModal.oferta.tituloCargo}</strong> del portal de AquaChile.
                        </p>
                        <div className="modal-buttons" style={{ justifyContent: 'center', gap: '14px' }}>
                            <button
                                type="button"
                                className="btn-cancelar"
                                onClick={() => setEliminarModal({ isOpen: false, oferta: null })}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                className="btn-eliminar-confirm"
                                disabled={eliminando}
                                onClick={confirmarEliminarOferta}
                            >
                                {eliminando ? 'Eliminando...' : 'Sí, Eliminar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* NOTIFICACIONES TOAST PROPIAS */}
            <div className="toast-stack">
                {toasts.map(toast => (
                    <div key={toast.id} className={`toast-item toast-${toast.tipo}`}>
                        <span className="toast-icon">
                            {toast.tipo === 'success' ? (
                                <FiCheckCircle />
                            ) : toast.tipo === 'error' ? (
                                <FiAlertCircle />
                            ) : (
                                <FiInfo />
                            )}
                        </span>
                        <span className="toast-text">{toast.texto}</span>
                        <button className="toast-close" onClick={() => cerrarToast(toast.id)}>
                            <FiX />
                        </button>
                    </div>
                ))}
            </div>
        </main>
    );
};

export default GestionOfertas;