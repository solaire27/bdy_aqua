import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiCalendar, FiChevronDown, FiChevronLeft, FiChevronRight, FiClock, FiX } from 'react-icons/fi';
import './SelectorFecha.css';

const MESES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const MESES_CORTOS = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
];

const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

const SLOTS_MANANA = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
const SLOTS_TARDE = ['13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30'];

const ANIOS_POR_PAGINA = 12;

const pad2 = (n) => String(n).padStart(2, '0');

const toIsoDate = (date) =>
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const parseIsoDate = (valor) => {
    if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
    const [y, m, d] = valor.split('-').map(Number);
    return new Date(y, m - 1, d);
};

const diasEnMes = (anio, mesIndex) => new Date(anio, mesIndex + 1, 0).getDate();

const inicioDelDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// La página de años deja el año de referencia cerca del centro (5 antes, 6 después).
const inicioBloqueAnios = (anio) => anio - 5;

/**
 * Cierra un popover al hacer clic fuera de `refs` (ancla y/o popover)
 * o al presionar Escape.
 */
const useCerrarAlSalir = (refs, abierto, cerrar) => {
    useEffect(() => {
        if (!abierto) return undefined;
        const lista = Array.isArray(refs) ? refs : [refs];
        const cerrarFuera = (e) => {
            const dentro = lista.some((r) => r.current && r.current.contains(e.target));
            if (!dentro) cerrar();
        };
        const cerrarEsc = (e) => {
            if (e.key === 'Escape') cerrar();
        };
        document.addEventListener('mousedown', cerrarFuera);
        document.addEventListener('keydown', cerrarEsc);
        return () => {
            document.removeEventListener('mousedown', cerrarFuera);
            document.removeEventListener('keydown', cerrarEsc);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto, cerrar]);
};

/**
 * Popover flotante: se dibuja en <body> con posición fija bajo el
 * campo (o encima si no cabe). Así no lo recortan los modales con
 * overflow (p. ej. "Editar Candidato" en el Directorio).
 */
const PopoverFlotante = ({ anclaRef, popRef, className = '', children, ...resto }) => {
    const [pos, setPos] = useState(null);

    useLayoutEffect(() => {
        const calcular = () => {
            const ancla = anclaRef.current;
            const pop = popRef.current;
            if (!ancla) return;
            const r = ancla.getBoundingClientRect();
            const alto = pop ? pop.offsetHeight : 0;
            const ancho = pop ? pop.offsetWidth : 0;
            const espacioAbajo = window.innerHeight - r.bottom;
            const abrirArriba = alto > 0 && espacioAbajo < alto + 12 && r.top > espacioAbajo;
            let left = r.left;
            if (ancho > 0 && left + ancho > window.innerWidth - 8) {
                left = Math.max(8, window.innerWidth - ancho - 8);
            }
            setPos({ top: abrirArriba ? Math.max(8, r.top - alto - 6) : r.bottom + 6, left });
        };

        calcular();
        window.addEventListener('resize', calcular);
        window.addEventListener('scroll', calcular, true);
        let observador;
        if (typeof ResizeObserver !== 'undefined' && popRef.current) {
            observador = new ResizeObserver(calcular);
            observador.observe(popRef.current);
        }
        return () => {
            window.removeEventListener('resize', calcular);
            window.removeEventListener('scroll', calcular, true);
            observador?.disconnect();
        };
    }, [anclaRef, popRef]);

    return createPortal(
        <div
            ref={popRef}
            className={`custom-picker-popover is-floating ${className}`}
            style={{ position: 'fixed', top: pos ? pos.top : 0, left: pos ? pos.left : 0 }}
            {...resto}
        >
            {children}
        </div>,
        document.body
    );
};

/* =========================================================
   0. PANEL DE CALENDARIO REUTILIZABLE (DÍAS / MESES / AÑOS)
   ---------------------------------------------------------
   - Clic en el nombre del mes  -> cuadrícula de 12 meses.
   - Clic en el año             -> cuadrícula de 12 años.
   - `nivelMinimo="meses"` lo convierte en selector de mes/año
     (lo usa la Agenda de Entrevistas).
   ========================================================= */
export const PanelCalendario = ({
    value = '',
    onSelect,
    onSelectMes,
    min,
    max,
    vistaInicial = 'dias',
    mesInicial,
    nivelMinimo = 'dias',
    cascada = false
}) => {
    const hoy = useMemo(() => inicioDelDia(new Date()), []);
    const hoyIso = toIsoDate(hoy);
    const fechaSeleccionada = parseIsoDate(value);

    const [mesVista, setMesVista] = useState(() => {
        const base = fechaSeleccionada || mesInicial || hoy;
        return new Date(base.getFullYear(), base.getMonth(), 1);
    });
    const [vista, setVista] = useState(vistaInicial);
    const [bloqueAnios, setBloqueAnios] = useState(() => inicioBloqueAnios(mesVista.getFullYear()));

    const anioVista = mesVista.getFullYear();
    const mesIndex = mesVista.getMonth();

    const minDia = min ? inicioDelDia(min) : null;
    const maxDia = max ? inicioDelDia(max) : null;

    const fueraDeRango = (fecha) =>
        (minDia && fecha < minDia) || (maxDia && fecha > maxDia);

    const mesDeshabilitado = (anio, mes) => {
        const primero = new Date(anio, mes, 1);
        const ultimo = new Date(anio, mes, diasEnMes(anio, mes));
        return Boolean((minDia && ultimo < minDia) || (maxDia && primero > maxDia));
    };

    const anioDeshabilitado = (anio) =>
        Boolean((minDia && anio < minDia.getFullYear()) || (maxDia && anio > maxDia.getFullYear()));

    const celdas = useMemo(() => {
        const primerDia = new Date(anioVista, mesIndex, 1);
        const totalDias = diasEnMes(anioVista, mesIndex);
        const offset = (primerDia.getDay() + 6) % 7;
        const resultado = [];
        for (let i = 0; i < offset; i++) resultado.push(null);
        for (let d = 1; d <= totalDias; d++) {
            const fecha = new Date(anioVista, mesIndex, d);
            resultado.push({ fecha, iso: toIsoDate(fecha) });
        }
        return resultado;
    }, [anioVista, mesIndex]);

    const irAMes = (anio, mes) => setMesVista(new Date(anio, mes, 1));

    const navegar = (paso) => {
        if (vista === 'dias') irAMes(anioVista, mesIndex + paso);
        else if (vista === 'meses') irAMes(anioVista + paso, mesIndex);
        else setBloqueAnios(prev => prev + paso * ANIOS_POR_PAGINA);
    };

    const abrirAnios = () => {
        setBloqueAnios(inicioBloqueAnios(anioVista));
        setVista('anios');
    };

    const elegirAnio = (anio) => {
        irAMes(anio, mesIndex);
        setVista('meses');
    };

    const elegirMes = (mes) => {
        if (nivelMinimo === 'meses') {
            onSelectMes?.(new Date(anioVista, mes, 1));
            return;
        }
        irAMes(anioVista, mes);
        setVista('dias');
    };

    const anios = Array.from({ length: ANIOS_POR_PAGINA }, (_, i) => bloqueAnios + i);

    const etiquetaNavAnterior = vista === 'dias' ? 'Mes anterior' : vista === 'meses' ? 'Año anterior' : 'Años anteriores';
    const etiquetaNavSiguiente = vista === 'dias' ? 'Mes siguiente' : vista === 'meses' ? 'Año siguiente' : 'Años siguientes';

    return (
        <div className={`cal-panel vista-${vista}`}>
            <div className="cal-panel-header">
                <button type="button" className="cal-panel-nav" onClick={() => navegar(-1)} aria-label={etiquetaNavAnterior}>
                    <FiChevronLeft />
                </button>

                <div className="cal-panel-titles">
                    {vista === 'dias' && (
                        <button type="button" className="cal-panel-title-btn" onClick={() => setVista('meses')} aria-label="Elegir mes">
                            {MESES[mesIndex]} <FiChevronDown />
                        </button>
                    )}
                    {vista !== 'anios' ? (
                        <button type="button" className="cal-panel-title-btn" onClick={abrirAnios} aria-label="Elegir año">
                            {anioVista} <FiChevronDown />
                        </button>
                    ) : (
                        <span className="cal-panel-range">
                            {anios[0]} – {anios[anios.length - 1]}
                        </span>
                    )}
                </div>

                <button type="button" className="cal-panel-nav" onClick={() => navegar(1)} aria-label={etiquetaNavSiguiente}>
                    <FiChevronRight />
                </button>
            </div>

            {vista === 'dias' && (
                <>
                    <div className="cal-panel-weekdays">
                        {DIAS_SEMANA.map(d => <span key={d}>{d}</span>)}
                    </div>
                    <div className="cal-panel-days">
                        {celdas.map((celda, idx) =>
                            celda ? (
                                <button
                                    key={celda.iso}
                                    type="button"
                                    disabled={fueraDeRango(celda.fecha)}
                                    aria-label={celda.fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    aria-pressed={celda.iso === value}
                                    className={`cal-panel-day ${celda.iso === value ? 'is-selected' : ''} ${celda.iso === hoyIso ? 'is-today' : ''}`}
                                    onClick={() => onSelect?.(celda.iso)}
                                >
                                    {celda.fecha.getDate()}
                                </button>
                            ) : (
                                <span key={`vacio-${idx}`} />
                            )
                        )}
                    </div>
                </>
            )}

            {vista === 'meses' && (
                <div className="cal-panel-grid">
                    {MESES_CORTOS.map((nombre, idx) => {
                        const seleccionado = fechaSeleccionada
                            ? fechaSeleccionada.getFullYear() === anioVista && fechaSeleccionada.getMonth() === idx
                            : nivelMinimo === 'meses' && mesInicial && idx === mesIndex;
                        const esActual = hoy.getFullYear() === anioVista && hoy.getMonth() === idx;
                        return (
                            <button
                                key={nombre}
                                type="button"
                                disabled={mesDeshabilitado(anioVista, idx)}
                                aria-label={`${MESES[idx]} ${anioVista}`}
                                className={`cal-panel-cell ${seleccionado ? 'is-selected' : ''} ${esActual ? 'is-today' : ''}`}
                                onClick={() => elegirMes(idx)}
                            >
                                {nombre}
                            </button>
                        );
                    })}
                </div>
            )}

            {vista === 'anios' && (
                <div className="cal-panel-grid">
                    {anios.map(anio => (
                        <button
                            key={anio}
                            type="button"
                            disabled={anioDeshabilitado(anio)}
                            className={`cal-panel-cell ${anio === (fechaSeleccionada?.getFullYear() ?? (cascada ? null : anioVista)) ? 'is-selected' : ''} ${anio === hoy.getFullYear() ? 'is-today' : ''}`}
                            onClick={() => elegirAnio(anio)}
                        >
                            {anio}
                        </button>
                    ))}
                </div>
            )}

            {cascada && vista !== 'dias' && (
                <p className="cal-panel-hint">
                    {vista === 'anios' ? 'Paso 1 de 3: elige el año' : 'Paso 2 de 3: elige el mes'}
                </p>
            )}
        </div>
    );
};

/* =========================================================
   1. SELECTOR DE FECHA DE NACIMIENTO (CALENDARIO DESPLEGABLE)
   ---------------------------------------------------------
   Si está vacío abre en "años" -> "meses" -> "días" (3 clics),
   así no hay que recorrer listas largas ni avanzar mes a mes.
   ========================================================= */
export const SelectorFechaNacimiento = ({
    id,
    value = '',
    onChange,
    theme = 'light',
    hasError = false,
    edadMinima = 15,
    anioMinimo = 1935
}) => {
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);
    const popRef = useRef(null);
    const cerrar = useCallback(() => setAbierto(false), []);
    useCerrarAlSalir([ref, popRef], abierto, cerrar);

    const hoy = useMemo(() => inicioDelDia(new Date()), []);
    const max = useMemo(() => new Date(hoy.getFullYear() - edadMinima, hoy.getMonth(), hoy.getDate()), [hoy, edadMinima]);
    const min = useMemo(() => new Date(anioMinimo, 0, 1), [anioMinimo]);

    const fecha = parseIsoDate(value);
    const etiqueta = fecha
        ? fecha.toLocaleDateString('es-CL', { day: '2-digit', month: 'long', year: 'numeric' })
        : 'dd / mm / aaaa';

    const seleccionar = (iso) => {
        onChange(iso);
        setAbierto(false);
    };

    return (
        <div className={`birth-picker theme-${theme} ${hasError ? 'is-error' : ''} ${fecha ? 'has-value' : ''}`} ref={ref}>
            <button
                id={id}
                type="button"
                className={`birth-picker-trigger ${abierto ? 'is-open' : ''} ${fecha ? 'has-value' : ''}`}
                onClick={() => setAbierto(prev => !prev)}
                aria-haspopup="dialog"
                aria-expanded={abierto}
                aria-invalid={hasError || undefined}
            >
                <FiCalendar className="birth-picker-icon" aria-hidden="true" />
                <span className="birth-picker-text">{etiqueta}</span>
            </button>
            {fecha && (
                <button
                    type="button"
                    className="birth-picker-clear"
                    aria-label="Borrar fecha"
                    onClick={() => {
                        onChange('');
                        setAbierto(false);
                    }}
                >
                    <FiX />
                </button>
            )}

            {abierto && (
                <PopoverFlotante
                    anclaRef={ref}
                    popRef={popRef}
                    className={`birth-popover theme-${theme}`}
                    role="dialog"
                    aria-label="Elegir fecha de nacimiento"
                >
                    <PanelCalendario
                        value={value}
                        onSelect={seleccionar}
                        min={min}
                        max={max}
                        vistaInicial={fecha ? 'dias' : 'anios'}
                        mesInicial={new Date(hoy.getFullYear() - 30, 0, 1)}
                        cascada={!fecha}
                    />
                </PopoverFlotante>
            )}
        </div>
    );
};

/* =========================================================
   2. SELECTOR DE FECHA DE ENTREVISTA (MINI CALENDARIO DARK)
   ========================================================= */
export const SelectorFechaEntrevista = ({ value = '', onChange }) => {
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);
    const popRef = useRef(null);
    const cerrar = useCallback(() => setAbierto(false), []);
    useCerrarAlSalir([ref, popRef], abierto, cerrar);

    const hoy = useMemo(() => inicioDelDia(new Date()), []);
    const hoyIso = toIsoDate(hoy);
    const fechaSeleccionada = parseIsoDate(value);

    const seleccionarFecha = (iso) => {
        onChange(iso);
        setAbierto(false);
    };

    const sumarDias = (n) => {
        const d = new Date(hoy);
        d.setDate(d.getDate() + n);
        return toIsoDate(d);
    };

    const obtenerProximoLunes = () => {
        const diff = (8 - hoy.getDay()) % 7 || 7;
        return sumarDias(diff);
    };

    const etiquetaMostrar = fechaSeleccionada
        ? fechaSeleccionada.toLocaleDateString('es-CL', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric'
          })
        : 'Seleccionar fecha...';

    return (
        <div className="custom-picker-wrap" ref={ref}>
            <button
                type="button"
                className={`custom-picker-trigger ${abierto ? 'is-open' : ''}`}
                onClick={() => setAbierto(prev => !prev)}
                aria-haspopup="dialog"
                aria-expanded={abierto}
            >
                <span className="picker-trigger-text">{etiquetaMostrar}</span>
                <FiCalendar className="picker-trigger-icon" />
            </button>

            {abierto && (
                <PopoverFlotante
                    anclaRef={ref}
                    popRef={popRef}
                    className="date-popover"
                    role="dialog"
                    aria-label="Elegir fecha de entrevista"
                >
                    <div className="picker-quick-chips">
                        <button type="button" onClick={() => seleccionarFecha(hoyIso)} className={value === hoyIso ? 'active' : ''}>
                            Hoy
                        </button>
                        <button type="button" onClick={() => seleccionarFecha(sumarDias(1))}>
                            Mañana
                        </button>
                        <button type="button" onClick={() => seleccionarFecha(sumarDias(2))}>
                            En 2 días
                        </button>
                        <button type="button" onClick={() => seleccionarFecha(obtenerProximoLunes())}>
                            Próx. Lunes
                        </button>
                    </div>

                    <PanelCalendario value={value} onSelect={seleccionarFecha} min={hoy} />
                </PopoverFlotante>
            )}
        </div>
    );
};

/* =========================================================
   2b. NAVEGADOR MES / AÑO (AGENDA DE ENTREVISTAS)
   ---------------------------------------------------------
   Botón con el mes visible ("Diciembre 2026 ▾") que abre una
   cuadrícula de meses y permite saltar de año en un clic.
   ========================================================= */
export const NavegadorMesAnio = ({ fecha, onChange, className = '' }) => {
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);
    const cerrar = useCallback(() => setAbierto(false), []);
    useCerrarAlSalir(ref, abierto, cerrar);

    return (
        <div className={`mes-anio-nav ${className}`} ref={ref}>
            <button
                type="button"
                className={`mes-anio-trigger ${abierto ? 'is-open' : ''}`}
                onClick={() => setAbierto(prev => !prev)}
                aria-haspopup="dialog"
                aria-expanded={abierto}
                aria-label={`Cambiar mes y año (actual: ${MESES[fecha.getMonth()]} ${fecha.getFullYear()})`}
            >
                <FiCalendar aria-hidden="true" />
                <span>{MESES[fecha.getMonth()]} {fecha.getFullYear()}</span>
                <FiChevronDown className="mes-anio-caret" aria-hidden="true" />
            </button>

            {abierto && (
                <div className="custom-picker-popover mes-anio-popover" role="dialog" aria-label="Elegir mes y año">
                    <PanelCalendario
                        key={`${fecha.getFullYear()}-${fecha.getMonth()}`}
                        nivelMinimo="meses"
                        vistaInicial="meses"
                        mesInicial={fecha}
                        onSelectMes={(nueva) => {
                            onChange(nueva);
                            setAbierto(false);
                        }}
                    />
                </div>
            )}
        </div>
    );
};

/* =========================================================
   3. SELECTOR DE HORA DE ENTREVISTA (BLOQUES + HORA EXACTA)
   ========================================================= */
export const SelectorHoraEntrevista = ({ value = '10:00', onChange }) => {
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);

    const [horaActual, minActual] = (value || '10:00').split(':');

    useEffect(() => {
        const cerrarFuera = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setAbierto(false);
        };
        const cerrarEsc = (e) => {
            if (e.key === 'Escape') setAbierto(false);
        };
        document.addEventListener('mousedown', cerrarFuera);
        document.addEventListener('keydown', cerrarEsc);
        return () => {
            document.removeEventListener('mousedown', cerrarFuera);
            document.removeEventListener('keydown', cerrarEsc);
        };
    }, []);

    const elegirSlot = (slot) => {
        onChange(slot);
        setAbierto(false);
    };

    return (
        <div className="custom-picker-wrap" ref={ref}>
            <button
                type="button"
                className={`custom-picker-trigger ${abierto ? 'is-open' : ''}`}
                onClick={() => setAbierto(prev => !prev)}
            >
                <span className="picker-trigger-text">{value ? `${value} hrs` : 'Seleccionar hora...'}</span>
                <FiClock className="picker-trigger-icon" />
            </button>

            {abierto && (
                <div className="custom-picker-popover time-popover">
                    <div className="time-group-label">Mañana</div>
                    <div className="time-slots-grid">
                        {SLOTS_MANANA.map(slot => (
                            <button
                                key={slot}
                                type="button"
                                className={`time-slot-pill ${value === slot ? 'is-selected' : ''}`}
                                onClick={() => elegirSlot(slot)}
                            >
                                {slot}
                            </button>
                        ))}
                    </div>

                    <div className="time-group-label" style={{ marginTop: '10px' }}>Tarde</div>
                    <div className="time-slots-grid">
                        {SLOTS_TARDE.map(slot => (
                            <button
                                key={slot}
                                type="button"
                                className={`time-slot-pill ${value === slot ? 'is-selected' : ''}`}
                                onClick={() => elegirSlot(slot)}
                            >
                                {slot}
                            </button>
                        ))}
                    </div>

                    <div className="time-exact-row">
                        <span>Hora exacta:</span>
                        <div className="time-exact-selects">
                            <select
                                value={horaActual || '10'}
                                onChange={(e) => onChange(`${e.target.value}:${minActual || '00'}`)}
                            >
                                {Array.from({ length: 14 }, (_, i) => pad2(i + 8)).map(h => (
                                    <option key={h} value={h}>{h}</option>
                                ))}
                            </select>
                            <span>:</span>
                            <select
                                value={minActual || '00'}
                                onChange={(e) => onChange(`${horaActual || '10'}:${e.target.value}`)}
                            >
                                {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};