import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import DirectorioCandidatos from './DirectorioCandidatos';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        put: vi.fn()
    }
}));

const candidatosMock = [
    {
        id: 1,
        nombre: 'Camila Soto',
        rut: '18765432-1',
        correo: 'camila@correo.cl',
        telefono: '+56912345678',
        fechaNacimiento: '1995-05-15',
        familiaCargo: 'Operativo',
        cargoPostulacion: 'Operario de Planta',
        urlCv: 'cv_camila.pdf'
    },
    {
        id: 2,
        nombre: 'Pedro Tapia',
        rut: '16543210-K',
        correo: 'pedro@correo.cl',
        telefono: null,
        fechaNacimiento: null,
        familiaCargo: 'TI',
        cargoPostulacion: 'Desarrollador Java',
        urlCv: null
    }
];

const solicitudesMock = [
    {
        id: 50,
        candidatoId: 1,
        nombreCandidato: 'Camila Soto',
        rutCandidato: '18765432-1',
        cargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        estado: 'FINALIZADA',
        resultadoEvaluacion: 'Apto',
        fechaSolicitud: new Date().toISOString()
    }
];

describe('DirectorioCandidatos', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        api.get.mockImplementation((url) => {
            if (url === '/candidatos') {
                return Promise.resolve({ data: candidatosMock });
            }
            if (url.includes('/bitacora')) {
                return Promise.resolve({ data: [] });
            }
            if (url.endsWith('/carpeta')) {
                return Promise.resolve({
                    data: {
                        solicitudId: 50,
                        archivos: [
                            { tipo: 'CV', nombre: 'cv.pdf', disponible: true },
                            { tipo: 'INFORME', nombre: null, disponible: false },
                            { tipo: 'ANOTACIONES', nombre: null, disponible: false }
                        ]
                    }
                });
            }
            if (url.includes('/carpeta/')) {
                return Promise.resolve({ data: new Blob(['pdf'], { type: 'application/pdf' }) });
            }
            return Promise.resolve({ data: [] });
        });
        api.put.mockResolvedValue({ data: {} });
    });

    it('carga candidatos, filtra por fecha, estado, área y texto, y permite editar un registro', async () => {
        const user = userEvent.setup();

        render(
            <DirectorioCandidatos
                obtenerIniciales={(n) => n.slice(0, 2).toUpperCase()}
                solicitudes={solicitudesMock}
                areasDisponibles={['Operativo', 'TI']}
            />
        );

        expect(await screen.findByText('Camila Soto')).toBeInTheDocument();
        expect(screen.getByText('Pedro Tapia')).toBeInTheDocument();

        // Filtrar por fecha Hoy
        await user.click(screen.getByRole('button', { name: 'Hoy' }));
        expect(screen.queryByText('Pedro Tapia')).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Todas' }));

        const btnFinalizada = screen.queryByRole('button', { name: /Finalizada/i });
        if (btnFinalizada) {
            await user.click(btnFinalizada);
            await user.click(screen.getByRole('button', { name: /Limpiar filtros/i }));
        }

        // Filtrar por área TI
        const btnAreaTi = Array.from(document.querySelectorAll('.area-filter-pill')).find(b =>
            b.textContent.includes('TI')
        );
        await user.click(btnAreaTi);
        expect(screen.queryByText('Camila Soto')).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Limpiar filtros/i }));

        // Buscar por texto
        await user.type(screen.getByPlaceholderText(/Buscar por nombre/i), 'Camila');
        expect(screen.queryByText('Pedro Tapia')).not.toBeInTheDocument();
        await user.click(document.querySelector('.clear-input-btn'));

        // Abrir modal de edición y guardar
        const botonesEditar = screen.getAllByRole('button', { name: /Editar/i });
        await user.click(botonesEditar[0]);

        expect(await screen.findByText(/Editar Candidato #1/i)).toBeInTheDocument();

        const inputsModal = document.querySelectorAll('.modern-create-modal input');
        if (inputsModal.length >= 4) {
            await user.clear(inputsModal[3]);
            await user.type(inputsModal[3], '+56987654321');
        }

        await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

        await waitFor(() => {
            expect(api.put).toHaveBeenCalledWith(
                '/candidatos/1',
                expect.objectContaining({ rut: '18765432-1' })
            );
        });
    });

    it('muestra validaciones inline por campo al editar un candidato con datos vacíos o inválidos', async () => {
        const user = userEvent.setup();

        render(
            <DirectorioCandidatos
                obtenerIniciales={(n) => n.slice(0, 2).toUpperCase()}
                solicitudes={solicitudesMock}
                areasDisponibles={['Operativo', 'TI']}
            />
        );

        expect(await screen.findByText('Pedro Tapia')).toBeInTheDocument();

        // Pedro Tapia tiene fechaNacimiento: null
        const botonesEditar = screen.getAllByRole('button', { name: /Editar/i });
        await user.click(botonesEditar[1]);

        expect(await screen.findByText(/Editar Candidato #2/i)).toBeInTheDocument();

        const inputRut = screen.getByLabelText(/RUT/i);
        const inputCorreo = screen.getByLabelText(/Correo Electrónico/i);
        const inputTelefono = screen.getByLabelText(/Teléfono/i);

        await user.clear(inputRut);
        await user.type(inputRut, '16.543.210-K');
        await user.clear(inputCorreo);
        await user.type(inputCorreo, 'correo-malo');
        await user.type(inputTelefono, '12');

        await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

        expect(screen.getByText(/Formato inválido sin puntos y con guion/i)).toBeInTheDocument();
        expect(screen.getByText(/Ingresa un correo electrónico válido/i)).toBeInTheDocument();
        expect(screen.getByText(/Formato inválido \(Ej: \+56912345678\)/i)).toBeInTheDocument();
        expect(screen.getByText(/La fecha de nacimiento es obligatoria/i)).toBeInTheDocument();
        expect(api.put).not.toHaveBeenCalled();
    });

    it('abre la carpeta del postulante y descarga el CV desde /carpeta/cv', async () => {
        const user = userEvent.setup();
        global.URL.createObjectURL = vi.fn(() => 'blob:zip-url');
        global.URL.revokeObjectURL = vi.fn();

        render(
            <DirectorioCandidatos
                obtenerIniciales={(n) => n.slice(0, 2).toUpperCase()}
                solicitudes={solicitudesMock}
                areasDisponibles={['Operativo', 'TI']}
            />
        );

        expect(await screen.findByText('Camila Soto')).toBeInTheDocument();

        const botonesCarpeta = screen.getAllByRole('button', { name: /Ver Carpeta/i });
        await user.click(botonesCarpeta[0]);

        expect(await screen.findByText(/Carpeta del Postulante/i)).toBeInTheDocument();

        await user.click(await screen.findByRole('button', { name: /Descargar Currículum/i }));

        await waitFor(() => {
            expect(api.get).toHaveBeenCalledWith(expect.stringMatching(/^\/solicitudes\/\d+\/carpeta\/cv$/), {
                responseType: 'blob'
            });
        });
    });

    it('muestra banner de error si falla la carga inicial', async () => {
        api.get.mockRejectedValueOnce({ response: { data: { message: 'Error de red' } } });

        render(<DirectorioCandidatos obtenerIniciales={() => 'AC'} />);
        expect(await screen.findByText('Error de red')).toBeInTheDocument();
    });

    it('cubre filtros de Semana/Mes, apertura de carpeta y error al editar', async () => {
        const user = userEvent.setup();
        const createObjectURLMock = vi.fn(() => 'blob:mock-url');
        const revokeObjectURLMock = vi.fn();
        global.URL.createObjectURL = createObjectURLMock;
        global.URL.revokeObjectURL = revokeObjectURLMock;

        render(
            <DirectorioCandidatos
                obtenerIniciales={(n) => n.slice(0, 2).toUpperCase()}
                solicitudes={solicitudesMock}
                areasDisponibles={['Operativo', 'TI']}
            />
        );

        expect(await screen.findByText('Camila Soto')).toBeInTheDocument();

        const btnSemana = screen.queryByRole('button', { name: /Últimos 7 días/i });
        if (btnSemana) await user.click(btnSemana);
        const btnMes = screen.queryByRole('button', { name: /Este mes/i });
        if (btnMes) await user.click(btnMes);
        await user.click(screen.getByRole('button', { name: 'Todas' }));

        const btnVer = screen.queryAllByRole('button', { name: /Ver|Historial|Detalle/i })[0];
        if (btnVer) {
            await user.click(btnVer);
            const btnCerrar = screen.queryByRole('button', { name: /Cerrar/i });
            if (btnCerrar) await user.click(btnCerrar);
        }

        api.put.mockRejectedValueOnce({ response: { data: { message: 'RUT duplicado' } } });
        const botonesEditar = screen.getAllByRole('button', { name: /Editar/i });
        await user.click(botonesEditar[0]);
        await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

        const btnCancelar = screen.queryByRole('button', { name: /Cancelar/i });
        if (btnCancelar) await user.click(btnCancelar);
    });
});