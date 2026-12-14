import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CarpetaPostulante from './CarpetaPostulante';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn()
    }
}));

const candidatoMock = {
    id: 1,
    nombre: 'Camila Soto',
    rut: '18765432-1',
    correo: 'camila@correo.cl',
    telefono: '+56912345678',
    fechaNacimiento: '1995-05-15',
    familiaCargo: 'Operativo',
    cargoPostulacion: 'Operario de Planta',
    urlCv: 'cv_camila.pdf'
};

const solicitudesMock = [
    {
        id: 50,
        candidatoId: 1,
        nombreCandidato: 'Camila Soto',
        rutCandidato: '18765432-1',
        cargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        estado: 'FINALIZADA',
        nombreResponsable: 'Psicóloga Ana',
        resultadoEvaluacion: 'Apto',
        observacionEvaluacion: 'Excelente disposición y experiencia en planta.',
        recomendacionIa: 'Puntaje: 9/10. Alta compatibilidad operativa.',
        fechaSolicitud: '2026-12-01T10:00:00Z',
        urlCv: 'cv_camila.pdf'
    }
];

const carpetaMock = {
    solicitudId: 50,
    carpeta: 'camila_soto_ab12cd34',
    autorizacionTranscripcion: false,
    archivos: [
        { tipo: 'CV', nombre: 'cv.pdf', disponible: true, descarga: '/api/solicitudes/50/carpeta/cv' },
        { tipo: 'INFORME', nombre: 'informe_psicolaboral.pdf', disponible: true, descarga: '/api/solicitudes/50/carpeta/informe' },
        { tipo: 'ANOTACIONES', nombre: null, disponible: false, descarga: null }
    ]
};

const mockApiCarpeta = (bitacora = []) => {
    api.get.mockImplementation((url) => {
        if (url.endsWith('/bitacora')) return Promise.resolve({ data: bitacora });
        if (url.endsWith('/carpeta')) return Promise.resolve({ data: carpetaMock });
        if (url.includes('/carpeta/')) return Promise.resolve({ data: new Blob(['bytes']) });
        return Promise.resolve({ data: null });
    });
};

const renderCarpeta = (props = {}) => render(
    <CarpetaPostulante
        candidato={candidatoMock}
        solicitudes={solicitudesMock}
        onClose={vi.fn()}
        {...props}
    />
);

const archivoPdf = (nombre = 'anotaciones.pdf', size = 1024) => {
    const f = new File(['%PDF-1.4'], nombre, { type: 'application/pdf' });
    Object.defineProperty(f, 'size', { value: size });
    return f;
};

describe('CarpetaPostulante', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        global.URL.createObjectURL = vi.fn(() => 'blob:carpeta-url');
        global.URL.revokeObjectURL = vi.fn();
    });

    it('consolida datos personales, historial de postulaciones, dictamen y bitácora del backend', async () => {
        mockApiCarpeta([
            { id: 9, tipoEvento: 'CAMBIO_ESTADO', observacion: 'Documentación validada correctamente.', nombreUsuario: 'Psicóloga Ana' }
        ]);

        renderCarpeta({ rol: 'PSICOLOGO' });

        expect(screen.getByText('Camila Soto')).toBeInTheDocument();
        expect(screen.getByText('18765432-1')).toBeInTheDocument();
        expect(screen.getByText(/Dictamen: Apto/i)).toBeInTheDocument();
        expect(await screen.findByText(/Documentación validada correctamente/i)).toBeInTheDocument();
        expect(screen.getByText(/Psicóloga Ana$/, { selector: 'span' })).toBeInTheDocument();
    });

    it('lista los 3 archivos de GET /carpeta y descarga con responseType blob', async () => {
        const user = userEvent.setup();
        mockApiCarpeta();
        renderCarpeta({ rol: 'PSICOLOGO' });

        expect(await screen.findByTestId('archivo-CV')).toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith('/solicitudes/50/carpeta');
        expect(screen.getByTestId('archivo-INFORME')).toHaveTextContent('Disponible · informe_psicolaboral.pdf');
        expect(screen.getByTestId('archivo-ANOTACIONES')).toHaveTextContent('Sin subir');
        expect(screen.queryByRole('button', { name: /Descargar Carpeta Completa/i })).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Descargar Informe psicolaboral/i }));
        await waitFor(() => {
            expect(api.get).toHaveBeenCalledWith('/solicitudes/50/carpeta/informe', { responseType: 'blob' });
        });
        expect(global.URL.createObjectURL).toHaveBeenCalled();
        expect(api.get).not.toHaveBeenCalledWith(expect.stringContaining('carpeta-zip'), expect.anything());
    });

    it('subir anotaciones exige el checkbox y envía autorizacionTranscripcion=true', async () => {
        const user = userEvent.setup();
        const onNotificar = vi.fn();
        mockApiCarpeta();
        api.post.mockResolvedValue({ data: {} });
        renderCarpeta({ rol: 'PSICOLOGO', onNotificar });

        await screen.findByTestId('archivo-ANOTACIONES');
        await user.upload(screen.getByLabelText(/Archivo de anotaciones/i), archivoPdf());

        const botonSubir = screen.getByRole('button', { name: /Subir anotaciones/i });
        expect(botonSubir).toBeDisabled();

        await user.click(screen.getByRole('checkbox'));
        expect(botonSubir).toBeEnabled();
        await user.click(botonSubir);

        await waitFor(() => expect(api.post).toHaveBeenCalled());
        const [url, fd, config] = api.post.mock.calls[0];
        expect(url).toBe('/solicitudes/50/carpeta/anotaciones');
        expect(fd.get('autorizacionTranscripcion')).toBe('true');
        expect(fd.get('archivo').name).toBe('anotaciones.pdf');
        expect(config).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } });
        expect(onNotificar).toHaveBeenCalledWith('Anotaciones / transcripción subido correctamente.', 'success');
    });

    it('el informe muestra "Reemplazar" y valida formato y tamaño junto al campo', async () => {
        const user = userEvent.setup({ applyAccept: false });
        mockApiCarpeta();
        renderCarpeta({ rol: 'ADMIN' });

        await screen.findByTestId('archivo-INFORME');
        const input = screen.getByLabelText(/Archivo del informe/i);

        await user.upload(input, new File(['x'], 'virus.exe'));
        expect(screen.getByText('Formato no permitido. Usa PDF, DOCX.')).toBeInTheDocument();
        expect(input).toHaveAttribute('aria-invalid', 'true');

        await user.upload(input, archivoPdf('grande.pdf', 11 * 1024 * 1024));
        expect(screen.getByText('El archivo supera el máximo de 10 MB.')).toBeInTheDocument();

        await user.upload(input, archivoPdf('informe.pdf'));
        expect(screen.getByRole('button', { name: /Reemplazar informe/i })).toBeEnabled();
        // Selector de archivo con estilo del portal: muestra el nombre elegido
        expect(input).toHaveClass('carpeta-file-input');
        expect(screen.getByTestId('archivo-INFORME')).toHaveTextContent('informe.pdf');
        expect(screen.getByTestId('archivo-ANOTACIONES')).toHaveTextContent('Ningún archivo seleccionado');
    });

    it.each([
        [400, { message: 'El contenido del archivo no corresponde a un PDF' }, 'El contenido del archivo no corresponde a un PDF'],
        [413, {}, 'El archivo supera el máximo de 10 MB.']
    ])('muestra el error %s del backend al subir', async (status, data, mensaje) => {
        const user = userEvent.setup();
        mockApiCarpeta();
        api.post.mockRejectedValue({ response: { status, data } });
        renderCarpeta({ rol: 'PSICOLOGO' });

        await screen.findByTestId('archivo-INFORME');
        await user.upload(screen.getByLabelText(/Archivo del informe/i), archivoPdf('informe.pdf'));
        await user.click(screen.getByRole('button', { name: /Reemplazar informe/i }));

        expect(await screen.findByText(mensaje, { selector: 'span[role="alert"]' })).toBeInTheDocument();
    });

    it('ANALISTA ve CV e informe, pero no anotaciones ni botones de subida', async () => {
        mockApiCarpeta();
        renderCarpeta({ rol: 'ANALISTA' });

        expect(await screen.findByTestId('archivo-INFORME')).toBeInTheDocument();
        expect(screen.queryByTestId('archivo-ANOTACIONES')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Subir|Reemplazar/i })).not.toBeInTheDocument();
    });

    it('JEFATURA no ve la sección de carpeta ni la consulta (rol tomado de la sesión)', async () => {
        localStorage.setItem('usuario', JSON.stringify({ rol: 'JEFATURA' }));
        mockApiCarpeta();
        renderCarpeta({ soloLectura: true });

        await waitFor(() => expect(api.get).toHaveBeenCalledWith('/solicitudes/50/bitacora'));
        expect(screen.queryByTestId('seccion-carpeta')).not.toBeInTheDocument();
        expect(api.get).not.toHaveBeenCalledWith('/solicitudes/50/carpeta');
        expect(screen.queryByRole('button', { name: /Ver CV Adjunto/i })).not.toBeInTheDocument();
        expect(screen.getByText(/Modo consulta/i)).toBeInTheDocument();
    });

    it('muestra el error si GET /carpeta falla y si una descarga falla', async () => {
        api.get.mockImplementation((url) => {
            if (url.endsWith('/bitacora')) return Promise.resolve({ data: [] });
            return Promise.reject({ response: { status: 403 } });
        });
        renderCarpeta({ rol: 'PSICOLOGO' });
        expect(await screen.findByText('Tu rol no tiene permiso para esta acción.')).toBeInTheDocument();
    });

    it('notifica cuando falla la descarga de un archivo', async () => {
        const user = userEvent.setup();
        const onNotificar = vi.fn();
        api.get.mockImplementation((url) => {
            if (url.endsWith('/bitacora')) return Promise.resolve({ data: [] });
            if (url.endsWith('/carpeta')) return Promise.resolve({ data: carpetaMock });
            return Promise.reject({ response: { status: 404, data: { message: 'Archivo no encontrado' } } });
        });
        renderCarpeta({ rol: 'PSICOLOGO', onNotificar });
        await user.click(await screen.findByRole('button', { name: /Descargar Currículum/i }));
        await waitFor(() => expect(onNotificar).toHaveBeenCalledWith('Archivo no encontrado', 'error'));
    });

    it('desde la Bandeja (solo solicitud) pide GET /candidatos/{id} y muestra correo, teléfono y fecha de nacimiento', async () => {
        api.get.mockImplementation((url) => {
            if (url === '/candidatos/1') return Promise.resolve({ data: candidatoMock });
            if (url.endsWith('/bitacora')) return Promise.resolve({ data: [] });
            if (url.endsWith('/carpeta')) return Promise.resolve({ data: carpetaMock });
            return Promise.resolve({ data: null });
        });
        render(
            <CarpetaPostulante
                solicitudActual={solicitudesMock[0]}
                solicitudes={solicitudesMock}
                rol="PSICOLOGO"
                onClose={vi.fn()}
            />
        );

        expect(await screen.findByText('camila@correo.cl')).toBeInTheDocument();
        expect(screen.getByText('+56912345678')).toBeInTheDocument();
        expect(screen.getByText('15-05-1995')).toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith('/candidatos/1');
        expect(screen.queryByText('No registrado')).not.toBeInTheDocument();
    });

    it('no vuelve a pedir el candidato si ya viene completo desde el Directorio', async () => {
        mockApiCarpeta();
        renderCarpeta({ rol: 'PSICOLOGO' });
        await waitFor(() => expect(api.get).toHaveBeenCalledWith('/solicitudes/50/bitacora'));
        expect(api.get).not.toHaveBeenCalledWith('/candidatos/1');
        expect(screen.getByText('15-05-1995')).toBeInTheDocument();
    });

    it('si GET /candidatos/{id} falla, deja "No registrado" sin romper la carpeta', async () => {
        api.get.mockImplementation((url) => {
            if (url.startsWith('/candidatos/')) return Promise.reject({ response: { status: 403 } });
            if (url.endsWith('/bitacora')) return Promise.resolve({ data: [] });
            if (url.endsWith('/carpeta')) return Promise.resolve({ data: carpetaMock });
            return Promise.resolve({ data: null });
        });
        render(
            <CarpetaPostulante
                solicitudActual={solicitudesMock[0]}
                solicitudes={solicitudesMock}
                rol="PSICOLOGO"
                onClose={vi.fn()}
            />
        );

        await waitFor(() => expect(api.get).toHaveBeenCalledWith('/candidatos/1'));
        expect(screen.getAllByText('No registrado').length).toBe(2);
        expect(screen.getByText('No registrada')).toBeInTheDocument();
        expect(screen.getByText('18765432-1')).toBeInTheDocument();
    });
});
