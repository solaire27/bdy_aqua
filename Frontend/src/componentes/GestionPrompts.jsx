import { useEffect, useState } from 'react';
import { FiAlertCircle, FiEdit2, FiPlus, FiRefreshCw, FiTrash2 } from 'react-icons/fi';
import {
    listarPrompts, crearPrompt, actualizarPrompt, eliminarPrompt, mensajeDeError
} from '../services/reportes';

// Plantilla con la estructura del documento de la colección promptsCV
const PLANTILLA = {
    cargo: '',
    familia_cargo: '',
    modelo_ia_objetivo: '',
    requisitos: { anios_experiencia_minimos: 0, habilidades: [] },
    palabras_clave: [],
    puntos_negativos: [],
    prompt_base: '',
    respuesta_guia_esperada: { ejemplo_salida: '' },
    golden_set: []
};

const aTexto = (doc) => {
    const { _id, id, ...resto } = doc || {};
    void _id;
    void id;
    return JSON.stringify(resto, null, 2);
};

const GestionPrompts = () => {
    const [prompts, setPrompts] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    // editor.cargoOriginal === null -> crear; string -> editar ese cargo
    const [editor, setEditor] = useState(null);
    const [guardando, setGuardando] = useState(false);

    const cargar = async () => {
        setCargando(true);
        setError('');
        try {
            setPrompts(await listarPrompts());
        } catch (e) {
            setError(mensajeDeError(e));
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        let activo = true;
        listarPrompts()
            .then((data) => { if (activo) setPrompts(data); })
            .catch((e) => { if (activo) setError(mensajeDeError(e)); })
            .finally(() => { if (activo) setCargando(false); });
        return () => { activo = false; };
    }, []);

    const guardar = async () => {
        let doc;
        try {
            doc = JSON.parse(editor.texto);
        } catch {
            setError('El JSON no es válido.');
            return;
        }
        if (!doc.cargo) {
            setError('El campo "cargo" es obligatorio.');
            return;
        }
        setGuardando(true);
        setError('');
        try {
            if (editor.cargoOriginal === null) {
                await crearPrompt(doc);
            } else {
                await actualizarPrompt(editor.cargoOriginal, doc);
            }
            setEditor(null);
            await cargar();
        } catch (e) {
            setError(mensajeDeError(e));
        } finally {
            setGuardando(false);
        }
    };

    const eliminar = async (cargo) => {
        if (!window.confirm(`¿Eliminar el prompt del cargo "${cargo}"?`)) return;
        setError('');
        try {
            await eliminarPrompt(cargo);
            await cargar();
        } catch (e) {
            setError(mensajeDeError(e));
        }
    };

    return (
        <>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
                <button
                    className="btn-guardar-modern"
                    onClick={() => setEditor({ cargoOriginal: null, texto: aTexto(PLANTILLA) })}
                >
                    <FiPlus /> Nuevo prompt
                </button>
                <button className="btn-guardar-modern" onClick={cargar} disabled={cargando}>
                    <FiRefreshCw /> Recargar
                </button>
            </div>

            {error && (
                <div className="create-error-banner" style={{ marginBottom: '12px' }}>
                    <FiAlertCircle /> <span>{error}</span>
                </div>
            )}

            {editor && (
                <section className="recent-candidates-card" style={{ marginBottom: '20px' }}>
                    <div className="recent-header">
                        <h3>{editor.cargoOriginal === null ? 'Nuevo prompt' : `Editar: ${editor.cargoOriginal}`}</h3>
                        <p>Documento de la colección promptsCV en formato JSON.</p>
                    </div>
                    <textarea
                        aria-label="Documento JSON"
                        value={editor.texto}
                        onChange={(e) => setEditor({ ...editor, texto: e.target.value })}
                        rows={18}
                        style={{ width: '100%', fontFamily: 'Consolas, "Courier New", monospace', fontSize: '13px' }}
                    />
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                        <button className="btn-guardar-modern" onClick={guardar} disabled={guardando}>
                            {guardando ? 'Guardando...' : 'Guardar'}
                        </button>
                        <button className="btn-table-view" onClick={() => setEditor(null)}>Cancelar</button>
                    </div>
                </section>
            )}

            <section className="recent-candidates-card">
                <div className="recent-header">
                    <h3>Prompts por cargo (MongoDB)</h3>
                    <p>CRUD sobre la colección promptsCV de la base aquachile_ia.</p>
                </div>
                {cargando ? (
                    <p className="module-empty-msg">Cargando prompts...</p>
                ) : prompts.length === 0 ? (
                    <p className="module-empty-msg">No hay prompts registrados.</p>
                ) : (
                    <div className="table-responsive">
                        <table className="ats-table">
                            <thead>
                                <tr>
                                    <th>Cargo</th>
                                    <th>Familia</th>
                                    <th>Modelo IA</th>
                                    <th>Palabras clave</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {prompts.map((p) => (
                                    <tr key={p.cargo}>
                                        <td>{p.cargo}</td>
                                        <td>{p.familia_cargo || '-'}</td>
                                        <td>{p.modelo_ia_objetivo || '-'}</td>
                                        <td>{(p.palabras_clave || []).join(', ') || '-'}</td>
                                        <td>
                                            <div className="table-action-group">
                                                <button
                                                    className="btn-table-view"
                                                    title="Editar"
                                                    onClick={() => setEditor({ cargoOriginal: p.cargo, texto: aTexto(p) })}
                                                >
                                                    <FiEdit2 />
                                                </button>
                                                <button
                                                    className="btn-table-danger"
                                                    title="Eliminar"
                                                    onClick={() => eliminar(p.cargo)}
                                                >
                                                    <FiTrash2 />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </>
    );
};

export default GestionPrompts;
