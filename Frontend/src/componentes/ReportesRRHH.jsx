import { useState } from 'react';
import { FiAlertCircle, FiCheckCircle, FiPlay, FiRefreshCw } from 'react-icons/fi';
import {
    obtenerReporteEstados, obtenerPromedios, ejecutarTalentos, obtenerTalentos,
    obtenerResumen, obtenerAuditoriaDecisiones, obtenerAuditoriaSentencias,
    cambiarEstadoEntrevista, cambiarDecisionEntrevista, mensajeDeError
} from '../services/reportes';
import GestionPrompts from './GestionPrompts';

const estiloConsola = {
    background: '#020617',
    color: '#a5f3fc',
    fontFamily: 'Consolas, "Courier New", monospace',
    fontSize: '13px',
    padding: '14px',
    borderRadius: '8px',
    whiteSpace: 'pre-wrap',
    maxHeight: '420px',
    overflowY: 'auto',
    margin: '12px 0 0'
};

// No hay endpoint de catálogos: valores fijos de las tablas Estado y Decision
// Completado (3) se registra como dictamen, igual que en la app: la postulación pasa a Finalizada
const ESTADOS = [
    { valor: 'apto', estadoId: 3, resultado: 'Apto', nombre: 'Finalizar: Apto' },
    { valor: 'apto-obs', estadoId: 3, resultado: 'Apto con Observaciones', nombre: 'Finalizar: Apto con Observaciones' },
    { valor: 'no-apto', estadoId: 3, resultado: 'No Apto', nombre: 'Finalizar: No Apto' },
    { valor: 'evaluacion', estadoId: 2, nombre: 'Volver a En Evaluación' },
    { valor: 'solicitado', estadoId: 1, nombre: 'Volver a Solicitado' }
];
const DECISIONES = [
    { id: 1, nombre: 'Seleccionado' },
    { id: 2, nombre: 'No Seleccionado' },
    { id: 3, nombre: 'Pendiente' }
];

const estiloFila = { display: 'flex', gap: '10px', alignItems: 'end', flexWrap: 'wrap' };

const estiloTab = (activa) => ({
    padding: '8px 14px',
    borderRadius: '8px',
    border: '1px solid #1e3a5f',
    background: activa ? '#0284c7' : 'transparent',
    color: activa ? '#fff' : '#cbd5e1',
    cursor: 'pointer',
    fontWeight: 600
});

// Muestra "Evaluación incompleta" cuando FN_CALCULAR_PROMEDIO_IA devuelve -1
const formatearCelda = (clave, valor) => {
    if (valor === null || valor === undefined) return '-';
    if (clave.toLowerCase().includes('promedio') && Number(valor) === -1) return 'Evaluación incompleta';
    if (typeof valor === 'object') return JSON.stringify(valor);
    return String(valor);
};

// Tabla genérica: las columnas salen de las claves de la primera fila
export const TablaGenerica = ({ filas }) => {
    if (!filas || filas.length === 0) {
        return <p className="module-empty-msg">Sin registros.</p>;
    }
    const columnas = Object.keys(filas[0]);
    return (
        <div className="table-responsive">
            <table className="ats-table">
                <thead>
                    <tr>{columnas.map((c) => <th key={c}>{c}</th>)}</tr>
                </thead>
                <tbody>
                    {filas.map((fila, i) => (
                        <tr key={i}>
                            {columnas.map((c) => <td key={c}>{formatearCelda(c, fila[c])}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export const Consola = ({ lineas }) => (
    lineas ? <pre style={estiloConsola}>{lineas.length ? lineas.join('\n') : '(sin salida)'}</pre> : null
);

const BannerOk = ({ texto }) => (
    texto ? (
        <div className="module-success-banner" style={{ marginTop: '12px' }}>
            <FiCheckCircle /> <span>{texto}</span>
        </div>
    ) : null
);

export const BannerError = ({ texto }) => (
    texto ? (
        <div className="create-error-banner" style={{ marginTop: '12px' }}>
            <FiAlertCircle /> <span>{texto}</span>
        </div>
    ) : null
);

// Hook simple para llamadas con estado de carga y error
const useLlamada = () => {
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState('');
    const ejecutar = async (fn) => {
        setCargando(true);
        setError('');
        try {
            return await fn();
        } catch (e) {
            setError(mensajeDeError(e));
            return undefined;
        } finally {
            setCargando(false);
        }
    };
    return { cargando, error, setError, ejecutar };
};

const ReporteEstados = () => {
    const [lineas, setLineas] = useState(null);
    const { cargando, error, ejecutar } = useLlamada();

    const correr = async () => {
        const res = await ejecutar(obtenerReporteEstados);
        if (res) setLineas(res);
    };

    return (
        <section className="recent-candidates-card">
            <div className="recent-header">
                <h3>Reporte por estados</h3>
                <p>Ejecuta PRC_GENERAR_REPORTE_ESTADOS (cursores anidados) y muestra su salida DBMS_OUTPUT.</p>
            </div>
            <button className="btn-guardar-modern" onClick={correr} disabled={cargando}>
                <FiPlay /> {cargando ? 'Ejecutando...' : 'Ejecutar reporte'}
            </button>
            <BannerError texto={error} />
            <Consola lineas={lineas} />
        </section>
    );
};

const ReportePromedios = () => {
    const [filas, setFilas] = useState(null);
    const { cargando, error, ejecutar } = useLlamada();

    const cargar = async () => {
        const res = await ejecutar(obtenerPromedios);
        if (res) setFilas(res);
    };

    return (
        <section className="recent-candidates-card">
            <div className="recent-header">
                <h3>Promedios IA por entrevista</h3>
                <p>Resultado de FN_CALCULAR_PROMEDIO_IA. Escala 1 a 10. Un -1 significa que la IA todavía no evalúa el CV (faltan las 3 competencias).</p>
            </div>
            <button className="btn-guardar-modern" onClick={cargar} disabled={cargando}>
                <FiRefreshCw /> {cargando ? 'Cargando...' : 'Cargar promedios'}
            </button>
            <BannerError texto={error} />
            {filas && <div style={{ marginTop: '12px' }}><TablaGenerica filas={filas} /></div>}
        </section>
    );
};

const ResumenCandidato = () => {
    const [id, setId] = useState('');
    const [texto, setTexto] = useState(null);
    const { cargando, error, ejecutar } = useLlamada();

    const consultar = async (e) => {
        e.preventDefault();
        if (!id) return;
        const res = await ejecutar(() => obtenerResumen(id));
        if (res !== undefined) setTexto(typeof res === 'string' ? res : res?.texto ?? JSON.stringify(res));
    };

    return (
        <section className="recent-candidates-card" style={{ marginTop: '20px' }}>
            <div className="recent-header">
                <h3>Resumen de candidato</h3>
                <p>Ejecuta PRC_RESUMEN_CANDIDATO (usa un RECORD y devuelve el texto por parámetro OUT).</p>
            </div>
            <form onSubmit={consultar} style={estiloFila}>
                <div className="create-field" style={{ maxWidth: '160px' }}>
                    <label htmlFor="id-resumen">ID candidato</label>
                    <input id="id-resumen" type="number" min="1" value={id} onChange={(e) => setId(e.target.value)} />
                </div>
                <button type="submit" className="btn-guardar-modern" disabled={cargando || !id}>
                    <FiPlay /> {cargando ? 'Consultando...' : 'Ver resumen'}
                </button>
            </form>
            <BannerError texto={error} />
            {texto !== null && <Consola lineas={[texto]} />}
        </section>
    );
};

const Auditoria = () => {
    const [decisiones, setDecisiones] = useState(null);
    const [sentencias, setSentencias] = useState(null);
    const { cargando, error, ejecutar } = useLlamada();

    const cargar = async () => {
        await ejecutar(async () => {
            const [d, s] = await Promise.all([obtenerAuditoriaDecisiones(), obtenerAuditoriaSentencias()]);
            setDecisiones(d);
            setSentencias(s);
        });
    };

    return (
        <>
            <button className="btn-guardar-modern" onClick={cargar} disabled={cargando} style={{ marginBottom: '12px' }}>
                <FiRefreshCw /> {cargando ? 'Cargando...' : 'Cargar auditoría'}
            </button>
            <BannerError texto={error} />
            <section className="recent-candidates-card">
                <div className="recent-header">
                    <h3>Auditoría de decisiones</h3>
                    <p>Filas de Auditoria_RRHH, escritas por el trigger de fila TRG_AUDITAR_DECISION.</p>
                </div>
                {decisiones && <TablaGenerica filas={decisiones} />}
            </section>
            <section className="recent-candidates-card" style={{ marginTop: '20px' }}>
                <div className="recent-header">
                    <h3>Auditoría de sentencias</h3>
                    <p>Filas de Auditoria_Sentencias, escritas por el trigger de sentencia TRG_AUDITAR_SENTENCIA_ENTREVISTA (una por sentencia, no por fila). El detalle lo arma el trigger compuesto TRG_DETALLE_SENTENCIA_ENTREVISTA.</p>
                </div>
                {sentencias && <TablaGenerica filas={sentencias} />}
            </section>
        </>
    );
};

const DemoTriggers = () => {
    const [estado, setEstado] = useState({ entrevistaId: '', valor: 'apto' });
    const [decision, setDecision] = useState({ entrevistaId: '', decisionId: 1 });
    const [okEstado, setOkEstado] = useState('');
    const [okDecision, setOkDecision] = useState('');
    const [auditoria, setAuditoria] = useState(null);
    const llamadaEstado = useLlamada();
    const llamadaDecision = useLlamada();

    const enviarEstado = async (e) => {
        e.preventDefault();
        setOkEstado('');
        const opcion = ESTADOS.find((o) => o.valor === estado.valor);
        const res = await llamadaEstado.ejecutar(() => cambiarEstadoEntrevista(estado.entrevistaId, opcion.estadoId, opcion.resultado));
        if (res) {
            setOkEstado(opcion.resultado
                ? `Postulación ${estado.entrevistaId} finalizada con dictamen "${opcion.resultado}".`
                : `Estado de la entrevista ${estado.entrevistaId} actualizado.`);
        }
    };

    const enviarDecision = async (e) => {
        e.preventDefault();
        setOkDecision('');
        const res = await llamadaDecision.ejecutar(async () => {
            await cambiarDecisionEntrevista(decision.entrevistaId, decision.decisionId);
            return obtenerAuditoriaDecisiones();
        });
        if (res) {
            setAuditoria(res);
            setOkDecision(`Decisión de la entrevista ${decision.entrevistaId} actualizada. Revisa la auditoría abajo.`);
        }
    };

    return (
        <>
            <section className="recent-candidates-card">
                <div className="recent-header">
                    <h3>Cambiar estado de una entrevista</h3>
                    <p>Finalizar registra el dictamen como en la app: la postulación pasa a Finalizada (TRG_PUENTE_SOLICITUD lo copia a Entrevista como Completado) y TRG_PUENTE_DICTAMEN asigna la decisión. TRG_VALIDAR_EVALUACION rechaza el cambio (ORA-20001) si la entrevista no tiene las 3 competencias.</p>
                </div>
                <form onSubmit={enviarEstado} style={estiloFila}>
                    <div className="create-field" style={{ maxWidth: '160px' }}>
                        <label htmlFor="estado-entrevista">ID entrevista</label>
                        <input
                            id="estado-entrevista"
                            type="number"
                            min="1"
                            value={estado.entrevistaId}
                            onChange={(e) => setEstado({ ...estado, entrevistaId: e.target.value })}
                        />
                    </div>
                    <div className="create-field" style={{ maxWidth: '300px' }}>
                        <label htmlFor="estado-nuevo">Nuevo estado</label>
                        <select
                            id="estado-nuevo"
                            value={estado.valor}
                            onChange={(e) => setEstado({ ...estado, valor: e.target.value })}
                        >
                            {ESTADOS.map((o) => <option key={o.valor} value={o.valor}>{o.nombre}</option>)}
                        </select>
                    </div>
                    <button type="submit" className="btn-guardar-modern" disabled={llamadaEstado.cargando || !estado.entrevistaId}>
                        <FiPlay /> Cambiar estado
                    </button>
                </form>
                <BannerError texto={llamadaEstado.error} />
                <BannerOk texto={okEstado} />
            </section>

            <section className="recent-candidates-card" style={{ marginTop: '20px' }}>
                <div className="recent-header">
                    <h3>Asignar decisión</h3>
                    <p>TRG_AUDITAR_DECISION registra el cambio en Auditoria_RRHH.</p>
                </div>
                <form onSubmit={enviarDecision} style={estiloFila}>
                    <div className="create-field" style={{ maxWidth: '160px' }}>
                        <label htmlFor="decision-entrevista">ID entrevista</label>
                        <input
                            id="decision-entrevista"
                            type="number"
                            min="1"
                            value={decision.entrevistaId}
                            onChange={(e) => setDecision({ ...decision, entrevistaId: e.target.value })}
                        />
                    </div>
                    <div className="create-field" style={{ maxWidth: '200px' }}>
                        <label htmlFor="decision-nueva">Decisión</label>
                        <select
                            id="decision-nueva"
                            value={decision.decisionId}
                            onChange={(e) => setDecision({ ...decision, decisionId: Number(e.target.value) })}
                        >
                            {DECISIONES.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
                        </select>
                    </div>
                    <button type="submit" className="btn-guardar-modern" disabled={llamadaDecision.cargando || !decision.entrevistaId}>
                        <FiPlay /> Asignar decisión
                    </button>
                </form>
                <BannerError texto={llamadaDecision.error} />
                <BannerOk texto={okDecision} />
                {auditoria && <div style={{ marginTop: '12px' }}><TablaGenerica filas={auditoria} /></div>}
            </section>
        </>
    );
};

const ReporteTalentos = () => {
    // Escala 1 a 10 (las 3 competencias que puntúa la IA)
    const [umbral, setUmbral] = useState(8.5);
    const [lineas, setLineas] = useState(null);
    const [filas, setFilas] = useState(null);
    const { cargando, error, ejecutar } = useLlamada();

    const correr = async () => {
        await ejecutar(async () => {
            setLineas(await ejecutarTalentos(umbral));
            setFilas(await obtenerTalentos());
        });
    };

    return (
        <section className="recent-candidates-card">
            <div className="recent-header">
                <h3>Búsqueda de talentos</h3>
                <p>Ejecuta PRC_ACTUALIZAR_POTENTIAL_MAN con el umbral indicado y lista Candidatos_Potenciales.</p>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'end', flexWrap: 'wrap' }}>
                <div className="create-field" style={{ maxWidth: '160px' }}>
                    <label htmlFor="umbral-talentos">Umbral</label>
                    <input
                        id="umbral-talentos"
                        type="number"
                        min="1"
                        max="10"
                        step="0.5"
                        value={umbral}
                        onChange={(e) => setUmbral(e.target.value)}
                    />
                </div>
                <button className="btn-guardar-modern" onClick={correr} disabled={cargando}>
                    <FiPlay /> {cargando ? 'Ejecutando...' : 'Ejecutar'}
                </button>
            </div>
            <BannerError texto={error} />
            <Consola lineas={lineas} />
            {filas && <div style={{ marginTop: '12px' }}><TablaGenerica filas={filas} /></div>}
        </section>
    );
};

const PESTANAS = [
    { id: 'estados', titulo: 'Reporte por estados', Componente: ReporteEstados },
    { id: 'promedios', titulo: 'Promedios IA', Componente: () => <><ReportePromedios /><ResumenCandidato /></> },
    { id: 'talentos', titulo: 'Talentos', Componente: ReporteTalentos },
    { id: 'auditoria', titulo: 'Auditoría', Componente: Auditoria },
    { id: 'triggers', titulo: 'Demo de triggers', Componente: DemoTriggers },
    { id: 'prompts', titulo: 'Prompts (MongoDB)', Componente: GestionPrompts }
];

const ReportesRRHH = () => {
    const [pestana, setPestana] = useState(PESTANAS[0].id);
    const activa = PESTANAS.find((p) => p.id === pestana) || PESTANAS[0];
    const { Componente } = activa;

    return (
        <main className="overview-container">
            <div className="overview-welcome">
                <div>
                    <h1>Reportes RRHH</h1>
                    <p>Resultados del package PL/SQL en Oracle y gestión de prompts en MongoDB.</p>
                </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
                {PESTANAS.map((p) => (
                    <button key={p.id} style={estiloTab(p.id === pestana)} onClick={() => setPestana(p.id)}>
                        {p.titulo}
                    </button>
                ))}
            </div>

            <Componente />
        </main>
    );
};

export default ReportesRRHH;
