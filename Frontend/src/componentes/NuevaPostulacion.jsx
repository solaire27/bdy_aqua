import React, { useEffect, useState } from 'react';
import {
    FiUserPlus, FiCreditCard, FiUser, FiCalendar, FiPhone,
    FiMail, FiBriefcase, FiUploadCloud, FiAlertCircle,
    FiCheckCircle, FiInbox, FiFileText, FiInfo
} from 'react-icons/fi';
import api from '../services/api';
import { SelectorFechaNacimiento } from './SelectorFecha';

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const OPCIONES_CARGOS_BASE = {
    Operativo: ['Operario de Planta', 'Asistente de Producción', 'Técnico de Mantenimiento', 'Operario de Grúa'],
    Administrativo: ['Asistente Administrativo', 'Analista Contable', 'Recepcionista', 'Ejecutivo de RRHH'],
    Jefatura: ['Jefe de Turno', 'Jefe de Planta', 'Supervisor de Área', 'Jefe de Logística'],
    Gerencia: ['Gerente de Operaciones', 'Gerente Comercial', 'Gerente de Finanzas'],
    TI: ['Desarrollador Java', 'Analista de Sistemas', 'Soporte TI', 'Ingeniero DevOps']
};

const NuevaPostulacion = ({
    opcionesCargos = OPCIONES_CARGOS_BASE,
    puedeVerBandeja = false,
    onPostulacionCreada,
    onIrABandeja
}) => {
    const [cargosDisponibles, setCargosDisponibles] = useState(opcionesCargos);
    const primeraFamiliaInicial = Object.keys(opcionesCargos)[0] || 'Operativo';

    const [formData, setFormData] = useState({
        rut: '',
        nombre: '',
        fechaNacimiento: '',
        correo: '',
        telefono: '',
        familiaCargo: primeraFamiliaInicial,
        cargoPostulacion: (opcionesCargos[primeraFamiliaInicial] || [])[0] || ''
    });

    const [cvFile, setCvFile] = useState(null);
    const [fileInputKey, setFileInputKey] = useState(0);
    const [erroresCampos, setErroresCampos] = useState({});
    const [errorGeneral, setErrorGeneral] = useState('');
    const [exitoInfo, setExitoInfo] = useState(null);
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        const cargarOfertas = async () => {
            try {
                const { data } = await api.get('/ofertas/public');
                if (Array.isArray(data) && data.length > 0) {
                    const agrupados = data.reduce((acc, oferta) => {
                        const fam = oferta.familiaCargo || 'General';
                        if (!acc[fam]) acc[fam] = [];
                        if (!acc[fam].includes(oferta.tituloCargo)) {
                            acc[fam].push(oferta.tituloCargo);
                        }
                        return acc;
                    }, {});
                    const familias = Object.keys(agrupados);
                    if (familias.length > 0) {
                        setCargosDisponibles(agrupados);
                        setFormData(prev => ({
                            ...prev,
                            familiaCargo: familias[0],
                            cargoPostulacion: agrupados[familias[0]][0] || ''
                        }));
                    }
                }
            } catch (err) {
                console.error('No se pudieron cargar ofertas activas, usando respaldo:', err);
            }
        };

        cargarOfertas();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setErrorGeneral('');
        setErroresCampos(prev => ({ ...prev, [name]: null }));

        if (name === 'familiaCargo') {
            const lista = cargosDisponibles[value] || [];
            setFormData(prev => ({
                ...prev,
                familiaCargo: value,
                cargoPostulacion: lista[0] || ''
            }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const [arrastrando, setArrastrando] = useState(false);

    // Valida y guarda el CV, venga del selector de archivos o de arrastrar y soltar.
    const procesarArchivoCv = (archivo, input) => {
        setErrorGeneral('');
        if (!archivo) {
            setCvFile(null);
            return;
        }

        const esPdf =
            archivo.type === 'application/pdf' ||
            archivo.name.toLowerCase().endsWith('.pdf');

        if (!esPdf) {
            setCvFile(null);
            if (input) input.value = '';
            setErroresCampos(prev => ({
                ...prev,
                cvFile: 'Solo se permiten archivos en formato PDF.'
            }));
            return;
        }

        if (archivo.size > MAX_PDF_SIZE_BYTES) {
            setCvFile(null);
            if (input) input.value = '';
            setErroresCampos(prev => ({
                ...prev,
                cvFile: 'El archivo PDF supera el tamaño máximo permitido de 5 MB.'
            }));
            return;
        }

        setCvFile(archivo);
        setErroresCampos(prev => ({ ...prev, cvFile: null }));
    };

    const handleFileChange = (e) => procesarArchivoCv(e.target.files[0], e.target);

    const handleDragOver = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        if (!arrastrando) setArrastrando(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        if (!e.currentTarget.contains(e.relatedTarget)) setArrastrando(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setArrastrando(false);
        procesarArchivoCv(e.dataTransfer.files?.[0], null);
    };

    const validar = () => {
        const errores = {};
        const rutRegex = /^[0-9]+-[0-9kK]{1}$/;
        const phoneRegex = /^\+?[0-9\s]{8,15}$/;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formData.rut.trim()) {
            errores.rut = 'El RUT es obligatorio.';
        } else if (!rutRegex.test(formData.rut.trim())) {
            errores.rut = 'Formato inválido sin puntos y con guion (Ej: 12345678-9).';
        }

        if (!formData.nombre.trim()) {
            errores.nombre = 'El nombre completo es obligatorio.';
        }

        if (!formData.fechaNacimiento) {
            errores.fechaNacimiento = 'La fecha de nacimiento es obligatoria.';
        }

        if (!formData.correo.trim()) {
            errores.correo = 'El correo electrónico es obligatorio.';
        } else if (!emailRegex.test(formData.correo.trim())) {
            errores.correo = 'Ingresa un correo electrónico válido.';
        }

        if (!formData.telefono.trim()) {
            errores.telefono = 'El teléfono es obligatorio.';
        } else if (!phoneRegex.test(formData.telefono.trim())) {
            errores.telefono = 'Formato inválido (Ej: +56912345678).';
        }

        if (!cvFile) {
            errores.cvFile = 'Debes adjuntar el Currículum Vitae en PDF.';
        } else if (cvFile.size > MAX_PDF_SIZE_BYTES) {
            errores.cvFile = 'El archivo supera el tamaño máximo permitido de 5 MB.';
        }

        setErroresCampos(errores);
        return Object.keys(errores).length === 0;
    };

    const limpiarFormulario = () => {
        const primeraFam = Object.keys(cargosDisponibles)[0] || 'Operativo';
        setFormData({
            rut: '',
            nombre: '',
            fechaNacimiento: '',
            correo: '',
            telefono: '',
            familiaCargo: primeraFam,
            cargoPostulacion: (cargosDisponibles[primeraFam] || [])[0] || ''
        });
        setCvFile(null);
        setFileInputKey(prev => prev + 1);
        setErroresCampos({});
        setErrorGeneral('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setExitoInfo(null);
        setErrorGeneral('');

        if (!validar()) return;

        setGuardando(true);

        try {
            const payload = {
                ...formData,
                rut: formData.rut.trim(),
                nombre: formData.nombre.trim(),
                correo: formData.correo.trim(),
                telefono: formData.telefono.trim()
            };

            const data = new FormData();
            data.append('candidato', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
            data.append('cv', cvFile);

            await api.post('/postulaciones/public', data, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            setExitoInfo({
                nombre: payload.nombre,
                cargo: payload.cargoPostulacion,
                familia: payload.familiaCargo
            });

            limpiarFormulario();

            if (typeof onPostulacionCreada === 'function') {
                await onPostulacionCreada(payload);
            }
        } catch (error) {
            console.error('Error al registrar postulación:', error);
            setErrorGeneral(
                error.response?.data?.message ||
                'No se pudo registrar la postulación. Verifica que el RUT no tenga ya una solicitud para este mismo cargo.'
            );
        } finally {
            setGuardando(false);
        }
    };

    const familias = Object.keys(cargosDisponibles);
    const cargosDeFamilia = cargosDisponibles[formData.familiaCargo] || [];

    return (
        <main className="overview-container">
            <div className="overview-welcome">
                <div>
                    <h1>Registrar Nueva Postulación</h1>
                    <p>
                        Ingresa manualmente un nuevo candidato con sus antecedentes y CV en PDF. La postulación quedará disponible en la{' '}
                        <strong>Bandeja sin Asignar</strong>.
                    </p>
                </div>
                {puedeVerBandeja && typeof onIrABandeja === 'function' && (
                    <button type="button" className="btn-go-board" onClick={onIrABandeja}>
                        <FiInbox /> Ir a Bandeja sin Asignar
                    </button>
                )}
            </div>

            {exitoInfo && (
                <div className="module-success-banner new-post-success-banner">
                    <FiCheckCircle />
                    <div>
                        <strong>Postulación registrada con éxito:</strong> {exitoInfo.nombre} para el cargo de{' '}
                        <strong>{exitoInfo.cargo}</strong> ({exitoInfo.familia}) ya se encuentra en la Bandeja sin Asignar.
                    </div>
                </div>
            )}

            {errorGeneral && (
                <div className="create-error-banner" role="alert">
                    <FiAlertCircle />
                    <span>{errorGeneral}</span>
                </div>
            )}

            <section className="recent-candidates-card nueva-postulacion-card">
                <div className="nueva-post-info-strip">
                    <FiInfo />
                    <span>
                        Este formulario replica el registro del portal público. Una vez ingresado, un psicólogo deberá aceptar el caso desde la{' '}
                        <strong>Bandeja sin Asignar</strong> para llevarlo a su Tablero Kanban.
                    </span>
                </div>

                <form onSubmit={handleSubmit} className="create-modal-form" noValidate>
                    <div className="nueva-post-section-heading">
                        <FiUser /> <span>Datos Personales del Candidato</span>
                    </div>

                    <div className="create-form-grid-2">
                        <div className="create-field">
                            <label htmlFor="np-rut">
                                <FiCreditCard /> RUT <span>*</span>
                            </label>
                            <input
                                id="np-rut"
                                type="text"
                                name="rut"
                                value={formData.rut}
                                onChange={handleChange}
                                placeholder="12345678-9"
                                maxLength={12}
                                className={erroresCampos.rut ? 'field-input-error' : ''}
                                aria-invalid={Boolean(erroresCampos.rut)}
                                aria-describedby={erroresCampos.rut ? 'nuevapostulacion-erroresCampos-rut-error' : undefined}
                            />
                            {erroresCampos.rut && (
                                <span id="nuevapostulacion-erroresCampos-rut-error" className="field-inline-error" role="alert">
                                    <FiAlertCircle /> {erroresCampos.rut}
                                </span>
                            )}
                        </div>

                        <div className="create-field">
                            <label htmlFor="np-nombre">
                                <FiUser /> Nombre Completo <span>*</span>
                            </label>
                            <input
                                id="np-nombre"
                                type="text"
                                name="nombre"
                                value={formData.nombre}
                                onChange={handleChange}
                                placeholder="Ej: María González"
                                className={erroresCampos.nombre ? 'field-input-error' : ''}
                                aria-invalid={Boolean(erroresCampos.nombre)}
                                aria-describedby={erroresCampos.nombre ? 'nuevapostulacion-erroresCampos-nombre-error' : undefined}
                            />
                            {erroresCampos.nombre && (
                                <span id="nuevapostulacion-erroresCampos-nombre-error" className="field-inline-error" role="alert">
                                    <FiAlertCircle /> {erroresCampos.nombre}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="create-form-grid-2">
                        <div className="create-field">
                            <label htmlFor="np-fecha">
                                <FiCalendar /> Fecha de Nacimiento <span>*</span>
                            </label>
                            <SelectorFechaNacimiento
                                id="np-fecha"
                                value={formData.fechaNacimiento}
                                theme="dark"
                                hasError={Boolean(erroresCampos.fechaNacimiento)}
                                onChange={(val) => {
                                    setErrorGeneral('');
                                    setErroresCampos(prev => ({ ...prev, fechaNacimiento: null }));
                                    setFormData(prev => ({ ...prev, fechaNacimiento: val }));
                                }}
                            />
                            {erroresCampos.fechaNacimiento && (
                                <span id="nuevapostulacion-erroresCampos-fechaNacimiento-error" className="field-inline-error" role="alert">
                                    <FiAlertCircle /> {erroresCampos.fechaNacimiento}
                                </span>
                            )}
                        </div>

                        <div className="create-field">
                            <label htmlFor="np-telefono">
                                <FiPhone /> Teléfono <span>*</span>
                            </label>
                            <input
                                id="np-telefono"
                                type="text"
                                name="telefono"
                                value={formData.telefono}
                                onChange={handleChange}
                                placeholder="+56912345678"
                                maxLength={15}
                                className={erroresCampos.telefono ? 'field-input-error' : ''}
                                aria-invalid={Boolean(erroresCampos.telefono)}
                                aria-describedby={erroresCampos.telefono ? 'nuevapostulacion-erroresCampos-telefono-error' : undefined}
                            />
                            {erroresCampos.telefono && (
                                <span id="nuevapostulacion-erroresCampos-telefono-error" className="field-inline-error" role="alert">
                                    <FiAlertCircle /> {erroresCampos.telefono}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="create-field">
                        <label htmlFor="np-correo">
                            <FiMail /> Correo Electrónico <span>*</span>
                        </label>
                        <input
                            id="np-correo"
                            type="email"
                            name="correo"
                            value={formData.correo}
                            onChange={handleChange}
                            placeholder="ejemplo@correo.com"
                            className={erroresCampos.correo ? 'field-input-error' : ''}
                            aria-invalid={Boolean(erroresCampos.correo)}
                            aria-describedby={erroresCampos.correo ? 'nuevapostulacion-erroresCampos-correo-error' : undefined}
                        />
                        {erroresCampos.correo && (
                            <span id="nuevapostulacion-erroresCampos-correo-error" className="field-inline-error" role="alert">
                                <FiAlertCircle /> {erroresCampos.correo}
                            </span>
                        )}
                    </div>

                    <div className="nueva-post-section-heading">
                        <FiBriefcase /> <span>Detalles de la Postulación</span>
                    </div>

                    <div className="create-form-grid-2">
                        <div className="create-field">
                            <label htmlFor="np-familia">
                                <FiBriefcase /> Familia de Cargo <span>*</span>
                            </label>
                            <select
                                id="np-familia"
                                name="familiaCargo"
                                value={formData.familiaCargo}
                                onChange={handleChange}
                            >
                                {familias.map(fam => (
                                    <option key={fam} value={fam}>{fam}</option>
                                ))}
                            </select>
                        </div>

                        <div className="create-field">
                            <label htmlFor="np-cargo">
                                <FiBriefcase /> Cargo al que Postula <span>*</span>
                            </label>
                            <select
                                id="np-cargo"
                                name="cargoPostulacion"
                                value={formData.cargoPostulacion}
                                onChange={handleChange}
                            >
                                {cargosDeFamilia.map(c => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="nueva-post-section-heading">
                        <FiFileText /> <span>Documentación</span>
                    </div>

                    <div className="create-field">
                        <label htmlFor="np-cv-upload">
                            <FiUploadCloud /> Currículum Vitae (PDF, máx. 5 MB) <span>*</span>
                        </label>
                        <label
                            htmlFor="np-cv-upload"
                            className={`modern-cv-dropzone ${erroresCampos.cvFile ? 'dropzone-error' : ''} ${arrastrando ? 'is-dragging' : ''}`}
                            onDragOver={handleDragOver}
                            onDragEnter={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            data-testid="cv-dropzone"
                        >
                            <input
                                key={fileInputKey}
                                id="np-cv-upload"
                                type="file"
                                accept=".pdf,application/pdf"
                                onChange={handleFileChange}
                                style={{ display: 'none' }}
                            />
                            <FiUploadCloud className="dropzone-icon" />
                            <div className="dropzone-texts">
                                <strong>
                                    {cvFile
                                        ? `${cvFile.name} (${(cvFile.size / (1024 * 1024)).toFixed(2)} MB)`
                                        : arrastrando
                                            ? 'Suelta el PDF para adjuntarlo'
                                            : 'Haz clic o arrastra aquí el CV en formato PDF (máx. 5 MB)'}
                                </strong>
                                <span>La IA analizará el currículum automáticamente cuando avance a "Pendientes de Revisión"</span>
                            </div>
                        </label>
                        {erroresCampos.cvFile && (
                            <span id="nuevapostulacion-erroresCampos-cvFile-error" className="field-inline-error" role="alert">
                                <FiAlertCircle /> {erroresCampos.cvFile}
                            </span>
                        )}
                    </div>

                    <div className="create-modal-footer">
                        <button
                            type="button"
                            className="btn-cancelar"
                            onClick={limpiarFormulario}
                            disabled={guardando}
                        >
                            Limpiar Campos
                        </button>
                        <button
                            type="submit"
                            className="btn-guardar-modern"
                            disabled={guardando}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                        >
                            <FiUserPlus />
                            {guardando ? 'Registrando Postulación...' : 'Registrar Postulación'}
                        </button>
                    </div>
                </form>
            </section>
        </main>
    );
};

export default NuevaPostulacion;