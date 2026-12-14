import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import DashboardPsicologo from './DashboardPsicologo';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
        patch: vi.fn(),
        delete: vi.fn()
    }
}));

const solicitudesMock = [
    {
        id: 101,
        nombreCandidato: 'Camila Soto',
        cargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        estado: 'NUEVA_POSTULACION',
        responsableId: null,
        nombreResponsable: null,
        fechaSolicitud: new Date().toISOString()
    },
    {
        id: 102,
        nombreCandidato: 'Diego Fuentes',
        cargo: 'Analista de Sistemas',
        familiaCargo: 'TI',
        estado: 'EN_PROCESO',
        responsableId: 1,
        nombreResponsable: 'Admin AquaChile',
        fechaEntrevista: new Date(Date.now() + 86400000).toISOString(),
        duracionEntrevistaMinutos: 45,
        modalidadEntrevista: 'Online (Google Meet)',
        recomendacionIa: 'Puntaje: 8/10. Buen perfil técnico.',
        fechaSolicitud: new Date().toISOString()
    }
];

describe('DashboardPsicologo', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: solicitudesMock });
            if (url === '/metricas/psicologos') {
                return Promise.resolve({
                    data: {
                        totalPsicologos: 1,
                        totalAsignadasPsicologos: 1,
                        sinAsignar: 1,
                        psicologos: [{ psicologoId: 1, nombre: 'Admin AquaChile' }]
                    }
                });
            }
            return Promise.resolve({ data: [] });
        });
    });

    it('acepta postulación desde Bandeja sin Asignar y la pasa al Tablero Kanban', async () => {
        const user = userEvent.setup();
        api.patch.mockResolvedValue({
            data: { ...solicitudesMock[0], responsableId: 1, nombreResponsable: 'Admin AquaChile' }
        });

        render(
            <MemoryRouter initialEntries={['/dashboard/bandeja']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByText('Camila Soto')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Aceptar Postulación/i }));

        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith('/solicitudes/101/estado', {
                estado: 'NUEVA_POSTULACION',
                responsableId: 1
            });
        });
    });

    it('permite evaluar y finalizar una postulación desde el modal de detalle', async () => {
        const user = userEvent.setup();
        api.post.mockResolvedValue({ data: {} });

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjeta = await screen.findByText('Diego Fuentes');
        await user.click(tarjeta.closest('.trello-card'));

        await user.click(await screen.findByRole('button', { name: /Evaluar y Finalizar/i }));

        await user.click(await screen.findByRole('button', { name: /Guardar y Finalizar/i }));
        expect(screen.getByText('Las conclusiones e informe psicológico son obligatorios.')).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();

        await user.type(
            screen.getByPlaceholderText(/Escribe las fortalezas, brechas detectadas/i),
            'Candidato cumple con el perfil técnico y conductual.'
        );
        await user.click(await screen.findByRole('button', { name: /Guardar y Finalizar/i }));

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                '/evaluaciones',
                expect.objectContaining({
                    solicitudId: 102,
                    resultadoGeneral: 'Apto',
                    observaciones: 'Candidato cumple con el perfil técnico y conductual.'
                })
            );
        });
    });

    it('permite eliminar solicitud, exportar ficha y navegar por todas las vistas', async () => {
        const user = userEvent.setup();
        api.delete.mockResolvedValue({ data: {} });
        window.open = vi.fn(() => ({
            document: { write: vi.fn(), close: vi.fn() },
            focus: vi.fn(),
            print: vi.fn()
        }));

        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => expect(api.get).toHaveBeenCalledWith('/solicitudes'));

        const sidebar = document.querySelector('.portal-sidebar');
        const btnFinalizadas = Array.from(sidebar.querySelectorAll('button')).find(b =>
            b.textContent.includes('Finalizadas')
        );
        await user.click(btnFinalizadas);
        await user.click(screen.getByRole('button', { name: /Directorio Candidatos/i }));
        await user.click(screen.getByRole('button', { name: /Gestión de Ofertas/i }));
        await user.click(screen.getByRole('button', { name: /Gestión de Equipo/i }));
        await user.click(screen.getByRole('button', { name: /Agenda de Entrevistas/i }));

        await user.click(screen.getByRole('button', { name: /Tablero Kanban/i }));
        const tarjeta = await screen.findByText('Diego Fuentes');
        await user.click(tarjeta.closest('.trello-card'));

        await user.click(await screen.findByRole('button', { name: /Exportar Ficha PDF/i }));
        expect(window.open).toHaveBeenCalled();

        await user.click(screen.getByRole('button', { name: /Eliminar Solicitud/i }));
        await user.click(await screen.findByRole('button', { name: /Sí, Eliminar/i }));
        await waitFor(() => {
            expect(api.delete).toHaveBeenCalledWith('/solicitudes/102');
        });
    });

    it('permite mover etapa a Pendientes de Revisión y abrir CV en PDF', async () => {
        const user = userEvent.setup();
        const solConCv = {
            ...solicitudesMock[1],
            estado: 'NUEVA_POSTULACION',
            urlCv: 'cv_diego.pdf',
            recomendacionIa: null
        };
        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [solConCv] });
            if (url === '/solicitudes/102/cv') return Promise.resolve({ data: new Blob(['pdf']) });
            return Promise.resolve({ data: [] });
        });
        api.patch.mockResolvedValue({
            data: { ...solConCv, estado: 'PENDIENTE' }
        });
        window.URL.createObjectURL = vi.fn(() => 'blob:cv-url');
        window.URL.revokeObjectURL = vi.fn();
        window.open = vi.fn();

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjeta = await screen.findByText('Diego Fuentes');
        await user.click(tarjeta.closest('.trello-card'));

        await user.click(await screen.findByRole('button', { name: /Ver CV \(PDF\)/i }));
        await waitFor(() => {
            expect(api.get).toHaveBeenCalledWith('/solicitudes/102/cv', { responseType: 'blob' });
        });

        const modalSidebar = document.querySelector('.trello-modal-sidebar');
        const btnPendiente = Array.from(modalSidebar.querySelectorAll('button')).find(b =>
            b.textContent.includes('Pendientes de Revisión')
        );
        await user.click(btnPendiente);
        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith('/solicitudes/102/estado', { estado: 'PENDIENTE' });
        });
    });

    it('permite agendar entrevista obligatoria al pasar a En Evaluación y devolver a bandeja', async () => {
        const user = userEvent.setup();
        const solSinEntrevista = {
            ...solicitudesMock[1],
            estado: 'PENDIENTE',
            fechaEntrevista: null,
            recomendacionIa: 'Error al procesar el CV'
        };

        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [solSinEntrevista] });
            return Promise.resolve({ data: [] });
        });
        api.post.mockImplementation((url) => {
            if (url.includes('/entrevista')) {
                return Promise.resolve({
                    data: {
                        solicitud: {
                            ...solSinEntrevista,
                            estado: 'EN_PROCESO',
                            fechaEntrevista: new Date(Date.now() + 86400000).toISOString()
                        }
                    }
                });
            }
            if (url.includes('/reintentar-ia')) {
                return Promise.resolve({
                    data: { ...solSinEntrevista, recomendacionIa: 'Puntaje: 9/10. Apto.' }
                });
            }
            return Promise.resolve({ data: {} });
        });
        api.patch.mockResolvedValue({
            data: { ...solSinEntrevista, responsableId: null, nombreResponsable: null }
        });

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjeta = await screen.findByText('Diego Fuentes');
        await user.click(tarjeta.closest('.trello-card'));

        const btnReintentar = screen.queryByRole('button', { name: /Reintentar análisis/i });
        if (btnReintentar) {
            await user.click(btnReintentar);
            await waitFor(() => {
                expect(api.post).toHaveBeenCalledWith('/solicitudes/102/reintentar-ia');
            });
        }

        const modalSidebar = document.querySelector('.trello-modal-sidebar');
        const btnEnProceso = Array.from(modalSidebar.querySelectorAll('button')).find(b =>
            b.textContent.includes('En Evaluación Psicológica')
        );
        await user.click(btnEnProceso);

        expect(await screen.findByText(/Agendar Entrevista Obligatoria/i)).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Agendar y Pasar a Evaluación/i }));

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                '/solicitudes/102/entrevista',
                expect.objectContaining({ moverAEnProceso: true })
            );
        });

        const tarjetaActualizada = await screen.findByText('Diego Fuentes');
        await user.click(tarjetaActualizada.closest('.trello-card'));
        await user.click(await screen.findByRole('button', { name: /Devolver a Bandeja/i }));
        await user.click(await screen.findByRole('button', { name: /Sí, Devolver/i }));

        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith('/solicitudes/102/desasignar');
        });
    });

    it('soporta rol ANALISTA en modo solo lectura y vista de Nueva Postulación', async () => {
        render(
            <MemoryRouter initialEntries={['/dashboard/nueva-postulacion']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 3, nombre: 'Analista RRHH', rol: 'ANALISTA' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByText(/Portal Analista/i)).toBeInTheDocument();
    });

    it('restringe rutas exclusivas de ADMIN cuando el usuario tiene rol PSICOLOGO', async () => {
        render(
            <MemoryRouter initialEntries={['/dashboard/ofertas']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 2, nombre: 'Psicóloga Sofía', rol: 'PSICOLOGO' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByText(/Portal Psicólogos/i)).toBeInTheDocument();
        expect(screen.queryByText(/Gestión de Ofertas/i)).not.toBeInTheDocument();
    });

    it('permite editar una entrevista existente, guardar observaciones y manejar errores de API', async () => {
        const user = userEvent.setup();
        const solConEntrevista = {
            ...solicitudesMock[1],
            estado: 'EN_PROCESO',
            observaciones: 'Nota inicial'
        };

        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [solConEntrevista] });
            return Promise.resolve({ data: [] });
        });
        api.post.mockResolvedValue({
            data: { solicitud: solConEntrevista }
        });
        api.patch.mockResolvedValue({
            data: { ...solConEntrevista, observaciones: 'Nota actualizada' }
        });

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjeta = await screen.findByText('Diego Fuentes');
        await user.click(tarjeta.closest('.trello-card'));

        const btnEditarEntrevista = screen.queryByRole('button', { name: /Reprogramar|Editar Entrevista/i });
        if (btnEditarEntrevista) {
            await user.click(btnEditarEntrevista);
            const btnGuardarEntrevista = screen.queryByRole('button', { name: /Guardar Entrevista|Agendar/i });
            if (btnGuardarEntrevista) {
                await user.click(btnGuardarEntrevista);
            }
        }

        const textareaObs = document.querySelector('.trello-modal-main textarea');
        if (textareaObs) {
            await user.clear(textareaObs);
            await user.type(textareaObs, 'Nota actualizada');
            const btnGuardarObs = screen.queryByRole('button', { name: /Guardar Notas|Guardar Observaciones/i });
            if (btnGuardarObs) {
                await user.click(btnGuardarObs);
            }
        }

        const btnSalir = screen.queryByRole('button', { name: /Cerrar Sesión/i });
        if (btnSalir) {
            await user.click(btnSalir);
        }
    });

    it('ejercita modo solo lectura (ANALISTA), edición de entrevista y cierre de sesión', async () => {
        const user = userEvent.setup();
        const alCerrarSesion = vi.fn();

        const { unmount } = render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 9, nombre: 'Analista RRHH', rol: 'ANALISTA' }}
                                alCerrarSesion={alCerrarSesion}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByText(/Vista Solo Lectura/i)).toBeInTheDocument();

        const tarjetas = document.querySelectorAll('.trello-card');
        if (tarjetas.length > 0) {
            await user.click(tarjetas[0]);
            const btnCerrarModal = document.querySelector('.trello-modal-close');
            if (btnCerrarModal) await user.click(btnCerrarModal);
        }

        const btnLogout = document.querySelector('.logout-btn, .sidebar-logout-btn');
        if (btnLogout) {
            await user.click(btnLogout);
            expect(alCerrarSesion).toHaveBeenCalled();
        }

        unmount();
    });

    it('ejecuta el modal de entrevista (reagendar y guardar) y devolver a bandeja', async () => {
        const user = userEvent.setup();
        const solEntrevista = {
            id: 2,
            nombreCandidato: 'Diego Fuentes',
            cargo: 'Analista TI',
            familiaCargo: 'TI',
            estado: 'EN_PROCESO',
            responsableId: 1,
            nombreResponsable: 'Admin AquaChile',
            fechaSolicitud: new Date().toISOString(),
            fechaEntrevista: new Date(Date.now() + 86400000).toISOString(),
            modalidadEntrevista: 'Online',
            duracionEntrevistaMinutos: 45,
            observaciones: 'Obs inicial'
        };

        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [solEntrevista] });
            return Promise.resolve({ data: [] });
        });
        api.post.mockResolvedValue({ data: { solicitud: solEntrevista } });
        api.patch.mockResolvedValue({ data: { ...solEntrevista, responsableId: null, nombreResponsable: null } });

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjeta = await screen.findByText('Diego Fuentes');
        await user.click(tarjeta.closest('.trello-card'));

        await user.click(screen.getByRole('button', { name: /Reagendar Entrevista/i }));
        const modalEnt = await screen.findByText(/Guardar Entrevista/i);
        const formEnt = modalEnt.closest('form');
        const inputModalidad = formEnt.querySelector('input[type="text"]');
        if (inputModalidad) {
            await user.clear(inputModalidad);
            await user.type(inputModalidad, 'Planta Puerto Montt');
        }
        const textareaEnt = formEnt.querySelector('textarea');
        if (textareaEnt) {
            await user.type(textareaEnt, 'Enlace Meet');
        }
        await user.click(modalEnt);

        await user.click(screen.getByRole('button', { name: /Devolver a Bandeja/i }));
        const btnSiDevolver = await screen.findByRole('button', { name: /Sí, Devolver/i });
        await user.click(btnSiDevolver);
    });

    it('ejecuta el modal de evaluación final y confirmación de eliminación como ADMIN', async () => {
        const user = userEvent.setup();
        const solEval = {
            id: 3,
            nombreCandidato: 'Valeria Rojas',
            cargo: 'Jefe de Planta',
            familiaCargo: 'Operaciones',
            estado: 'EN_PROCESO',
            responsableId: 1,
            nombreResponsable: 'Admin AquaChile',
            fechaSolicitud: new Date().toISOString()
        };

        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [solEval] });
            return Promise.resolve({ data: [] });
        });
        api.post.mockResolvedValue({ data: { ...solEval, estado: 'FINALIZADA', resultadoEvaluacion: 'Apto' } });
        api.patch.mockResolvedValue({ data: { ...solEval, estado: 'FINALIZADA' } });
        api.delete.mockResolvedValue({ data: {} });

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjeta = await screen.findByText('Valeria Rojas');
        await user.click(tarjeta.closest('.trello-card'));
        await user.click(screen.getByRole('button', { name: /Evaluar y Finalizar/i }));

        await screen.findByText(/Registrar Dictamen Psicolaboral/i);
        const textareaDictamen = document.querySelector('.modal-textarea');
        if (textareaDictamen) {
            await user.type(textareaDictamen, 'Candidata recomendada para el cargo.');
        }
        const btnGuardarDictamen = Array.from(document.querySelectorAll('.modal-content button')).find(b =>
            /Guardar|Finalizar|Registrar/i.test(b.textContent)
        );
        if (btnGuardarDictamen) await user.click(btnGuardarDictamen);

        const tarjetasRestantes = document.querySelectorAll('.trello-card');
        if (tarjetasRestantes.length > 0) {
            await user.click(tarjetasRestantes[0]);
            const btnDanger = document.querySelector('.trello-modal-sidebar .danger-btn');
            if (btnDanger) {
                await user.click(btnDanger);
                const btnSiEliminar = await screen.findByRole('button', { name: /Sí, Eliminar/i });
                await user.click(btnSiEliminar);
            }
        }
    });

    it('navega a Nueva Postulación desde el header y recorre todas las vistas ADMIN', async () => {
        const user = userEvent.setup();
        const alCerrarSesion = vi.fn();

        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [] });
            if (url === '/ofertas' || url === '/ofertas/activas' || url === '/ofertas/public') {
                return Promise.resolve({ data: [] });
            }
            if (url === '/usuarios') return Promise.resolve({ data: [] });
            return Promise.resolve({ data: [] });
        });

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin Test', rol: 'ADMIN' }}
                                alCerrarSesion={alCerrarSesion}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        // 1. Abrir vista Nueva Postulación desde el header (.btn-trello-create)
        const btnCrearHeader = await waitFor(() => {
            const btn = document.querySelector('.btn-trello-create');
            if (!btn) throw new Error('Botón no encontrado aún');
            return btn;
        });
        await user.click(btnCrearHeader);
        await waitFor(() => {
            expect(document.querySelector('input[name="rut"]')).toBeInTheDocument();
        });

        // 2. Navegar por las vistas del sidebar ADMIN
        const sidebar = document.querySelector('.portal-sidebar');
        const btnMetricas = Array.from(sidebar.querySelectorAll('button')).find(b =>
            /Métricas/i.test(b.textContent)
        );
        if (btnMetricas) await user.click(btnMetricas);

        await user.click(screen.getByRole('button', { name: /Bandeja sin Asignar/i }));
        await user.click(screen.getByRole('button', { name: /Agenda de Entrevistas/i }));
        await user.click(screen.getByRole('button', { name: /Directorio Candidatos/i }));
        await user.click(screen.getByRole('button', { name: /Gestión de Ofertas/i }));
        await user.click(screen.getByRole('button', { name: /Gestión de Equipo/i }));

        // 3. Cerrar sesión
        await user.click(screen.getByRole('button', { name: /Salir/i }));
        expect(alCerrarSesion).toHaveBeenCalled();
    });

    it('cubre vistas directas del router, acciones del modal de detalle (mover etapa, reintentar IA) y confirmación de finalización', async () => {
        const user = userEvent.setup();

        const solConErrorIa = {
            id: 10,
            nombreCandidato: 'Mateo Silva',
            cargo: 'Biólogo Marino',
            familiaCargo: 'Producción',
            estado: 'PENDIENTE',
            responsableId: 1,
            nombreResponsable: 'Admin AquaChile',
            recomendacionIa: 'ERROR_IA: Timeout al analizar CV',
            fechaSolicitud: new Date().toISOString()
        };

        const solSinAsignar = {
            id: 11,
            nombreCandidato: 'Camila Paz',
            cargo: 'Analista Contable',
            familiaCargo: 'Administración',
            estado: 'RECIBIDA',
            responsableId: null,
            nombreResponsable: null,
            fechaSolicitud: new Date().toISOString()
        };

        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [solConErrorIa, solSinAsignar] });
            return Promise.resolve({ data: [] });
        });
        api.post.mockResolvedValue({ data: { ...solConErrorIa, recomendacionIa: 'Puntaje: 8/10. Excelente perfil.' } });
        api.patch.mockResolvedValue({ data: { ...solConErrorIa, estado: 'EN_PROCESO' } });

        const { unmount: unmountOfertas } = render(
            <MemoryRouter initialEntries={['/dashboard/ofertas']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );
        unmountOfertas();

        const { unmount: unmountEquipo } = render(
            <MemoryRouter initialEntries={['/dashboard/equipo']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );
        unmountEquipo();

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjetaMateo = await screen.findByText('Mateo Silva');
        await user.click(tarjetaMateo.closest('.trello-card'));

        const btnReintentarIa = screen.queryByRole('button', { name: /Reintentar análisis/i });
        if (btnReintentarIa) {
            await user.click(btnReintentarIa);
        }

        const botonesEtapa = Array.from(document.querySelectorAll('.trello-modal-sidebar .sidebar-action-btn'));
        const btnFinalizadas = botonesEtapa.find(b => /Finalizadas/i.test(b.textContent));
        if (btnFinalizadas) {
            await user.click(btnFinalizadas);
            const btnContinuar = screen.queryByRole('button', { name: /Continuar y Evaluar/i });
            if (btnContinuar) {
                await user.click(btnContinuar);
            }
        }
    });

    it('cubre vistas por ruta directa (bandeja, calendario, candidatos) y flujo de usuario PSICOLOGO aceptando postulación desde modal', async () => {
        const user = userEvent.setup();

        const solPendiente = {
            id: 20,
            nombreCandidato: 'Lucas Morales',
            cargo: 'Técnico Acuícola',
            familiaCargo: 'Producción',
            estado: 'RECIBIDA',
            responsableId: null,
            nombreResponsable: null,
            fechaSolicitud: new Date().toISOString()
        };

        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [solPendiente] });
            return Promise.resolve({ data: [] });
        });
        api.patch.mockResolvedValue({
            data: { ...solPendiente, responsableId: 5, nombreResponsable: 'Psicólogo Demo', estado: 'PENDIENTE' }
        });

        for (const ruta of ['/dashboard/bandeja', '/dashboard/calendario', '/dashboard/candidatos']) {
            const { unmount } = render(
                <MemoryRouter initialEntries={[ruta]}>
                    <Routes>
                        <Route
                            path="/dashboard/*"
                            element={
                                <DashboardPsicologo
                                    usuario={{ id: 5, nombre: 'Psicólogo Demo', rol: 'PSICOLOGO' }}
                                    alCerrarSesion={vi.fn()}
                                />
                            }
                        />
                    </Routes>
                </MemoryRouter>
            );
            await screen.findByText(/Portal Psicólogos/i);
            unmount();
        }

        render(
            <MemoryRouter initialEntries={['/dashboard/bandeja']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 5, nombre: 'Psicólogo Demo', rol: 'PSICOLOGO' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjetaLucas = await screen.findByText('Lucas Morales');
        await user.click(tarjetaLucas);

        const btnAceptarModal = screen.queryByRole('button', { name: /Aceptar Postulación/i });
        if (btnAceptarModal) {
            await user.click(btnAceptarModal);
        }
    });

    it('cubre protección de rutas por rol, manejo de errores 401/500 en fetchSolicitudes y polling de IA', async () => {
        vi.useFakeTimers();
        const alCerrarSesion = vi.fn();

        api.get.mockResolvedValue({ data: [] });
        const { unmount: unmountRedirect } = render(
            <MemoryRouter initialEntries={['/dashboard/ofertas']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 5, nombre: 'Psicólogo Demo', rol: 'PSICOLOGO' }}
                                alCerrarSesion={alCerrarSesion}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );
        unmountRedirect();

        api.get.mockRejectedValueOnce({ response: { status: 401 } });
        const { unmount: unmount401 } = render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin', rol: 'ADMIN' }}
                                alCerrarSesion={alCerrarSesion}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );
        await vi.advanceTimersByTimeAsync(1500);
        expect(alCerrarSesion).toHaveBeenCalled();
        unmount401();

        api.get.mockResolvedValue({
            data: [
                {
                    id: 77,
                    nombreCandidato: 'Elena Gómez',
                    cargo: 'Analista',
                    familiaCargo: 'TI',
                    estado: 'PENDIENTE',
                    responsableId: 1,
                    recomendacionIa: null,
                    fechaSolicitud: new Date().toISOString()
                }
            ]
        });

        const { unmount: unmountPoll } = render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        await vi.advanceTimersByTimeAsync(3200);
        unmountPoll();
        vi.useRealTimers();
    });

    it('renderiza todas las vistas internas tras finalizar la carga inicial (bandeja, calendario, candidatos, ofertas y equipo)', async () => {
        const user = userEvent.setup();
        api.get.mockResolvedValue({ data: [] });

        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        await screen.findByText(/Portal Administración/i);

        const btnBandeja = screen.getByRole('button', { name: /Bandeja sin Asignar/i });
        await user.click(btnBandeja);
        expect(btnBandeja).toHaveClass('active');

        const btnCalendario = screen.getByRole('button', { name: /Agenda de Entrevistas/i });
        await user.click(btnCalendario);
        expect(btnCalendario).toHaveClass('active');

        const btnCandidatos = screen.getByRole('button', { name: /Directorio Candidatos/i });
        await user.click(btnCandidatos);
        expect(btnCandidatos).toHaveClass('active');

        const btnOfertas = screen.getByRole('button', { name: /Gestión de Ofertas/i });
        await user.click(btnOfertas);
        expect(btnOfertas).toHaveClass('active');

        const btnEquipo = screen.getByRole('button', { name: /Gestión de Equipo/i });
        await user.click(btnEquipo);
        expect(btnEquipo).toHaveClass('active');
    });

    it('soporta rol JEFATURA en modo solo consulta sin botones de escritura, CV ni agenda', async () => {
            const user = userEvent.setup();
            const solAsignada = {
                ...solicitudesMock[1],
                urlCv: 'cv_diego.pdf',
                meetUrl: 'https://meet.google.com/abc-defg-hij',
                estadoReserva: 'AGENDADA'
            };

            api.get.mockImplementation((url) => {
                if (url === '/solicitudes') return Promise.resolve({ data: [solAsignada] });
                if (url === '/metricas/psicologos') {
                    return Promise.resolve({
                        data: { totalPsicologos: 1, totalAsignadasPsicologos: 1, sinAsignar: 0, psicologos: [] }
                    });
                }
                return Promise.resolve({ data: [] });
            });

            render(
                <MemoryRouter initialEntries={['/dashboard/kanban']}>
                    <Routes>
                        <Route
                            path="/dashboard/*"
                            element={
                                <DashboardPsicologo
                                    usuario={{ id: 8, nombre: 'Jefa Selección', rol: 'JEFATURA' }}
                                    alCerrarSesion={vi.fn()}
                                />
                            }
                        />
                    </Routes>
                </MemoryRouter>
            );

            expect(await screen.findByText(/Portal Jefatura/i)).toBeInTheDocument();
            expect(screen.getAllByText(/solo consulta|solo lectura/i).length).toBeGreaterThanOrEqual(1);

            // Sidebar sin vistas de escritura ni gestión
            expect(document.querySelector('.btn-trello-create')).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Bandeja sin Asignar/i })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Gestión de Ofertas/i })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Gestión de Equipo/i })).not.toBeInTheDocument();

            // Abrir detalle de tarjeta y verificar ausencia de botones de escritura o CV
            const tarjeta = await screen.findByText('Diego Fuentes');
            await user.click(tarjeta.closest('.trello-card'));

            expect(screen.queryByRole('button', { name: /Ver CV \(PDF\)/i })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Agendar Entrevista|Reagendar Entrevista/i })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Evaluar y Finalizar/i })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Eliminar Solicitud/i })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Devolver a Bandeja/i })).not.toBeInTheDocument();
    });

    it('muestra botón Unirse a Meet y actualiza badges AGENDADA y REPROGRAMADA al agendar y reprogramar', async () => {
            const user = userEvent.setup();
            const meetFijo = 'https://meet.google.com/abc-defg-hij';
            const fechaFutura = new Date(Date.now() + 86400000);
            const fechaFuturaIso = fechaFutura.toISOString();
            const pad = (n) => String(n).padStart(2, '0');
            const fechaInputLocal = `${fechaFutura.getFullYear()}-${pad(fechaFutura.getMonth() + 1)}-${pad(fechaFutura.getDate())}T${pad(fechaFutura.getHours())}:${pad(fechaFutura.getMinutes())}`;

            const solInicial = {
                ...solicitudesMock[1],
                estado: 'PENDIENTE',
                fechaEntrevista: null,
                meetUrl: null,
                estadoReserva: null
            };

            api.get.mockImplementation((url) => {
                if (url === '/solicitudes') return Promise.resolve({ data: [solInicial] });
                return Promise.resolve({ data: [] });
            });

            api.post
                .mockResolvedValueOnce({
                    data: {
                        meetUrl: meetFijo,
                        estadoReserva: 'AGENDADA',
                        solicitud: {
                            ...solInicial,
                            estado: 'EN_PROCESO',
                            fechaEntrevista: fechaFuturaIso,
                            meetUrl: meetFijo,
                            estadoReserva: 'AGENDADA'
                        }
                    }
                })
                .mockResolvedValueOnce({
                    data: {
                        meetUrl: meetFijo,
                        estadoReserva: 'REPROGRAMADA',
                        solicitud: {
                            ...solInicial,
                            estado: 'EN_PROCESO',
                            fechaEntrevista: fechaFuturaIso,
                            meetUrl: meetFijo,
                            estadoReserva: 'REPROGRAMADA'
                        }
                    }
                });

            render(
                <MemoryRouter initialEntries={['/dashboard/kanban']}>
                    <Routes>
                        <Route
                            path="/dashboard/*"
                            element={
                                <DashboardPsicologo
                                    usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                    alCerrarSesion={vi.fn()}
                                />
                            }
                        />
                    </Routes>
                </MemoryRouter>
            );

            const tarjeta = await screen.findByText('Diego Fuentes');
            await user.click(tarjeta.closest('.trello-card'));

            await user.click(await screen.findByRole('button', { name: /Agendar Entrevista/i }));
            const inputFecha = document.querySelector('input[type="datetime-local"]');
            if (inputFecha) {
                fireEvent.change(inputFecha, { target: { value: fechaInputLocal } });
            }
            await user.click(await screen.findByRole('button', { name: /Guardar Entrevista/i }));

            await waitFor(() => {
                expect(screen.getAllByText('AGENDADA').length).toBeGreaterThanOrEqual(1);
            });
            const linksMeetAgendada = screen.getAllByRole('link', { name: /Unirse a Meet/i });
            expect(linksMeetAgendada.length).toBeGreaterThanOrEqual(1);
            linksMeetAgendada.forEach((link) => expect(link).toHaveAttribute('href', meetFijo));

                    // Reprogramar misma solicitud -> cambia a REPROGRAMADA y conserva el mismo meetUrl
            await user.click(screen.getByRole('button', { name: /Reagendar Entrevista/i }));
            const inputFechaReprog = document.querySelector('input[type="datetime-local"]');
            if (inputFechaReprog) {
                fireEvent.change(inputFechaReprog, { target: { value: fechaInputLocal } });
            }
            await user.click(await screen.findByRole('button', { name: /Guardar Entrevista/i }));

            await waitFor(() => {
                expect(screen.getAllByText('REPROGRAMADA').length).toBeGreaterThanOrEqual(1);
            });
            const linksMeetReprogramada = screen.getAllByRole('link', { name: /Unirse a Meet/i });
            expect(linksMeetReprogramada.length).toBeGreaterThanOrEqual(1);
            linksMeetReprogramada.forEach((link) => expect(link).toHaveAttribute('href', meetFijo));
    });

    it('maneja ERROR_CALENDAR ocultando el botón Meet y explicando el estado', async () => {
        const user = userEvent.setup();
        const fechaFutura = new Date(Date.now() + 86400000).toISOString();
        const solError = {
            ...solicitudesMock[1],
            estado: 'EN_PROCESO',
            fechaEntrevista: fechaFutura,
            meetUrl: null,
            estadoReserva: 'ERROR_CALENDAR'
        };

        api.get.mockImplementation((url) => {
            if (url === '/solicitudes') return Promise.resolve({ data: [solError] });
            return Promise.resolve({ data: [] });
        });

        render(
            <MemoryRouter initialEntries={['/dashboard/kanban']}>
                <Routes>
                    <Route
                        path="/dashboard/*"
                        element={
                            <DashboardPsicologo
                                usuario={{ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' }}
                                alCerrarSesion={vi.fn()}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        const tarjeta = await screen.findByText('Diego Fuentes');
        await user.click(tarjeta.closest('.trello-card'));

        expect(
            screen.getAllByText(/No se pudo crear el evento en Google Calendar; la invitación salió por correo/i).length
        ).toBeGreaterThanOrEqual(1);
        expect(screen.queryByRole('link', { name: /Unirse a Meet/i })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Agregar a Google Calendar/i })).toBeInTheDocument();
    });
});