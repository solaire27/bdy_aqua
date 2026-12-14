import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    FiFolder, FiDownload, FiFileText, FiUser, FiBriefcase,
    FiCheckCircle, FiClock, FiCpu, FiMessageSquare, FiX,
    FiExternalLink, FiPrinter, FiCalendar, FiCreditCard,
    FiMail, FiPhone, FiAward, FiAlertCircle, FiLock, FiUpload, FiPaperclip
} from 'react-icons/fi';
import api from '../services/api';
import { analizarEstadoIa, parsearAnalisisIa } from '../utils/iaHelper';

const ESTADOS_LABEL = {
    NUEVA_POSTULACION: { titulo: 'Nueva Postulación', color: '#38bdf8' },
    PENDIENTE: { titulo: 'Pendiente de Revisión', color: '#f59e0b' },
    EN_PROCESO: { titulo: 'En Evaluación Psicológica', color: '#a855f7' },
    FINALIZADA: { titulo: 'Finalizada', color: '#10b981' }
};

const COLORES_FAMILIA_FALLBACK = {
    Operativo: { bg: '#0284c7', text: '#e0f2fe' },
    Administrativo: { bg: '#d97706', text: '#fef3c7' },
    Jefatura: { bg: '#7c3aed', text: '#ede9fe' },
    Gerencia: { bg: '#059669', text: '#d1fae5' },
    TI: { bg: '#0891b2', text: '#cffafe' }
};

const escaparHtml = (texto) => {
    if (!texto) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
};

// Carpeta privada en el backend: GET/POST /api/solicitudes/{id}/carpeta[/cv|/informe|/anotaciones]
const MAX_MB_CARPETA = 10;
const ARCHIVOS_CARPETA = {
    CV: { ruta: 'cv', titulo: 'Currículum (CV)', subible: false },
    INFORME: { ruta: 'informe', titulo: 'Informe psicolaboral', subible: true, extensiones: ['pdf', 'docx'] },
    ANOTACIONES: { ruta: 'anotaciones', titulo: 'Anotaciones / transcripción', subible: true, extensiones: ['pdf', 'docx', 'txt'] }
};

const leerRolSesion = () => {
    try {
        return JSON.parse(localStorage.getItem('usuario') || '{}')?.rol || '';
    } catch {
        return '';
    }
};

const mensajeErrorCarpeta = (error, porDefecto) => {
    if (error?.response?.status === 413) return `El archivo supera el máximo de ${MAX_MB_CARPETA} MB.`;
    if (error?.response?.status === 403) return 'Tu rol no tiene permiso para esta acción.';
    return error?.response?.data?.message || porDefecto;
};

// El backend entrega fechaNacimiento como LocalDate "AAAA-MM-DD". Se arma a mano para
// que no se corra un día por la zona horaria (new Date('1995-05-15') es UTC).
const formatearFechaNacimiento = (valor) => {
    if (!valor) return '';
    const partes = String(valor).slice(0, 10).split('-');
    if (partes.length !== 3) return String(valor);
    const [anio, mes, dia] = partes;
    return `${dia}-${mes}-${anio}`;
};

const inicialesFallback = (nombre) => {
    if (!nombre) return 'AC';
    const partes = nombre.trim().split(' ');
    if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
};

const CarpetaPostulante = ({
    candidato,
    solicitudActual,
    solicitudes = [],
    obtenerIniciales,
    obtenerColorFamilia,
    soloLectura = false,
    rol,
    onNotificar,
    onClose
}) => {
    const rolSesion = rol || leerRolSesion();
    const veCarpeta = rolSesion !== 'JEFATURA';
    const puedeSubir = rolSesion === 'ADMIN' || rolSesion === 'PSICOLOGO';
    const veAnotaciones = rolSesion === 'ADMIN' || rolSesion === 'PSICOLOGO';

    const [abriendoCvId, setAbriendoCvId] = useState(null);
    const [carpeta, setCarpeta] = useState(null);
    const [errorCarpeta, setErrorCarpeta] = useState('');
    const [archivosElegidos, setArchivosElegidos] = useState({ INFORME: null, ANOTACIONES: null });
    const [erroresArchivo, setErroresArchivo] = useState({ INFORME: '', ANOTACIONES: '' });
    const [autorizacionTranscripcion, setAutorizacionTranscripcion] = useState(false);
    const [subiendo, setSubiendo] = useState('');
    const [descargando, setDescargando] = useState('');
    const [bitacoraHistorial, setBitacoraHistorial] = useState([]);
    const [avisoLocal, setAvisoLocal] = useState({ tipo: '', texto: '' });

    const notificar = (texto, tipo = 'info') => {
        setAvisoLocal({ tipo, texto });
        if (typeof onNotificar === 'function') {
            onNotificar(texto, tipo);
        }
    };

    const getIniciales = typeof obtenerIniciales === 'function' ? obtenerIniciales : inicialesFallback;
    const getColorFamilia = (fam) =>
        typeof obtenerColorFamilia === 'function'
            ? obtenerColorFamilia(fam)
            : COLORES_FAMILIA_FALLBACK[fam] || { bg: '#475569', text: '#f1f5f9' };

    // Filtra todas las postulaciones asociadas a este postulante
    const historialSolicitudes = useMemo(() => {
        const lista = Array.isArray(solicitudes) ? solicitudes : [];
        const candId = candidato?.id ?? solicitudActual?.candidatoId;
        const rutRef = (candidato?.rut || solicitudActual?.rutCandidato || '').trim().toLowerCase();
        const nombreRef = (candidato?.nombre || solicitudActual?.nombreCandidato || '').trim().toLowerCase();

        const coincidencias = lista.filter((sol) => {
            if (candId && sol?.candidatoId && Number(sol.candidatoId) === Number(candId)) {
                return true;
            }
            if (rutRef && sol?.rutCandidato && sol.rutCandidato.trim().toLowerCase() === rutRef) {
                return true;
            }
            if (!candId && !rutRef && nombreRef && (sol?.nombreCandidato || '').trim().toLowerCase() === nombreRef) {
                return true;
            }
            return false;
        });

        if (solicitudActual && !coincidencias.some((s) => Number(s.id) === Number(solicitudActual.id))) {
            coincidencias.push(solicitudActual);
        }

        return coincidencias.sort(
            (a, b) => new Date(b.fechaSolicitud || 0) - new Date(a.fechaSolicitud || 0)
        );
    }, [solicitudes, candidato, solicitudActual]);

    const solicitudPrincipal = solicitudActual || historialSolicitudes[0] || null;

    // Desde la Bandeja/Mis Casos la carpeta se abre solo con la solicitud, y
    // SolicitudResponseDTO no trae correo, teléfono ni fecha de nacimiento.
    // Esos datos viven en la tabla candidato: se piden a GET /api/candidatos/{id}.
    const candidatoIdPerfil = candidato?.id ?? solicitudPrincipal?.candidatoId ?? null;
    const faltanDatosContacto = !candidato?.correo || !candidato?.telefono || !candidato?.fechaNacimiento;
    const [candidatoBackend, setCandidatoBackend] = useState(null);

    useEffect(() => {
        if (!candidatoIdPerfil || !faltanDatosContacto) return undefined;
        let activo = true;

        api.get(`/candidatos/${candidatoIdPerfil}`)
            .then((res) => {
                if (activo && res?.data) setCandidatoBackend(res.data);
            })
            .catch(() => {
                // Sin permiso o candidato inexistente: se mantiene "No registrado".
                if (activo) setCandidatoBackend(null);
            });

        return () => {
            activo = false;
        };
    }, [candidatoIdPerfil, faltanDatosContacto]);

    const perfil = useMemo(() => {
        const datos = { ...(candidatoBackend || {}), ...(candidato || {}) };
        const elegir = (...valores) => valores.find((v) => v !== null && v !== undefined && String(v).trim() !== '');
        return {
            id: candidatoIdPerfil,
            nombre: elegir(datos.nombre, solicitudPrincipal?.nombreCandidato) || 'Postulante',
            rut: elegir(datos.rut, solicitudPrincipal?.rutCandidato) || 'No registrado',
            correo: elegir(datos.correo, candidatoBackend?.correo, solicitudPrincipal?.correoCandidato) || 'No registrado',
            telefono: elegir(datos.telefono, candidatoBackend?.telefono, solicitudPrincipal?.telefonoCandidato) || 'No registrado',
            fechaNacimiento:
                formatearFechaNacimiento(elegir(datos.fechaNacimiento, candidatoBackend?.fechaNacimiento)) || 'No registrada',
            familiaCargo: elegir(datos.familiaCargo, solicitudPrincipal?.familiaCargo) || 'General',
            cargoPostulacion: elegir(datos.cargoPostulacion, solicitudPrincipal?.cargo) || 'Sin cargo especificado',
            urlCv: elegir(datos.urlCv, solicitudPrincipal?.urlCv) || ''
        };
    }, [candidato, candidatoBackend, candidatoIdPerfil, solicitudPrincipal]);

    useEffect(() => {
        if (!solicitudPrincipal?.id) return;
        let activo = true;

        api.get(`/solicitudes/${solicitudPrincipal.id}/bitacora`)
            .then((res) => {
                if (!activo) return;
                setBitacoraHistorial(Array.isArray(res?.data) ? res.data : []);
            })
            .catch(() => {
                if (activo) setBitacoraHistorial([]);
            });

        return () => {
            activo = false;
        };
    }, [solicitudPrincipal?.id]);

    const idCarpeta = solicitudPrincipal?.id;

    const cargarCarpeta = useCallback(async () => {
        const { data } = await api.get(`/solicitudes/${idCarpeta}/carpeta`);
        return data;
    }, [idCarpeta]);

    useEffect(() => {
        if (!veCarpeta || !idCarpeta) return undefined;
        let activo = true;
        cargarCarpeta()
            .then((data) => {
                if (!activo) return;
                setCarpeta(data);
                setErrorCarpeta('');
            })
            .catch((error) => {
                if (activo) setErrorCarpeta(mensajeErrorCarpeta(error, 'No fue posible cargar la carpeta del postulante.'));
            });
        return () => {
            activo = false;
        };
    }, [veCarpeta, idCarpeta, cargarCarpeta]);

    const elegirArchivo = (tipo, archivo) => {
        let errorCampo = '';
        if (archivo) {
            const extension = (archivo.name.split('.').pop() || '').toLowerCase();
            const permitidas = ARCHIVOS_CARPETA[tipo].extensiones;
            if (!permitidas.includes(extension)) {
                errorCampo = `Formato no permitido. Usa ${permitidas.map(e => e.toUpperCase()).join(', ')}.`;
            } else if (archivo.size > MAX_MB_CARPETA * 1024 * 1024) {
                errorCampo = `El archivo supera el máximo de ${MAX_MB_CARPETA} MB.`;
            }
        }
        setArchivosElegidos((prev) => ({ ...prev, [tipo]: errorCampo ? null : archivo }));
        setErroresArchivo((prev) => ({ ...prev, [tipo]: errorCampo }));
    };

    const subirArchivo = async (tipo) => {
        const archivo = archivosElegidos[tipo];
        if (!archivo) {
            setErroresArchivo((prev) => ({ ...prev, [tipo]: 'Selecciona un archivo.' }));
            return;
        }
        if (tipo === 'ANOTACIONES' && !autorizacionTranscripcion) {
            setErroresArchivo((prev) => ({ ...prev, ANOTACIONES: 'Debes marcar la autorización del postulante.' }));
            return;
        }
        const fd = new FormData();
        fd.append('archivo', archivo);
        if (tipo === 'ANOTACIONES') fd.append('autorizacionTranscripcion', 'true');

        setSubiendo(tipo);
        try {
            // multipart explícito: la instancia de axios usa application/json por defecto
            await api.post(`/solicitudes/${idCarpeta}/carpeta/${ARCHIVOS_CARPETA[tipo].ruta}`, fd, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setArchivosElegidos((prev) => ({ ...prev, [tipo]: null }));
            setErroresArchivo((prev) => ({ ...prev, [tipo]: '' }));
            notificar(`${ARCHIVOS_CARPETA[tipo].titulo} subido correctamente.`, 'success');
            setCarpeta(await cargarCarpeta());
        } catch (error) {
            const texto = mensajeErrorCarpeta(error, 'No fue posible subir el archivo.');
            setErroresArchivo((prev) => ({ ...prev, [tipo]: texto }));
            notificar(texto, 'error');
        } finally {
            setSubiendo('');
        }
    };

    const descargarArchivo = async (archivo) => {
        const config = ARCHIVOS_CARPETA[archivo.tipo];
        if (!config) return;
        setDescargando(archivo.tipo);
        try {
            const response = await api.get(`/solicitudes/${idCarpeta}/carpeta/${config.ruta}`, {
                responseType: 'blob'
            });
            descargarBlob(new Blob([response.data]), archivo.nombre || `${config.ruta}_SOL-${idCarpeta}`);
        } catch (error) {
            notificar(mensajeErrorCarpeta(error, 'No fue posible descargar el archivo.'), 'error');
        } finally {
            setDescargando('');
        }
    };

    const abrirCvPdf = async (solId) => {
        if (!solId) return;
        setAbriendoCvId(solId);
        try {
            const response = await api.get(`/solicitudes/${solId}/cv`, {
                responseType: 'blob'
            });
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            window.open(url, '_blank', 'noopener,noreferrer');
            setTimeout(() => window.URL.revokeObjectURL(url), 60000);
        } catch (error) {
            notificar(
                error?.response?.data?.message || 'No se pudo abrir el CV adjunto en PDF.',
                'error'
            );
        } finally {
            setAbriendoCvId(null);
        }
    };

    const construirHtmlExpediente = () => {
        const fechaHoy = new Date().toLocaleDateString('es-CL', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });

        const bloquesPostulaciones = historialSolicitudes.length
            ? historialSolicitudes
                  .map((sol) => {
                      const etapa = ESTADOS_LABEL[sol.estado]?.titulo || sol.estado;
                      const fechaSol = sol.fechaSolicitud
                          ? new Date(sol.fechaSolicitud).toLocaleDateString('es-CL')
                          : 'Reciente';
                      const parsedIa = parsearAnalisisIa(sol.recomendacionIa);

                      return `
                        <div class="post-card">
                            <div class="post-head">
                                <strong>#SOL-${escaparHtml(sol.id)} — ${escaparHtml(sol.cargo)} (${escaparHtml(sol.familiaCargo || 'General')})</strong>
                                <span class="badge">${escaparHtml(etapa)}</span>
                            </div>
                            <p class="meta">Fecha postulación: ${escaparHtml(fechaSol)} · Responsable: ${escaparHtml(sol.nombreResponsable || 'Sin asignar')}</p>
                            <div class="subbox">
                                <strong>Dictamen Psicolaboral:</strong> ${escaparHtml(sol.resultadoEvaluacion || 'Pendiente')}<br/>
                                ${escaparHtml(sol.observacionEvaluacion || 'Sin observaciones finales registradas.')}
                            </div>
                            <div class="subbox">
                                <strong>Análisis de CV con IA:</strong><br/>
                                ${escaparHtml(parsedIa.resumen || sol.recomendacionIa || 'Sin análisis de IA.')}
                            </div>
                        </div>
                      `;
                  })
                  .join('')
            : '<p>Sin postulaciones registradas.</p>';

        const bloqueBitacora = bitacoraHistorial.length
            ? bitacoraHistorial
                  .map(
                      (b) => `
                        <li>
                            <strong>[${escaparHtml(b.tipoEvento || 'EVENTO')}]</strong>
                            ${escaparHtml(b.observacion || '')}
                            <em>(${escaparHtml(b.nombreUsuario || 'Sistema')})</em>
                        </li>
                      `
                  )
                  .join('')
            : '<li>Sin eventos en la bitácora.</li>';

        return `<!doctype html>
<html lang="es">
<head>
    <meta charset="UTF-8" />
    <title>Carpeta del Postulante - ${escaparHtml(perfil.nombre)}</title>
    <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 36px; line-height: 1.55; }
        .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #0284c7; padding-bottom: 14px; margin-bottom: 22px; }
        .brand { font-size: 21px; font-weight: 800; color: #0284c7; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin-bottom: 20px; }
        .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
        .val { font-size: 14px; font-weight: 600; }
        h2 { font-size: 15px; text-transform: uppercase; color: #0284c7; border-bottom: 1px solid #e2e8f0; padding-bottom: 5px; margin-top: 22px; }
        .post-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin-bottom: 12px; background: #ffffff; }
        .post-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
        .badge { background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
        .meta { font-size: 12px; color: #475569; margin: 0 0 8px 0; }
        .subbox { background: #f8fafc; border-radius: 6px; padding: 8px 10px; font-size: 13px; margin-top: 6px; white-space: pre-line; }
    </style>
</head>
<body>
    <div class="header">
        <div class="brand">AquaChile — Carpeta Consolidada del Postulante</div>
        <div>Emitido el ${escaparHtml(fechaHoy)}</div>
    </div>
    <h1>${escaparHtml(perfil.nombre)}</h1>
    <div class="grid">
        <div><div class="label">RUT</div><div class="val">${escaparHtml(perfil.rut)}</div></div>
        <div><div class="label">Correo</div><div class="val">${escaparHtml(perfil.correo)}</div></div>
        <div><div class="label">Teléfono</div><div class="val">${escaparHtml(perfil.telefono)}</div></div>
        <div><div class="label">Fecha de Nacimiento</div><div class="val">${escaparHtml(perfil.fechaNacimiento)}</div></div>
        <div><div class="label">Área Principal</div><div class="val">${escaparHtml(perfil.familiaCargo)}</div></div>
        <div><div class="label">Cargo</div><div class="val">${escaparHtml(perfil.cargoPostulacion)}</div></div>
    </div>
    <h2>Historial de Postulaciones y Dictámenes (${historialSolicitudes.length})</h2>
    ${bloquesPostulaciones}
    <h2>Bitácora y Comunicaciones</h2>
    <ul>${bloqueBitacora}</ul>
</body>
</html>`;
    };

    const descargarBlob = (blob, filename) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => window.URL.revokeObjectURL(url), 60000);
    };

    const handleImprimirCarpeta = () => {
        const ventana = window.open('', '_blank', 'width=900,height=920');
        if (!ventana) {
            notificar('Permite las ventanas emergentes para exportar la carpeta a PDF.', 'error');
            return;
        }
        ventana.document.write(construirHtmlExpediente());
        ventana.document.close();
        ventana.focus();
        setTimeout(() => ventana.print(), 300);
    };

    const famColor = getColorFamilia(perfil.familiaCargo);

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div
                className="trello-detail-modal"
                style={{ maxWidth: '940px' }}
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    className="trello-modal-close"
                    aria-label="Cerrar carpeta"
                    onClick={onClose}
                >
                    <FiX />
                </button>

                {/* CABECERA */}
                <div className="trello-modal-header">
                    <div className="modal-avatar-large">{getIniciales(perfil.nombre)}</div>
                    <div>
                        <div className="modal-title-row">
                            <h2>{perfil.nombre}</h2>
                            <span className="modal-id-tag">
                                <FiFolder style={{ marginRight: '4px', verticalAlign: '-2px' }} />
                                Carpeta del Postulante
                            </span>
                            <span
                                className="trello-label-pill small"
                                style={{ backgroundColor: famColor.bg, color: famColor.text }}
                            >
                                {perfil.familiaCargo}
                            </span>
                        </div>
                        <p className="modal-subtitle-list">
                            Cargo principal: <strong>{perfil.cargoPostulacion}</strong> ·{' '}
                            {historialSolicitudes.length}{' '}
                            {historialSolicitudes.length === 1
                                ? 'postulación registrada'
                                : 'postulaciones registradas'}
                        </p>
                    </div>
                </div>

                {avisoLocal.texto && (
                    <div
                        className={
                            avisoLocal.tipo === 'error'
                                ? 'create-error-banner'
                                : 'module-success-banner'
                        }
                        style={{ margin: '0 24px 12px 24px' }}
                    >
                        {avisoLocal.tipo === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                        <span>{avisoLocal.texto}</span>
                    </div>
                )}

                <div className="trello-modal-body">
                    {/* COLUMNA PRINCIPAL */}
                    <div className="trello-modal-main">
                        {/* DATOS PERSONALES CONSOLIDADOS */}
                        <div className="trello-section-block">
                            <div className="section-block-title">
                                <FiUser />
                                <h4>Antecedentes Personales y Contacto</h4>
                            </div>

                            <div className="trello-meta-row">
                                <div className="meta-item">
                                    <span className="meta-label">RUT</span>
                                    <span className="meta-val">
                                        <FiCreditCard /> {perfil.rut}
                                    </span>
                                </div>
                                <div className="meta-item">
                                    <span className="meta-label">Correo</span>
                                    <span className="meta-val">
                                        <FiMail /> {perfil.correo}
                                    </span>
                                </div>
                                <div className="meta-item">
                                    <span className="meta-label">Teléfono</span>
                                    <span className="meta-val">
                                        <FiPhone /> {perfil.telefono}
                                    </span>
                                </div>
                                <div className="meta-item">
                                    <span className="meta-label">Fecha Nacimiento</span>
                                    <span className="meta-val">
                                        <FiCalendar /> {perfil.fechaNacimiento}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* HISTORIAL DE POSTULACIONES Y DICTÁMENES */}
                        <div className="trello-section-block">
                            <div className="section-block-title">
                                <FiBriefcase />
                                <h4>
                                    Historial de Postulaciones y Evaluaciones ({historialSolicitudes.length})
                                </h4>
                            </div>

                            {historialSolicitudes.length === 0 ? (
                                <div className="eval-pending-box">
                                    <p>Este candidato aún no tiene solicitudes de evaluación asociadas.</p>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {historialSolicitudes.map((sol) => {
                                        const estInfo = ESTADOS_LABEL[sol.estado] || {
                                            titulo: sol.estado,
                                            color: '#94a3b8'
                                        };
                                        const infoIa = analizarEstadoIa(sol.recomendacionIa);
                                        const parsedIa = parsearAnalisisIa(sol.recomendacionIa);

                                        return (
                                            <div
                                                key={sol.id}
                                                className="eval-result-card"
                                                style={{
                                                    border: '1px solid rgba(148, 163, 184, 0.2)',
                                                    borderRadius: '10px',
                                                    padding: '14px'
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        flexWrap: 'wrap',
                                                        gap: '8px',
                                                        marginBottom: '8px'
                                                    }}
                                                >
                                                    <div>
                                                        <strong>
                                                            #SOL-{sol.id} · {sol.cargo}
                                                        </strong>
                                                        <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                                                            <FiClock style={{ verticalAlign: '-2px' }} />{' '}
                                                            {sol.fechaSolicitud
                                                                ? new Date(sol.fechaSolicitud).toLocaleDateString('es-CL')
                                                                : 'Reciente'}{' '}
                                                            · Evaluador: {sol.nombreResponsable || 'Sin asignar'}
                                                        </div>
                                                    </div>

                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        {infoIa.puntaje !== null && (
                                                            <span className="trello-badge ia-score-badge">
                                                                IA: {infoIa.puntaje}/10
                                                            </span>
                                                        )}
                                                        <span
                                                            className="stage-badge"
                                                            style={{
                                                                borderColor: estInfo.color,
                                                                color: estInfo.color
                                                            }}
                                                        >
                                                            <span
                                                                className="dot"
                                                                style={{ backgroundColor: estInfo.color }}
                                                            ></span>
                                                            {estInfo.titulo}
                                                        </span>
                                                    </div>
                                                </div>

                                                {sol.resultadoEvaluacion && (
                                                    <div
                                                        style={{
                                                            backgroundColor: 'rgba(16, 185, 129, 0.1)',
                                                            border: '1px solid rgba(16, 185, 129, 0.3)',
                                                            borderRadius: '8px',
                                                            padding: '8px 10px',
                                                            marginBottom: '8px',
                                                            fontSize: '13px'
                                                        }}
                                                    >
                                                        <FiAward style={{ color: '#34d399', marginRight: '5px' }} />
                                                        <strong>Dictamen: {sol.resultadoEvaluacion}</strong>
                                                        {sol.observacionEvaluacion && (
                                                            <p style={{ margin: '4px 0 0 0', color: '#e2e8f0' }}>
                                                                {sol.observacionEvaluacion}
                                                            </p>
                                                        )}
                                                    </div>
                                                )}

                                                {parsedIa.resumen && (
                                                    <div style={{ fontSize: '12.5px', color: '#cbd5e1', marginTop: '6px' }}>
                                                        <FiCpu style={{ color: '#38bdf8', marginRight: '5px' }} />
                                                        <strong>Síntesis IA:</strong> {parsedIa.resumen}
                                                    </div>
                                                )}

                                                {!soloLectura && sol.urlCv && (
                                                    <div style={{ marginTop: '10px' }}>
                                                        <button
                                                            type="button"
                                                            className="btn-table-view"
                                                            disabled={abriendoCvId === sol.id}
                                                            onClick={() => abrirCvPdf(sol.id)}
                                                        >
                                                            <FiExternalLink />{' '}
                                                            {abriendoCvId === sol.id
                                                                ? 'Abriendo CV...'
                                                                : `Ver CV de #SOL-${sol.id}`}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* ARCHIVOS DE LA CARPETA PRIVADA (CV, informe y anotaciones) — JEFATURA no la ve */}
                        {veCarpeta && idCarpeta && (
                            <div className="trello-section-block" data-testid="seccion-carpeta">
                                <div className="section-block-title">
                                    <FiFolder />
                                    <h4>Archivos de la carpeta (#SOL-{idCarpeta})</h4>
                                </div>

                                {errorCarpeta && (
                                    <div className="create-error-banner" role="alert">
                                        <FiAlertCircle /> <span>{errorCarpeta}</span>
                                    </div>
                                )}

                                {!carpeta && !errorCarpeta && (
                                    <div className="description-box">Cargando carpeta...</div>
                                )}

                                {carpeta && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {(carpeta.archivos || [])
                                            .filter((archivo) => archivo.tipo !== 'ANOTACIONES' || veAnotaciones)
                                            .map((archivo) => {
                                                const config = ARCHIVOS_CARPETA[archivo.tipo] || { titulo: archivo.tipo };
                                                const inputId = `carpeta-${archivo.tipo.toLowerCase()}`;
                                                const errorCampo = erroresArchivo[archivo.tipo];
                                                const esAnotaciones = archivo.tipo === 'ANOTACIONES';
                                                return (
                                                    <div
                                                        key={archivo.tipo}
                                                        className="description-box"
                                                        data-testid={`archivo-${archivo.tipo}`}
                                                    >
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                            <div>
                                                                <strong>{config.titulo}</strong>
                                                                <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                                                                    {archivo.disponible ? `Disponible · ${archivo.nombre}` : 'Sin subir'}
                                                                </div>
                                                            </div>
                                                            {archivo.disponible && (
                                                                <button
                                                                    type="button"
                                                                    className="btn-table-view"
                                                                    disabled={descargando === archivo.tipo}
                                                                    onClick={() => descargarArchivo(archivo)}
                                                                >
                                                                    <FiDownload />{' '}
                                                                    {descargando === archivo.tipo ? 'Descargando...' : `Descargar ${config.titulo}`}
                                                                </button>
                                                            )}
                                                        </div>

                                                        {puedeSubir && config.subible && (
                                                            <div style={{ marginTop: '10px' }}>
                                                                <label htmlFor={inputId} style={{ fontSize: '12px', color: '#cbd5e1' }}>
                                                                    {esAnotaciones
                                                                        ? `Archivo de anotaciones (PDF, DOCX o TXT, máx. ${MAX_MB_CARPETA} MB)`
                                                                        : `Archivo del informe (PDF o DOCX, máx. ${MAX_MB_CARPETA} MB)`}
                                                                </label>
                                                                <input
                                                                    id={inputId}
                                                                    type="file"
                                                                    accept={config.extensiones.map((e) => `.${e}`).join(',')}
                                                                    aria-invalid={Boolean(errorCampo)}
                                                                    aria-describedby={errorCampo ? `${inputId}-error` : undefined}
                                                                    onChange={(e) => elegirArchivo(archivo.tipo, e.target.files?.[0] || null)}
                                                                    className="carpeta-file-input"
                                                                />
                                                                <div className={`carpeta-file-picker ${errorCampo ? 'has-error' : ''}`}>
                                                                    <label htmlFor={inputId} className="carpeta-file-btn">
                                                                        <FiPaperclip aria-hidden="true" /> Seleccionar archivo
                                                                    </label>
                                                                    <span className={`carpeta-file-name ${archivosElegidos[archivo.tipo] ? 'is-chosen' : ''}`}>
                                                                        {archivosElegidos[archivo.tipo]?.name || 'Ningún archivo seleccionado'}
                                                                    </span>
                                                                </div>

                                                                {esAnotaciones && (
                                                                    <label className="carpeta-check">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={autorizacionTranscripcion}
                                                                            onChange={(e) => setAutorizacionTranscripcion(e.target.checked)}
                                                                        />
                                                                        <span>
                                                                            El postulante autoriza el registro de la transcripción de su entrevista (Ley 19.628).
                                                                        </span>
                                                                    </label>
                                                                )}

                                                                {errorCampo && (
                                                                    <span
                                                                        id={`${inputId}-error`}
                                                                        role="alert"
                                                                        style={{ display: 'block', color: '#fca5a5', fontSize: '12px', marginTop: '5px' }}
                                                                    >
                                                                        {errorCampo}
                                                                    </span>
                                                                )}

                                                                <button
                                                                    type="button"
                                                                    className="btn-table-view"
                                                                    style={{ marginTop: '8px' }}
                                                                    disabled={
                                                                        subiendo === archivo.tipo
                                                                        || !archivosElegidos[archivo.tipo]
                                                                        || (esAnotaciones && !autorizacionTranscripcion)
                                                                    }
                                                                    onClick={() => subirArchivo(archivo.tipo)}
                                                                >
                                                                    <FiUpload />{' '}
                                                                    {subiendo === archivo.tipo
                                                                        ? 'Subiendo...'
                                                                        : `${archivo.disponible ? 'Reemplazar' : 'Subir'} ${esAnotaciones ? 'anotaciones' : 'informe'}`}
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* RESUMEN DE BITÁCORA */}
                        <div className="trello-section-block">
                            <div className="section-block-title">
                                <FiMessageSquare />
                                <h4>Bitácora de la solicitud ({bitacoraHistorial.length})</h4>
                            </div>

                            {bitacoraHistorial.length === 0 ? (
                                <div className="description-box">
                                    Sin eventos aún.
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    {bitacoraHistorial.map((item, idx) => (
                                        <div key={item.id ?? idx} className="description-box">
                                            <strong>[{item.tipoEvento || 'EVENTO'}]</strong>{' '}
                                            {item.observacion}{' '}
                                            <span style={{ color: '#94a3b8', fontSize: '12px' }}>
                                                — {item.nombreUsuario || 'Sistema'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* BARRA LATERAL DE DESCARGAS */}
                    <aside className="trello-modal-sidebar">
                        {soloLectura && (
                            <div className="locked-stage-notice">
                                <FiLock />
                                <span>Modo consulta. El CV original está oculto para este perfil.</span>
                            </div>
                        )}

                        <h5>Exportación</h5>

                        <button
                            type="button"
                            className="sidebar-action-btn"
                            onClick={handleImprimirCarpeta}
                        >
                            <FiPrinter /> Imprimir / Exportar PDF
                        </button>

                        {!soloLectura && solicitudPrincipal?.id && (solicitudPrincipal?.urlCv || perfil.urlCv) && (
                            <button
                                type="button"
                                className="sidebar-action-btn calendar-action-btn"
                                disabled={abriendoCvId === solicitudPrincipal.id}
                                onClick={() => abrirCvPdf(solicitudPrincipal.id)}
                            >
                                <FiFileText />{' '}
                                {abriendoCvId === solicitudPrincipal.id
                                    ? 'Abriendo CV...'
                                    : 'Ver CV Adjunto (PDF)'}
                            </button>
                        )}
                    </aside>
                </div>
            </div>
        </div>
    );
};

export default CarpetaPostulante;