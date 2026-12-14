import React, { useEffect, useMemo, useState } from 'react';
import {
    FiHelpCircle, FiX, FiChevronLeft, FiChevronRight,
    FiCheckCircle, FiCompass, FiArrowRight, FiPieChart,
    FiInbox, FiTrello, FiCalendar, FiUsers, FiBriefcase,
    FiUserPlus, FiPlus, FiLock, FiFolder, FiCpu
} from 'react-icons/fi';

const GUIA_POR_ROL = {
    PSICOLOGO: {
        tituloPortal: 'Portal Psicólogos',
        descripcionRol: 'Gestiona tus postulantes asignados, entrevistas con Google Meet, análisis de CV con IA y dictámenes finales.',
        pasos: [
            {
                id: 'psi-resumen',
                titulo: '1. Resumen y Alertas de Plazos',
                subtitulo: 'Vista general de tu carga y vencimientos',
                descripcion:
                    'En Resumen y Métricas visualizas tus procesos activos, tiempos promedio y el panel de alertas de plazos para priorizar candidatos próximos a vencer o atrasados.',
                consejo: 'Revisa diariamente el panel de plazos para evitar retrasos en evaluaciones.',
                ruta: '/dashboard',
                etiquetaRuta: 'Ir a Resumen y Métricas',
                icono: FiPieChart
            },
            {
                id: 'psi-bandeja',
                titulo: '2. Bandeja sin Asignar',
                subtitulo: 'Toma de nuevas postulaciones',
                descripcion:
                    'Aquí llegan los postulantes ingresados desde el portal público o por Analistas. Haz clic en "Aceptar Postulación" para asignarte un candidato y llevarlo a tu tablero.',
                consejo: 'Solo tú gestionarás los candidatos que aceptes en tu tablero personal.',
                ruta: '/dashboard/bandeja',
                etiquetaRuta: 'Ir a Bandeja sin Asignar',
                icono: FiInbox
            },
            {
                id: 'psi-kanban',
                titulo: '3. Mi Tablero Kanban y Análisis IA',
                subtitulo: 'Flujo de etapas y revisión de CV',
                descripcion:
                    'Arrastra tarjetas entre Nuevas Postulaciones, Pendientes de Revisión y En Evaluación Psicológica. Al pasar a revisión, la IA analiza el CV y sugiere preguntas para entrevista.',
                consejo: 'El puntaje IA es orientativo; siempre requiere tu validación profesional.',
                ruta: '/dashboard/kanban',
                etiquetaRuta: 'Ir a Mi Tablero Kanban',
                icono: FiTrello
            },
            {
                id: 'psi-entrevistas',
                titulo: '4. Agenda de Entrevistas y Google Meet',
                subtitulo: 'Agendamiento obligatorio antes de evaluar',
                descripcion:
                    'Para pasar un candidato a "En Evaluación Psicológica" debes agendar su entrevista. El sistema genera el enlace de Google Meet y notifica automáticamente al postulante.',
                consejo: 'Puedes consultar toda tu agenda semanal en la vista Mis Entrevistas.',
                ruta: '/dashboard/calendario',
                etiquetaRuta: 'Ir a Mis Entrevistas',
                icono: FiCalendar
            },
            {
                id: 'psi-carpeta',
                titulo: '5. Bitácora, Carpeta y Dictamen Final',
                subtitulo: 'Trazabilidad completa y cierre',
                descripcion:
                    'Dentro de cada ficha puedes registrar notas en la bitácora, enviar correos, descargar la Carpeta Completa del Postulante y emitir el dictamen final (Apto / No Apto).',
                consejo: 'Al guardar el dictamen, la solicitud pasa a Finalizadas en modo archivado.',
                ruta: '/dashboard/finalizadas',
                etiquetaRuta: 'Ver Finalizadas',
                icono: FiFolder
            }
        ]
    },
    ADMIN: {
        tituloPortal: 'Portal Administración',
        descripcionRol: 'Supervisión global del equipo, vacantes laborales, usuarios, métricas y trazabilidad completa.',
        pasos: [
            {
                id: 'adm-resumen',
                titulo: '1. Métricas Globales del Equipo',
                subtitulo: 'Control de carga por psicólogo y plazos SLA',
                descripcion:
                    'Visualiza el rendimiento consolidado de todo el equipo de selección, distribución por áreas de AquaChile y alertas de postulaciones atrasadas.',
                consejo: 'Usa los indicadores por psicólogo para equilibrar la carga de trabajo.',
                ruta: '/dashboard',
                etiquetaRuta: 'Ir a Resumen y Métricas',
                icono: FiPieChart
            },
            {
                id: 'adm-kanban',
                titulo: '2. Supervisión Multi-Tablero Kanban',
                subtitulo: 'Filtro por psicólogo y reasignación',
                descripcion:
                    'En el Tablero Kanban puedes filtrar por cualquier psicólogo del equipo, revisar análisis de IA, devolver casos a la bandeja o eliminar solicitudes duplicadas.',
                consejo: 'Puedes filtrar simultáneamente por área, fecha y evaluador responsable.',
                ruta: '/dashboard/kanban',
                etiquetaRuta: 'Ir a Tablero Kanban',
                icono: FiTrello
            },
            {
                id: 'adm-ofertas',
                titulo: '3. Gestión de Ofertas Laborales',
                subtitulo: 'Borradores, Publicadas y Cerradas',
                descripcion:
                    'Crea nuevas vacantes como Borrador, publícalas en el portal público o ciérralas cuando se completen los cupos sin perder su historial de postulantes.',
                consejo: 'Solo las ofertas en estado "Publicada" aparecen en la bolsa pública.',
                ruta: '/dashboard/ofertas',
                etiquetaRuta: 'Ir a Gestión de Ofertas',
                icono: FiBriefcase
            },
            {
                id: 'adm-equipo',
                titulo: '4. Gestión de Equipo y Roles',
                subtitulo: 'Control de accesos y permisos',
                descripcion:
                    'Administra las cuentas de Psicólogos, Analistas, Jefaturas y Administradores, activando o desactivando accesos según las necesidades de RRHH.',
                consejo: 'Asigna el rol JEFATURA a gerentes o líderes que solo requieran consulta.',
                ruta: '/dashboard/equipo',
                etiquetaRuta: 'Ir a Gestión de Equipo',
                icono: FiUserPlus
            },
            {
                id: 'adm-carpeta',
                titulo: '5. Directorio y Carpeta del Postulante',
                subtitulo: 'Expediente consolidado descargable',
                descripcion:
                    'Desde el Directorio de Candidatos o desde cualquier ficha puedes editar datos personales y descargar la Carpeta Completa con historial, CV y dictámenes.',
                consejo: 'La carpeta consolida todas las postulaciones históricas de un mismo RUT.',
                ruta: '/dashboard/candidatos',
                etiquetaRuta: 'Ir a Directorio Candidatos',
                icono: FiFolder
            }
        ]
    },
    ANALISTA: {
        tituloPortal: 'Portal Analista',
        descripcionRol: 'Ingreso de postulaciones, seguimiento del avance en el tablero y consulta del directorio.',
        pasos: [
            {
                id: 'ana-resumen',
                titulo: '1. Resumen General de Procesos',
                subtitulo: 'Visibilidad del estado de las vacantes',
                descripcion:
                    'Consulta el avance global de las postulaciones ingresadas y los tiempos de respuesta por área operativa o administrativa.',
                consejo: 'Verifica rápidamente cuántas postulaciones siguen pendientes de asignación.',
                ruta: '/dashboard',
                etiquetaRuta: 'Ir a Resumen y Métricas',
                icono: FiPieChart
            },
            {
                id: 'ana-nueva',
                titulo: '2. Ingreso de Nueva Postulación',
                subtitulo: 'Carga de antecedentes y CV en PDF',
                descripcion:
                    'Registra candidatos recibidos por canales internos o ferias laborales adjuntando su CV en PDF. Quedarán disponibles de inmediato en la Bandeja sin Asignar.',
                consejo: 'Valida que el RUT y correo estén correctos antes de registrar.',
                ruta: '/dashboard/nueva-postulacion',
                etiquetaRuta: 'Ir a Nueva Postulación',
                icono: FiPlus
            },
            {
                id: 'ana-kanban',
                titulo: '3. Seguimiento en Tablero Kanban',
                subtitulo: 'Monitoreo por etapa y psicólogo',
                descripcion:
                    'Consulta en tiempo real en qué etapa se encuentra cada candidato y qué psicólogo lo tiene asignado, sin alterar el flujo de evaluación psicológica.',
                consejo: 'Usa el buscador por RUT o nombre para responder consultas de clientes internos.',
                ruta: '/dashboard/kanban',
                etiquetaRuta: 'Ir a Tablero Kanban',
                icono: FiTrello
            },
            {
                id: 'ana-directorio',
                titulo: '4. Directorio de Candidatos y Carpetas',
                subtitulo: 'Actualización de contacto y expedientes',
                descripcion:
                    'Accede al historial completo de postulantes registrados, actualiza sus datos de contacto si es necesario y descarga su carpeta consolidada.',
                consejo: 'Puedes filtrar el directorio por estado actual de postulación o área.',
                ruta: '/dashboard/candidatos',
                etiquetaRuta: 'Ir a Directorio Candidatos',
                icono: FiUsers
            }
        ]
    },
    JEFATURA: {
        tituloPortal: 'Portal Jefatura',
        descripcionRol: 'Acceso ejecutivo en modo solo consulta para seguimiento de procesos, plazos y dictámenes.',
        pasos: [
            {
                id: 'jef-resumen',
                titulo: '1. Indicadores y Panel de Plazos',
                subtitulo: 'Control ejecutivo del avance de selección',
                descripcion:
                    'Visualiza las métricas generales, el cumplimiento de plazos por área y el estado de avance de los procesos abiertos para tu gerencia o planta.',
                consejo: 'Identifica rápidamente procesos críticos o con demoras en evaluación.',
                ruta: '/dashboard',
                etiquetaRuta: 'Ir a Resumen y Métricas',
                icono: FiPieChart
            },
            {
                id: 'jef-kanban',
                titulo: '2. Tablero Kanban en Modo Consulta',
                subtitulo: 'Visibilidad por etapa y responsable',
                descripcion:
                    'Revisa en qué fase se encuentra cada candidato y quién es el psicólogo responsable. Por resguardo de confidencialidad, el tablero opera en solo lectura.',
                consejo: 'Filtra por área o psicólogo para revisar tus vacantes prioritarias.',
                ruta: '/dashboard/kanban',
                etiquetaRuta: 'Ir a Tablero Kanban',
                icono: FiTrello
            },
            {
                id: 'jef-finalizadas',
                titulo: '3. Dictámenes y Postulaciones Finalizadas',
                subtitulo: 'Consulta de resultados psicolaborales',
                descripcion:
                    'Accede a los procesos cerrados para revisar el dictamen final (Apto, Apto con Observaciones o No Apto) y las conclusiones emitidas por el psicólogo.',
                consejo: 'Puedes exportar la ficha resumen o la carpeta de consulta del postulante.',
                ruta: '/dashboard/finalizadas',
                etiquetaRuta: 'Ir a Finalizadas',
                icono: FiCpu
            },
            {
                id: 'jef-confidencialidad',
                titulo: '4. Resguardo de Confidencialidad',
                subtitulo: 'Política de acceso por perfil Jefatura',
                descripcion:
                    'Para proteger la privacidad de los datos sensibles, el CV original y la edición de evaluaciones están restringidos al equipo de Selección.',
                consejo: 'Si requieres antecedentes adicionales, contacta al psicólogo asignado.',
                ruta: '/dashboard/candidatos',
                etiquetaRuta: 'Ir a Directorio Candidatos',
                icono: FiLock
            }
        ]
    }
};

const TutorialGuiado = ({
    rol = 'PSICOLOGO',
    usuarioId,
    isOpen,
    onClose,
    onNavegar
}) => {
    const rolNormalizado = GUIA_POR_ROL[rol] ? rol : 'PSICOLOGO';
    const guia = GUIA_POR_ROL[rolNormalizado];
    const storageKey = `aquachile_tutorial_visto_${rolNormalizado}_${usuarioId ?? 'default'}`;

    const [abiertoAuto, setAbiertoAuto] = useState(false);
    const [pasoActual, setPasoActual] = useState(0);
    const [noMostrarMas, setNoMostrarMas] = useState(true);

    // Determina si debe abrirse automáticamente la primera vez que ingresa el rol
    useEffect(() => {
        if (typeof isOpen === 'boolean') return;
        try {
            const yaVisto = localStorage.getItem(storageKey);
            if (!yaVisto) {
                setAbiertoAuto(true);
            }
        } catch {
            // Ignora errores de almacenamiento en entornos restringidos
        }
    }, [storageKey, isOpen]);

    const visible = typeof isOpen === 'boolean' ? isOpen : abiertoAuto;

    useEffect(() => {
        if (visible) {
            setPasoActual(0);
        }
    }, [visible, rolNormalizado]);

    const pasos = useMemo(() => guia.pasos || [], [guia]);
    const totalPasos = pasos.length;
    const paso = pasos[pasoActual] || pasos[0];

    if (!visible || !paso) return null;

    const marcarComoVisto = () => {
        if (!noMostrarMas) return;
        try {
            localStorage.setItem(storageKey, 'true');
        } catch {
            // Ignora errores de almacenamiento
        }
    };

    const cerrarTutorial = () => {
        marcarComoVisto();
        setAbiertoAuto(false);
        if (typeof onClose === 'function') {
            onClose();
        }
    };

    const irAPaso = (indice) => {
        if (indice < 0 || indice >= totalPasos) return;
        setPasoActual(indice);
    };

    const handleNavegarPaso = () => {
        const rutaDestino = paso.ruta;
        cerrarTutorial();
        if (rutaDestino && typeof onNavegar === 'function') {
            onNavegar(rutaDestino);
        }
    };

    const IconoPaso = paso.icono || FiCompass;
    const esPrimerPaso = pasoActual === 0;
    const esUltimoPaso = pasoActual === totalPasos - 1;
    const porcentajeProgreso = Math.round(((pasoActual + 1) / totalPasos) * 100);

    return (
        <div className="modal-overlay" onClick={cerrarTutorial}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="tutorial-guiado-titulo"
                className="modern-create-modal"
                style={{ maxWidth: '620px' }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* CABECERA */}
                <div className="create-modal-header">
                    <div className="create-header-title">
                        <div className="create-icon-badge">
                            <FiCompass />
                        </div>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <h3 id="tutorial-guiado-titulo" style={{ margin: 0 }}>
                                    Guía Rápida — {guia.tituloPortal}
                                </h3>
                                <span
                                    style={{
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        backgroundColor: 'rgba(56, 189, 248, 0.16)',
                                        color: '#7dd3fc',
                                        border: '1px solid rgba(56, 189, 248, 0.35)'
                                    }}
                                >
                                    Rol: {rolNormalizado}
                                </span>
                            </div>
                            <p>{guia.descripcionRol}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="trello-modal-close"
                        aria-label="Cerrar tutorial"
                        onClick={cerrarTutorial}
                    >
                        <FiX />
                    </button>
                </div>

                {/* BARRA DE PROGRESO + INDICADORES DE PASO */}
                <div style={{ padding: '14px 24px 0 24px' }}>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '12px',
                            color: '#94a3b8',
                            marginBottom: '6px'
                        }}
                    >
                        <span>
                            Paso <strong>{pasoActual + 1}</strong> de <strong>{totalPasos}</strong>
                        </span>
                        <span>{porcentajeProgreso}% completado</span>
                    </div>

                    <div
                        style={{
                            width: '100%',
                            height: '6px',
                            backgroundColor: 'rgba(148, 163, 184, 0.2)',
                            borderRadius: '999px',
                            overflow: 'hidden',
                            marginBottom: '12px'
                        }}
                    >
                        <div
                            style={{
                                width: `${porcentajeProgreso}%`,
                                height: '100%',
                                backgroundColor: '#38bdf8',
                                transition: 'width 0.25s ease'
                            }}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {pasos.map((item, idx) => {
                            const activo = idx === pasoActual;
                            const completado = idx < pasoActual;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    aria-label={`Ir al paso ${idx + 1}`}
                                    onClick={() => irAPaso(idx)}
                                    style={{
                                        padding: '4px 10px',
                                        borderRadius: '999px',
                                        fontSize: '11.5px',
                                        fontWeight: activo ? 700 : 500,
                                        cursor: 'pointer',
                                        border: activo
                                            ? '1px solid #38bdf8'
                                            : '1px solid rgba(148, 163, 184, 0.28)',
                                        backgroundColor: activo
                                            ? 'rgba(56, 189, 248, 0.2)'
                                            : completado
                                                ? 'rgba(16, 185, 129, 0.14)'
                                                : 'rgba(15, 23, 42, 0.6)',
                                        color: activo ? '#e0f2fe' : completado ? '#6ee7b7' : '#94a3b8'
                                    }}
                                >
                                    {idx + 1}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* CONTENIDO DEL PASO ACTUAL */}
                <div style={{ padding: '18px 24px' }}>
                    <div
                        style={{
                            backgroundColor: 'rgba(15, 23, 42, 0.75)',
                            border: '1px solid rgba(56, 189, 248, 0.28)',
                            borderRadius: '12px',
                            padding: '18px'
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                            <div
                                style={{
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '10px',
                                    backgroundColor: 'rgba(2, 132, 199, 0.22)',
                                    color: '#38bdf8',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '20px',
                                    flexShrink: 0
                                }}
                            >
                                <IconoPaso />
                            </div>
                            <div>
                                <h4 style={{ margin: 0, fontSize: '16px', color: '#f8fafc' }}>
                                    {paso.titulo}
                                </h4>
                                <span style={{ fontSize: '12.5px', color: '#38bdf8' }}>
                                    {paso.subtitulo}
                                </span>
                            </div>
                        </div>

                        <p style={{ margin: '10px 0 14px 0', fontSize: '14px', lineHeight: 1.6, color: '#e2e8f0' }}>
                            {paso.descripcion}
                        </p>

                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '8px',
                                backgroundColor: 'rgba(2, 132, 199, 0.12)',
                                border: '1px solid rgba(56, 189, 248, 0.25)',
                                borderRadius: '8px',
                                padding: '10px 12px',
                                fontSize: '12.5px',
                                color: '#bae6fd'
                            }}
                        >
                            <FiHelpCircle style={{ marginTop: '2px', flexShrink: 0 }} />
                            <span>
                                <strong>Consejo práctico:</strong> {paso.consejo}
                            </span>
                        </div>

                        {paso.ruta && (
                            <div style={{ marginTop: '14px' }}>
                                <button
                                    type="button"
                                    className="btn-table-view"
                                    onClick={handleNavegarPaso}
                                >
                                    <FiArrowRight /> {paso.etiquetaRuta || 'Ir a esta sección'}
                                </button>
                            </div>
                        )}
                    </div>

                    <label
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            marginTop: '14px',
                            fontSize: '12.5px',
                            color: '#94a3b8',
                            cursor: 'pointer'
                        }}
                    >
                        <input
                            type="checkbox"
                            checked={noMostrarMas}
                            onChange={(e) => setNoMostrarMas(e.target.checked)}
                        />
                        No volver a abrir automáticamente al iniciar sesión
                    </label>
                </div>

                {/* PIE CON NAVEGACIÓN */}
                <div className="create-modal-footer" style={{ justifyContent: 'space-between' }}>
                    <button
                        type="button"
                        className="btn-cancelar"
                        onClick={cerrarTutorial}
                    >
                        Omitir tutorial
                    </button>

                    <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                            type="button"
                            className="btn-table-view"
                            disabled={esPrimerPaso}
                            onClick={() => irAPaso(pasoActual - 1)}
                        >
                            <FiChevronLeft /> Anterior
                        </button>

                        {!esUltimoPaso ? (
                            <button
                                type="button"
                                className="btn-guardar-modern"
                                onClick={() => irAPaso(pasoActual + 1)}
                            >
                                Siguiente <FiChevronRight style={{ verticalAlign: '-2px' }} />
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="btn-guardar-modern"
                                onClick={cerrarTutorial}
                            >
                                <FiCheckCircle style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                                Finalizar recorrido
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TutorialGuiado;