import { useEffect, useState } from 'react';
import {
    FiMessageSquare, FiMail, FiActivity, FiClock, FiUser,
    FiCheckCircle, FiAlertCircle, FiArrowRight, FiCalendar, FiAward, FiUserCheck, FiSlash
} from 'react-icons/fi';
import api from '../services/api';

/*
 * Trazabilidad de la solicitud (solo lectura).
 * - Bitácora: GET /api/solicitudes/{id}/bitacora  (ADMIN, PSICOLOGO, ANALISTA, JEFATURA)
 * - Correos:  GET /api/solicitudes/{id}/correos   (solo ADMIN y PSICOLOGO)
 * El backend registra ambos automáticamente: el front NO crea entradas (no hay POST).
 */

const TIPOS_EVENTO = {
    CAMBIO_ESTADO: { label: 'Cambio de estado', color: '#a855f7', icono: <FiActivity /> },
    ASIGNACION: { label: 'Asignación', color: '#38bdf8', icono: <FiUserCheck /> },
    AGENDAMIENTO: { label: 'Agendamiento', color: '#f59e0b', icono: <FiCalendar /> },
    CIERRE: { label: 'Cierre', color: '#10b981', icono: <FiAward /> }
};

const RESULTADOS_CORREO = {
    ENVIADO: { label: 'Enviado', bg: 'rgba(16, 185, 129, 0.16)', color: '#6ee7b7', icono: <FiCheckCircle /> },
    ERROR: { label: 'Error', bg: 'rgba(239, 68, 68, 0.16)', color: '#fca5a5', icono: <FiAlertCircle /> },
    OMITIDO: { label: 'Omitido', bg: 'rgba(148, 163, 184, 0.16)', color: '#cbd5e1', icono: <FiSlash /> }
};

const ESTADOS_LEGIBLES = {
    NUEVA_POSTULACION: 'Nueva postulación',
    PENDIENTE: 'Pendiente',
    EN_PROCESO: 'En evaluación',
    FINALIZADA: 'Finalizada'
};

const formatearFechaChile = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('es-CL', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

const estiloBadge = (bg, color) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '10.5px',
    fontWeight: 700,
    padding: '1px 8px',
    borderRadius: '999px',
    backgroundColor: bg,
    color,
    border: `1px solid ${color}55`
});

const BitacoraSolicitud = ({ solicitud, usuario }) => {
    const rol = usuario?.rol || '';
    const veCorreos = rol === 'ADMIN' || rol === 'PSICOLOGO';

    const [pestana, setPestana] = useState('BITACORA');
    const [bitacora, setBitacora] = useState({ id: null, lista: [], error: '' });
    const [correos, setCorreos] = useState({ id: null, lista: [], error: '' });

    const solicitudId = solicitud?.id;

    useEffect(() => {
        if (!solicitudId) return undefined;
        let activo = true;
        api.get(`/solicitudes/${solicitudId}/bitacora`)
            .then((res) => {
                if (activo) setBitacora({ id: solicitudId, lista: Array.isArray(res?.data) ? res.data : [], error: '' });
            })
            .catch((error) => {
                if (activo) {
                    setBitacora({
                        id: solicitudId,
                        lista: [],
                        error: error?.response?.data?.message || 'No fue posible cargar la bitácora.'
                    });
                }
            });
        return () => {
            activo = false;
        };
    }, [solicitudId]);

    useEffect(() => {
        if (!solicitudId || !veCorreos) return undefined;
        let activo = true;
        api.get(`/solicitudes/${solicitudId}/correos`)
            .then((res) => {
                if (activo) setCorreos({ id: solicitudId, lista: Array.isArray(res?.data) ? res.data : [], error: '' });
            })
            .catch((error) => {
                if (activo) {
                    setCorreos({
                        id: solicitudId,
                        lista: [],
                        error: error?.response?.data?.message || 'No fue posible cargar el registro de correos.'
                    });
                }
            });
        return () => {
            activo = false;
        };
    }, [solicitudId, veCorreos]);

    const cargandoBitacora = bitacora.id !== solicitudId;
    const cargandoCorreos = correos.id !== solicitudId;
    const pestanaActiva = veCorreos ? pestana : 'BITACORA';

    const renderBitacora = () => {
        if (cargandoBitacora) {
            return <p style={{ fontSize: '13px', color: '#94a3b8' }}>Cargando bitácora...</p>;
        }
        if (bitacora.error) {
            return <div className="eval-pending-box" role="alert"><p>{bitacora.error}</p></div>;
        }
        if (bitacora.lista.length === 0) {
            return <div className="eval-pending-box"><p>Sin eventos aún.</p></div>;
        }
        return (
            <ol
                className="bitacora-timeline-list"
                style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto' }}
            >
                {bitacora.lista.map((evento) => {
                    const tipo = TIPOS_EVENTO[evento.tipoEvento] || { label: evento.tipoEvento || 'Evento', color: '#94a3b8', icono: <FiMessageSquare /> };
                    return (
                        <li
                            key={evento.id}
                            data-testid="evento-bitacora"
                            style={{
                                backgroundColor: 'rgba(15, 23, 42, 0.45)',
                                border: '1px solid rgba(148, 163, 184, 0.16)',
                                borderLeft: `3px solid ${tipo.color}`,
                                borderRadius: '8px',
                                padding: '10px 12px'
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                                <span style={estiloBadge(`${tipo.color}26`, tipo.color)}>
                                    {tipo.icono} {tipo.label}
                                </span>
                                <span style={{ fontSize: '11.5px', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    <FiClock /> {formatearFechaChile(evento.fechaRegistro)}
                                </span>
                            </div>

                            {(evento.estadoAnterior || evento.estadoNuevo) && (
                                <div style={{ fontSize: '12px', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <span>{ESTADOS_LEGIBLES[evento.estadoAnterior] || evento.estadoAnterior || 'Inicio'}</span>
                                    <FiArrowRight />
                                    <strong>{ESTADOS_LEGIBLES[evento.estadoNuevo] || evento.estadoNuevo}</strong>
                                </div>
                            )}

                            {evento.observacion && (
                                <p style={{ margin: '4px 0', fontSize: '13px', color: '#e2e8f0', whiteSpace: 'pre-line' }}>
                                    {evento.observacion}
                                </p>
                            )}

                            <div style={{ fontSize: '11px', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <FiUser /> {evento.nombreUsuario || 'Sistema'}
                            </div>
                        </li>
                    );
                })}
            </ol>
        );
    };

    const renderCorreos = () => {
        if (cargandoCorreos) {
            return <p style={{ fontSize: '13px', color: '#94a3b8' }}>Cargando correos...</p>;
        }
        if (correos.error) {
            return <div className="eval-pending-box" role="alert"><p>{correos.error}</p></div>;
        }
        if (correos.lista.length === 0) {
            return <div className="eval-pending-box"><p>No se han enviado correos para esta solicitud.</p></div>;
        }
        return (
            <div className="table-responsive">
                <table className="ats-table">
                    <thead>
                        <tr>
                            <th>Fecha</th>
                            <th>Destinatario</th>
                            <th>Asunto</th>
                            <th>Resultado</th>
                        </tr>
                    </thead>
                    <tbody>
                        {correos.lista.map((correo) => {
                            const res = RESULTADOS_CORREO[correo.resultado] || RESULTADOS_CORREO.OMITIDO;
                            return (
                                <tr key={correo.id} data-testid="fila-correo">
                                    <td>{formatearFechaChile(correo.fechaEnvio)}</td>
                                    <td>{correo.destinatario}</td>
                                    <td>{correo.asunto}</td>
                                    <td>
                                        <span style={estiloBadge(res.bg, res.color)}>
                                            {res.icono} {res.label}
                                        </span>
                                        {correo.resultado === 'ERROR' && correo.mensajeError && (
                                            <div style={{ fontSize: '11px', color: '#fca5a5', marginTop: '3px' }}>
                                                {correo.mensajeError}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <div className="trello-section-block bitacora-section-block">
            <div
                className="section-block-title"
                style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FiMessageSquare />
                    <h4>Trazabilidad de la solicitud</h4>
                </div>

                <div className="date-segmented-group" role="tablist" aria-label="Trazabilidad">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={pestanaActiva === 'BITACORA'}
                        className={`date-pill-btn ${pestanaActiva === 'BITACORA' ? 'active' : ''}`}
                        onClick={() => setPestana('BITACORA')}
                    >
                        <FiActivity style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                        Bitácora ({bitacora.lista.length})
                    </button>
                    {veCorreos && (
                        <button
                            type="button"
                            role="tab"
                            aria-selected={pestanaActiva === 'CORREOS'}
                            className={`date-pill-btn ${pestanaActiva === 'CORREOS' ? 'active' : ''}`}
                            onClick={() => setPestana('CORREOS')}
                        >
                            <FiMail style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                            Correos ({correos.lista.length})
                        </button>
                    )}
                </div>
            </div>

            {pestanaActiva === 'BITACORA' ? renderBitacora() : renderCorreos()}
        </div>
    );
};

export default BitacoraSolicitud;
