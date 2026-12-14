import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import GestionOfertas from './GestionOfertas';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        patch: vi.fn(),
        delete: vi.fn()
    }
}));

const ofertasMock = [
    {
        id: 1,
        tituloCargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        descripcion: 'Trabajo en línea de proceso',
        cuposDisponibles: 4,
        ubicacion: 'Puerto Montt',
        modalidad: 'Presencial',
        estado: 'PUBLICADA',
        estadoActivo: true,
        rangoSalarial: '$750.000',
        fechaPublicacion: '2026-11-10T10:00:00'
    },
    {
        id: 2,
        tituloCargo: 'Jefe de Centro',
        familiaCargo: 'Jefatura',
        descripcion: 'Gestión operativa en centro marino',
        cuposDisponibles: 1,
        ubicacion: 'Chiloé',
        modalidad: 'Presencial',
        estado: 'BORRADOR',
        estadoActivo: false,
        rangoSalarial: '$1.800.000',
        fechaPublicacion: '2026-11-05T10:00:00'
    },
    {
        id: 3,
        tituloCargo: 'Analista Contable',
        familiaCargo: 'Administrativo',
        descripcion: 'Cierres mensuales',
        cuposDisponibles: 0,
        ubicacion: 'Puerto Varas',
        modalidad: 'Híbrida',
        estado: 'CERRADA',
        estadoActivo: false,
        fechaPublicacion: '2026-10-20T10:00:00'
    }
];

describe('GestionOfertas', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        api.get.mockResolvedValue({ data: ofertasMock });
    });

    it('lista vacantes en los tres estados (Publicada, Borrador, Cerrada) y filtra por pestaña y texto', async () => {
        const user = userEvent.setup();

        render(<GestionOfertas />);

        expect(await screen.findByText('Operario de Planta')).toBeInTheDocument();
        expect(screen.getByText('Jefe de Centro')).toBeInTheDocument();
        expect(screen.getByText('Analista Contable')).toBeInTheDocument();

        // Filtrar por Borradores
        await user.click(screen.getByRole('button', { name: /Borradores/i }));
        expect(screen.getByText('Jefe de Centro')).toBeInTheDocument();
        expect(screen.queryByText('Operario de Planta')).not.toBeInTheDocument();

        // Filtrar por Cerradas
        await user.click(screen.getByRole('button', { name: /Cerradas/i }));
        expect(screen.getByText('Analista Contable')).toBeInTheDocument();
        expect(screen.queryByText('Jefe de Centro')).not.toBeInTheDocument();

        // Volver a Todas y buscar por texto
        await user.click(screen.getByRole('button', { name: /Todas/i }));
        const inputBuscar = screen.getByPlaceholderText(/Buscar oferta/i);
        await user.type(inputBuscar, 'Chiloé');
        expect(screen.getByText('Jefe de Centro')).toBeInTheDocument();
        expect(screen.queryByText('Operario de Planta')).not.toBeInTheDocument();
    });

    it('muestra validaciones inline por campo cuando el formulario de oferta tiene campos vacíos o cupos negativos', async () => {
        const user = userEvent.setup();

        render(<GestionOfertas />);
        expect(await screen.findByText('Operario de Planta')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Nueva Oferta/i }));

        const inputCupos = screen.getByLabelText(/Cupos Disponibles/i);
        await user.clear(inputCupos);
        await user.type(inputCupos, '-2');

        await user.click(screen.getByRole('button', { name: /Publicar Oferta/i }));

        expect(screen.getByText('El título del cargo es obligatorio.')).toBeInTheDocument();
        expect(screen.getByText('Los cupos disponibles no pueden ser negativos.')).toBeInTheDocument();
        expect(screen.getByText('La descripción general del cargo es obligatoria.')).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();
    });

    it('crea una oferta como Borrador y otra como Publicada', async () => {
        const user = userEvent.setup();
        api.post.mockResolvedValue({ data: { id: 10 } });

        render(<GestionOfertas />);
        expect(await screen.findByText('Operario de Planta')).toBeInTheDocument();

        // Crear como Borrador
        await user.click(screen.getByRole('button', { name: /Nueva Oferta/i }));
        await user.type(screen.getByPlaceholderText('Ej: Operario de Planta'), 'Biólogo Marino');
        await user.type(screen.getByPlaceholderText(/Resumen del rol/i), 'Monitoreo ambiental');
        await user.click(screen.getByRole('button', { name: /Guardar Borrador/i }));

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                '/ofertas',
                expect.objectContaining({
                    tituloCargo: 'Biólogo Marino',
                    estado: 'BORRADOR'
                })
            );
        });

        // Crear como Publicada
        await user.click(screen.getByRole('button', { name: /Nueva Oferta/i }));
        await user.type(screen.getByPlaceholderText('Ej: Operario de Planta'), 'Analista QA');
        await user.type(screen.getByPlaceholderText(/Resumen del rol/i), 'Pruebas automatizadas');
        await user.click(screen.getByRole('button', { name: /Publicar Oferta/i }));

        // estadoActivo es de solo lectura en el backend: el front ya no lo envía
        expect(api.post.mock.calls[0][1]).not.toHaveProperty('estadoActivo');

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                '/ofertas',
                expect.objectContaining({
                    tituloCargo: 'Analista QA',
                    estado: 'PUBLICADA'
                })
            );
        });
    });

    it('permite transicionar entre Borrador, Publicada y Cerrada desde la tabla', async () => {
        const user = userEvent.setup();
        api.patch.mockResolvedValue({ data: {} });

        render(<GestionOfertas />);
        expect(await screen.findByText('Operario de Planta')).toBeInTheDocument();

        // Publicar un Borrador con el botón rápido
        await user.click(screen.getByRole('button', { name: 'Publicar' }));
        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith('/ofertas/2/estado', null, {
                params: { estado: 'PUBLICADA' }
            });
        });

        // La columna Estado ya no tiene selector (era redundante con Acciones)
        expect(screen.queryByLabelText('Estado de Operario de Planta')).not.toBeInTheDocument();

        // Cerrar Operario de Planta con el botón de su fila
        const fila = screen.getByText('Operario de Planta').closest('tr');
        await user.click(within(fila).getByRole('button', { name: /Cerrar/i }));
        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith('/ofertas/1/estado', null, {
                params: { estado: 'CERRADA' }
            });
        });
    });

    it('acciones por estado: Despublicar y Cerrar (Publicada), Reabrir (Cerrada) y error 400 sin cupos', async () => {
        const user = userEvent.setup();
        api.patch
            .mockResolvedValueOnce({ data: {} })
            .mockResolvedValueOnce({ data: {} })
            .mockRejectedValueOnce({ response: { status: 400, data: { message: 'No se puede publicar una oferta sin cupos disponibles' } } });

        render(<GestionOfertas />);
        expect(await screen.findByText('Operario de Planta')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Despublicar/i }));
        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith('/ofertas/1/estado', null, { params: { estado: 'BORRADOR' } });
        });

        await user.click(screen.getByRole('button', { name: /^Cerrar$/i }));
        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith('/ofertas/1/estado', null, { params: { estado: 'CERRADA' } });
        });

        await user.click(screen.getByRole('button', { name: /Reabrir/i }));
        expect(await screen.findByText('No se puede publicar una oferta sin cupos disponibles')).toBeInTheDocument();
        // tras cada acción se recarga la lista desde el backend
        expect(api.get.mock.calls.filter(([url]) => url === '/ofertas').length).toBeGreaterThanOrEqual(3);
    });

    it('edita y elimina una oferta existente desde los modales', async () => {
        const user = userEvent.setup();
        api.put.mockResolvedValue({ data: {} });
        api.delete.mockResolvedValue({ data: {} });

        render(<GestionOfertas />);
        expect(await screen.findByText('Operario de Planta')).toBeInTheDocument();

        // Editar
        const botonesEditar = screen.getAllByRole('button', { name: /Editar/i });
        await user.click(botonesEditar[0]);
        const inputTitulo = screen.getByDisplayValue('Operario de Planta');
        await user.clear(inputTitulo);
        await user.type(inputTitulo, 'Operario Senior');
        await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

        await waitFor(() => {
            expect(api.put).toHaveBeenCalledWith(
                '/ofertas/1',
                expect.objectContaining({ tituloCargo: 'Operario Senior' })
            );
        });

        // Eliminar
        const botonesEliminar = screen.getAllByTitle('Eliminar oferta');
        await user.click(botonesEliminar[0]);
        expect(await screen.findByText('¿Eliminar oferta laboral?')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Sí, Eliminar/i }));

        await waitFor(() => {
            expect(api.delete).toHaveBeenCalledWith('/ofertas/1');
        });
    });

    it('maneja errores de API al cargar o guardar sin romper la interfaz', async () => {
        const user = userEvent.setup();
        api.get.mockRejectedValueOnce({ response: { data: { message: 'Fallo de servidor' } } });

        render(<GestionOfertas />);
        expect(await screen.findByText('Fallo de servidor')).toBeInTheDocument();

        api.post.mockRejectedValueOnce({ response: { data: { message: 'No autorizado' } } });
        await user.click(screen.getByRole('button', { name: /Nueva Oferta/i }));
        await user.type(screen.getByPlaceholderText('Ej: Operario de Planta'), 'Vacante Test');
        await user.type(screen.getByPlaceholderText(/Resumen del rol/i), 'Descripción');
        await user.click(screen.getByRole('button', { name: /Publicar Oferta/i }));

        expect(await screen.findByText('No autorizado')).toBeInTheDocument();
    });
});