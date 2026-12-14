import React, { useEffect, useState } from 'react';
import {
    FiUserPlus, FiShield, FiAlertCircle, FiCheckCircle,
    FiEdit2, FiTrash2, FiX, FiSearch, FiMail, FiUsers
} from 'react-icons/fi';
import api from '../services/api';

const COLOR_ROL = {
    ADMIN: { bg: '#0284c7', text: '#e0f2fe' },
    PSICOLOGO: { bg: '#7c3aed', text: '#ede9fe' },
    ANALISTA: { bg: '#059669', text: '#d1fae5' },
    JEFATURA: { bg: '#d97706', text: '#fef3c7' }
};

const ROLES_VALIDOS = ['PSICOLOGO', 'ANALISTA', 'JEFATURA', 'ADMIN'];

const FORM_INICIAL = {
    nombre: '',
    correo: '',
    password: '',
    rol: 'PSICOLOGO',
    correoNotificacion: ''
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GestionUsuarios = ({ usuarioActual }) => {
    const [usuarios, setUsuarios] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busqueda, setBusqueda] = useState('');

    const [form, setForm] = useState(FORM_INICIAL);
    const [erroresCrear, setErroresCrear] = useState({});
    const [guardando, setGuardando] = useState(false);
    const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

    // Modal Editar
    const [editModal, setEditModal] = useState({ isOpen: false, id: null });
    const [editForm, setEditForm] = useState({ nombre: '', correo: '', rol: 'PSICOLOGO', password: '' });
    const [erroresEditar, setErroresEditar] = useState({});
    const [guardandoEdit, setGuardandoEdit] = useState(false);

    // Modal Eliminar
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, usuario: null });
    const [eliminando, setEliminando] = useState(false);

    const cargarUsuarios = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/usuarios');
            setUsuarios(Array.isArray(data) ? data : []);
        } catch (error) {
            setMensaje({
                tipo: 'error',
                texto: error.response?.data?.message || 'No se pudo cargar el listado de usuarios.'
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarUsuarios();
    }, []);

    const actualizarCampoCrear = (campo, valor) => {
        setForm(prev => ({ ...prev, [campo]: valor }));
        if (erroresCrear[campo]) {
            setErroresCrear(prev => ({ ...prev, [campo]: '' }));
        }
    };

    const actualizarCampoEditar = (campo, valor) => {
        setEditForm(prev => ({ ...prev, [campo]: valor }));
        if (erroresEditar[campo]) {
            setErroresEditar(prev => ({ ...prev, [campo]: '' }));
        }
    };

    const validarCrear = () => {
        const errores = {};
        const nombreLimpio = form.nombre.trim();
        const correoLimpio = form.correo.trim();
        const correoNotifLimpio = form.correoNotificacion.trim();

        if (!nombreLimpio) {
            errores.nombre = 'El nombre completo es obligatorio.';
        } else if (nombreLimpio.length < 3) {
            errores.nombre = 'El nombre debe tener al menos 3 caracteres.';
        }

        if (!correoLimpio) {
            errores.correo = 'El correo de acceso es obligatorio.';
        } else if (!EMAIL_REGEX.test(correoLimpio)) {
            errores.correo = 'Ingresa un correo electrónico válido.';
        }

        if (!form.password) {
            errores.password = 'La contraseña temporal es obligatoria.';
        } else if (form.password.length < 6) {
            errores.password = 'La contraseña debe tener al menos 6 caracteres.';
        }

        if (!ROLES_VALIDOS.includes(form.rol)) {
            errores.rol = 'Selecciona un rol válido.';
        }

        if (correoNotifLimpio && !EMAIL_REGEX.test(correoNotifLimpio)) {
            errores.correoNotificacion = 'Ingresa un correo de notificación válido.';
        }

        setErroresCrear(errores);
        return Object.keys(errores).length === 0;
    };

    const validarEditar = () => {
        const errores = {};
        const nombreLimpio = editForm.nombre.trim();
        const correoLimpio = editForm.correo.trim();
        const passwordLimpia = editForm.password.trim();

        if (!nombreLimpio) {
            errores.nombre = 'El nombre completo es obligatorio.';
        } else if (nombreLimpio.length < 3) {
            errores.nombre = 'El nombre debe tener al menos 3 caracteres.';
        }

        if (!correoLimpio) {
            errores.correo = 'El correo de acceso es obligatorio.';
        } else if (!EMAIL_REGEX.test(correoLimpio)) {
            errores.correo = 'Ingresa un correo electrónico válido.';
        }

        if (!ROLES_VALIDOS.includes(editForm.rol)) {
            errores.rol = 'Selecciona un rol válido.';
        }

        if (passwordLimpia && passwordLimpia.length < 6) {
            errores.password = 'La nueva contraseña debe tener al menos 6 caracteres.';
        }

        setErroresEditar(errores);
        return Object.keys(errores).length === 0;
    };

    const handleCrear = async (e) => {
        e.preventDefault();
        setMensaje({ tipo: '', texto: '' });

        if (!validarCrear()) {
            return;
        }

        setGuardando(true);

        const payload = {
            nombre: form.nombre.trim(),
            correo: form.correo.trim(),
            password: form.password,
            rol: form.rol,
            correoNotificacion: form.correoNotificacion.trim() || null
        };

        try {
            const { data } = await api.post('/usuarios', payload);
            setMensaje({
                tipo: 'ok',
                texto: payload.correoNotificacion
                    ? `Cuenta creada para ${data.nombre} (${data.rol}). Se enviaron las credenciales a ${payload.correoNotificacion}.`
                    : `Cuenta creada para ${data.nombre} (${data.rol}). Ya puede iniciar sesión.`
            });
            setForm(FORM_INICIAL);
            setErroresCrear({});
            await cargarUsuarios();
        } catch (error) {
            setMensaje({
                tipo: 'error',
                texto: error.response?.data?.message || 'No se pudo registrar el usuario. Verifica si el correo ya existe.'
            });
        } finally {
            setGuardando(false);
        }
    };

    const abrirEditar = (u) => {
        setErroresEditar({});
        setEditForm({
            nombre: u.nombre || '',
            correo: u.correo || '',
            rol: u.rol || 'PSICOLOGO',
            password: ''
        });
        setEditModal({ isOpen: true, id: u.id });
    };

    const handleEditarSubmit = async (e) => {
        e.preventDefault();
        setMensaje({ tipo: '', texto: '' });

        if (!validarEditar()) {
            return;
        }

        setGuardandoEdit(true);

        const payload = {
            nombre: editForm.nombre.trim(),
            correo: editForm.correo.trim(),
            rol: editForm.rol,
            password: editForm.password.trim() || null
        };

        try {
            await api.put(`/usuarios/${editModal.id}`, payload);
            setEditModal({ isOpen: false, id: null });
            setErroresEditar({});
            setMensaje({ tipo: 'ok', texto: 'Datos del usuario actualizados correctamente.' });
            await cargarUsuarios();
        } catch (error) {
            setMensaje({
                tipo: 'error',
                texto: error.response?.data?.message || 'No se pudo actualizar el usuario.'
            });
        } finally {
            setGuardandoEdit(false);
        }
    };

    const confirmarEliminar = async () => {
        if (!deleteModal.usuario) return;
        setEliminando(true);
        setMensaje({ tipo: '', texto: '' });

        try {
            await api.delete(`/usuarios/${deleteModal.usuario.id}`);
            setMensaje({
                tipo: 'ok',
                texto: `Usuario "${deleteModal.usuario.nombre}" eliminado correctamente.`
            });
            setDeleteModal({ isOpen: false, usuario: null });
            await cargarUsuarios();
        } catch (error) {
            setMensaje({
                tipo: 'error',
                texto: error.response?.data?.message || 'No se pudo eliminar el usuario.'
            });
        } finally {
            setEliminando(false);
        }
    };

    const usuariosFiltrados = usuarios.filter(u => {
        const q = busqueda.trim().toLowerCase();
        if (!q) return true;
        return (
            (u.nombre || '').toLowerCase().includes(q) ||
            (u.correo || '').toLowerCase().includes(q) ||
            (u.rol || '').toLowerCase().includes(q)
        );
    });

    return (
        <main className="overview-container">
            <div className="overview-welcome">
                <div>
                    <h1>Gestión de Equipo</h1>
                    <p>Administra las cuentas internas de administradores, psicólogos, analistas y jefatura del portal.</p>
                </div>
            </div>

            {mensaje.texto && (
                <div className={mensaje.tipo === 'error' ? 'create-error-banner' : 'module-success-banner'}>
                    {mensaje.tipo === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                    <span>{mensaje.texto}</span>
                </div>
            )}

            <div className="usuarios-layout-grid">
                <section className="recent-candidates-card">
                    <div className="recent-header">
                        <h3><FiUserPlus /> Registrar Nuevo Integrante</h3>
                        <p>Crea la cuenta y, si indicas un correo de notificación, enviaremos las credenciales automáticamente.</p>
                    </div>

                    <form onSubmit={handleCrear} className="create-modal-form" noValidate>
                        <div className="create-field">
                            <label htmlFor="usr-nombre">Nombre Completo <span>*</span></label>
                            <input
                                id="usr-nombre"
                                type="text"
                                value={form.nombre}
                                onChange={(e) => actualizarCampoCrear('nombre', e.target.value)}
                                placeholder="Ej: María Victoria Bustamante"
                                className={erroresCrear.nombre ? 'field-input-error' : ''}
                                aria-describedby={erroresCrear.nombre ? 'gestionusuarios-erroresCrear-nombre-error' : undefined}
                                aria-invalid={Boolean(erroresCrear.nombre)}
                            />
                            {erroresCrear.nombre && (
                                <span id="gestionusuarios-erroresCrear-nombre-error" className="field-inline-error" role="alert">
                                    <FiAlertCircle /> {erroresCrear.nombre}
                                </span>
                            )}
                        </div>

                        <div className="create-field">
                            <label htmlFor="usr-correo">Correo de Acceso (Cuenta) <span>*</span></label>
                            <input
                                id="usr-correo"
                                type="email"
                                value={form.correo}
                                onChange={(e) => actualizarCampoCrear('correo', e.target.value)}
                                placeholder="psicologa@aquachile.cl"
                                className={erroresCrear.correo ? 'field-input-error' : ''}
                                aria-describedby={erroresCrear.correo ? 'gestionusuarios-erroresCrear-correo-error' : undefined}
                                aria-invalid={Boolean(erroresCrear.correo)}
                            />
                            {erroresCrear.correo && (
                                <span id="gestionusuarios-erroresCrear-correo-error" className="field-inline-error" role="alert">
                                    <FiAlertCircle /> {erroresCrear.correo}
                                </span>
                            )}
                        </div>

                        <div className="create-form-grid-2">
                            <div className="create-field">
                                <label htmlFor="usr-password">Contraseña Temporal <span>*</span></label>
                                <input
                                    id="usr-password"
                                    type="password"
                                    value={form.password}
                                    onChange={(e) => actualizarCampoCrear('password', e.target.value)}
                                    placeholder="Mínimo 6 caracteres"
                                    className={erroresCrear.password ? 'field-input-error' : ''}
                                    aria-describedby={erroresCrear.password ? 'gestionusuarios-erroresCrear-password-error' : undefined}
                                    aria-invalid={Boolean(erroresCrear.password)}
                                />
                                {erroresCrear.password && (
                                    <span id="gestionusuarios-erroresCrear-password-error" className="field-inline-error" role="alert">
                                        <FiAlertCircle /> {erroresCrear.password}
                                    </span>
                                )}
                            </div>
                            <div className="create-field">
                                <label htmlFor="usr-rol">Rol en el Sistema <span>*</span></label>
                                <select
                                    id="usr-rol"
                                    value={form.rol}
                                    onChange={(e) => actualizarCampoCrear('rol', e.target.value)}
                                    className={erroresCrear.rol ? 'field-input-error' : ''}
                                    aria-describedby={erroresCrear.rol ? 'gestionusuarios-erroresCrear-rol-error' : undefined}
                                    aria-invalid={Boolean(erroresCrear.rol)}
                                >
                                    <option value="PSICOLOGO">PSICOLOGO</option>
                                    <option value="ANALISTA">ANALISTA</option>
                                    <option value="JEFATURA">JEFATURA</option>
                                    <option value="ADMIN">ADMIN</option>
                                </select>
                                {erroresCrear.rol && (
                                    <span id="gestionusuarios-erroresCrear-rol-error" className="field-inline-error" role="alert">
                                        <FiAlertCircle /> {erroresCrear.rol}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="create-field">
                            <label htmlFor="usr-correo-notif"><FiMail /> Correo para enviar credenciales (Opcional)</label>
                            <input
                                id="usr-correo-notif"
                                type="email"
                                value={form.correoNotificacion}
                                onChange={(e) => actualizarCampoCrear('correoNotificacion', e.target.value)}
                                placeholder="correo.personal@gmail.com"
                                className={erroresCrear.correoNotificacion ? 'field-input-error' : ''}
                                aria-describedby={erroresCrear.correoNotificacion ? 'gestionusuarios-erroresCrear-correoNotificacion-error' : undefined}
                                aria-invalid={Boolean(erroresCrear.correoNotificacion)}
                            />
                            {erroresCrear.correoNotificacion ? (
                                <span className="field-inline-error" role="alert">
                                    <FiAlertCircle /> {erroresCrear.correoNotificacion}
                                </span>
                            ) : (
                                <span className="field-helper-hint">
                                    Se enviará un correo con el usuario y la contraseña temporal a esta dirección.
                                </span>
                            )}
                        </div>

                        <div className="create-modal-footer">
                            <button type="submit" className="btn-guardar-modern" disabled={guardando}>
                                {guardando ? 'Registrando...' : 'Crear Usuario'}
                            </button>
                        </div>
                    </form>
                </section>

                <section className="recent-candidates-card">
                    <div className="recent-header">
                        <h3><FiShield /> Permisos por Rol</h3>
                        <p>Resumen de accesos habilitados en la plataforma.</p>
                    </div>
                    <ul className="roles-info-list">
                        <li><strong>ADMIN:</strong> Control total del sistema, métricas del equipo, ofertas laborales, usuarios y agenda global.</li>
                        <li><strong>PSICOLOGO:</strong> Acepta postulaciones desde la bandeja, gestiona su Kanban personal, agenda sus entrevistas y emite dictámenes.</li>
                        <li><strong>ANALISTA:</strong> Supervisión en modo lectura de métricas globales, tablero Kanban, directorio de candidatos y registro de postulaciones.</li>
                        <li><strong>JEFATURA:</strong> Consulta de métricas y plazos, supervisión del tablero y bitácora en modo solo lectura, sin modificar ni descargar documentos confidenciales.</li>
                    </ul>
                </section>
            </div>

            {/* LISTADO COMPLETO DE USUARIOS REGISTRADOS */}
            <section className="recent-candidates-card" style={{ marginTop: '20px' }}>
                <div className="recent-header recent-header-flex">
                    <div>
                        <h3><FiUsers /> Usuarios Registrados ({usuarios.length})</h3>
                        <p>Edita roles, restablece contraseñas o elimina cuentas inactivas.</p>
                    </div>
                    <div className="kanban-search-box" style={{ minWidth: '260px' }}>
                        <FiSearch className="search-icon" />
                        <input
                            type="text"
                            placeholder="Buscar por nombre, correo o rol..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                        {busqueda && (
                            <button className="clear-input-btn" onClick={() => setBusqueda('')}>
                                <FiX />
                            </button>
                        )}
                    </div>
                </div>

                {loading ? (
                    <p className="module-empty-msg">Cargando cuentas del equipo...</p>
                ) : usuariosFiltrados.length === 0 ? (
                    <p className="module-empty-msg">No se encontraron usuarios con ese criterio.</p>
                ) : (
                    <div className="table-responsive">
                        <table className="ats-table">
                            <thead>
                                <tr>
                                    <th>Nombre</th>
                                    <th>Correo de Acceso</th>
                                    <th>Rol</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {usuariosFiltrados.map(u => {
                                    const esPropio = usuarioActual?.id && Number(usuarioActual.id) === Number(u.id);
                                    const color = COLOR_ROL[u.rol] || { bg: '#475569', text: '#f1f5f9' };

                                    return (
                                        <tr key={u.id}>
                                            <td>
                                                <div className="candidate-strong">
                                                    {u.nombre}{' '}
                                                    {esPropio && <span className="self-user-tag">Tú</span>}
                                                </div>
                                            </td>
                                            <td>{u.correo}</td>
                                            <td>
                                                <span
                                                    className="trello-label-pill small"
                                                    style={{ backgroundColor: color.bg, color: color.text }}
                                                >
                                                    {u.rol}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="table-action-group">
                                                    <button
                                                        type="button"
                                                        className="btn-table-view"
                                                        onClick={() => abrirEditar(u)}
                                                    >
                                                        <FiEdit2 /> Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-table-danger"
                                                        disabled={esPropio}
                                                        title={esPropio ? 'No puedes eliminar tu propia cuenta' : 'Eliminar usuario'}
                                                        onClick={() => setDeleteModal({ isOpen: true, usuario: u })}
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

            {/* MODAL EDITAR USUARIO */}
            {editModal.isOpen && (
                <div className="modal-overlay" onClick={() => setEditModal({ isOpen: false, id: null })}>
                    <div className="modern-create-modal" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
                        <div className="create-modal-header">
                            <div className="create-header-title">
                                <div className="create-icon-badge"><FiEdit2 /></div>
                                <div>
                                    <h3>Editar Usuario</h3>
                                    <p>Actualiza los datos o asigna una nueva contraseña si es necesario.</p>
                                </div>
                            </div>
                            <button className="trello-modal-close" onClick={() => setEditModal({ isOpen: false, id: null })}>
                                <FiX />
                            </button>
                        </div>

                        <form onSubmit={handleEditarSubmit} className="create-modal-form" noValidate>
                            <div className="create-field">
                                <label htmlFor="edit-usr-nombre">Nombre Completo <span>*</span></label>
                                <input
                                    id="edit-usr-nombre"
                                    type="text"
                                    value={editForm.nombre}
                                    onChange={(e) => actualizarCampoEditar('nombre', e.target.value)}
                                    className={erroresEditar.nombre ? 'field-input-error' : ''}
                                    aria-describedby={erroresEditar.nombre ? 'gestionusuarios-erroresEditar-nombre-error' : undefined}
                                    aria-invalid={Boolean(erroresEditar.nombre)}
                                />
                                {erroresEditar.nombre && (
                                    <span id="gestionusuarios-erroresEditar-nombre-error" className="field-inline-error" role="alert">
                                        <FiAlertCircle /> {erroresEditar.nombre}
                                    </span>
                                )}
                            </div>
                            <div className="create-field">
                                <label htmlFor="edit-usr-correo">Correo de Acceso <span>*</span></label>
                                <input
                                    id="edit-usr-correo"
                                    type="email"
                                    value={editForm.correo}
                                    onChange={(e) => actualizarCampoEditar('correo', e.target.value)}
                                    className={erroresEditar.correo ? 'field-input-error' : ''}
                                    aria-describedby={erroresEditar.correo ? 'gestionusuarios-erroresEditar-correo-error' : undefined}
                                    aria-invalid={Boolean(erroresEditar.correo)}
                                />
                                {erroresEditar.correo && (
                                    <span id="gestionusuarios-erroresEditar-correo-error" className="field-inline-error" role="alert">
                                        <FiAlertCircle /> {erroresEditar.correo}
                                    </span>
                                )}
                            </div>
                            <div className="create-form-grid-2">
                                <div className="create-field">
                                    <label htmlFor="edit-usr-rol">Rol <span>*</span></label>
                                    <select
                                        id="edit-usr-rol"
                                        value={editForm.rol}
                                        onChange={(e) => actualizarCampoEditar('rol', e.target.value)}
                                        className={erroresEditar.rol ? 'field-input-error' : ''}
                                        aria-describedby={erroresEditar.rol ? 'gestionusuarios-erroresEditar-rol-error' : undefined}
                                        aria-invalid={Boolean(erroresEditar.rol)}
                                    >
                                        <option value="PSICOLOGO">PSICOLOGO</option>
                                        <option value="ANALISTA">ANALISTA</option>
                                        <option value="JEFATURA">JEFATURA</option>
                                        <option value="ADMIN">ADMIN</option>
                                    </select>
                                    {erroresEditar.rol && (
                                        <span id="gestionusuarios-erroresEditar-rol-error" className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresEditar.rol}
                                        </span>
                                    )}
                                </div>
                                <div className="create-field">
                                    <label htmlFor="edit-usr-password">Nueva Contraseña (Opcional)</label>
                                    <input
                                        id="edit-usr-password"
                                        type="password"
                                        value={editForm.password}
                                        onChange={(e) => actualizarCampoEditar('password', e.target.value)}
                                        placeholder="Dejar vacío para mantener"
                                        className={erroresEditar.password ? 'field-input-error' : ''}
                                        aria-describedby={erroresEditar.password ? 'gestionusuarios-erroresEditar-password-error' : undefined}
                                        aria-invalid={Boolean(erroresEditar.password)}
                                    />
                                    {erroresEditar.password && (
                                        <span id="gestionusuarios-erroresEditar-password-error" className="field-inline-error" role="alert">
                                            <FiAlertCircle /> {erroresEditar.password}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="create-modal-footer">
                                <button
                                    type="button"
                                    className="btn-cancelar"
                                    onClick={() => setEditModal({ isOpen: false, id: null })}
                                >
                                    Cancelar
                                </button>
                                <button type="submit" className="btn-guardar-modern" disabled={guardandoEdit}>
                                    {guardandoEdit ? 'Guardando...' : 'Guardar Cambios'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL CONFIRMAR ELIMINACIÓN DE USUARIO */}
            {deleteModal.isOpen && deleteModal.usuario && (
                <div className="modal-overlay" onClick={() => setDeleteModal({ isOpen: false, usuario: null })}>
                    <div className="modal-content" style={{ textAlign: 'center', maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
                        <FiTrash2 style={{ fontSize: '40px', color: '#f87171', marginBottom: '12px' }} />
                        <h3 style={{ marginBottom: '10px', fontSize: '19px' }}>¿Eliminar usuario?</h3>
                        <p style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '24px' }}>
                            Se eliminará la cuenta de <strong>{deleteModal.usuario.nombre}</strong> ({deleteModal.usuario.correo}). Las postulaciones que tenía asignadas quedarán nuevamente disponibles en la Bandeja sin Asignar.
                        </p>
                        <div className="modal-buttons" style={{ justifyContent: 'center', gap: '14px' }}>
                            <button
                                type="button"
                                className="btn-cancelar"
                                onClick={() => setDeleteModal({ isOpen: false, usuario: null })}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                className="btn-eliminar-confirm"
                                disabled={eliminando}
                                onClick={confirmarEliminar}
                            >
                                {eliminando ? 'Eliminando...' : 'Sí, Eliminar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
};

export default GestionUsuarios;