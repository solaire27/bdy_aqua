import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CargosDisponibles from './CargosDisponibles';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn()
    }
}));

const ofertasPublicasMock = [
    {
        id: 1,
        tituloCargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        ubicacion: 'Puerto Montt',
        modalidad: 'Presencial',
        rangoSalarial: '$750.000',
        cuposDisponibles: 3,
        descripcion: 'Operación en planta de proceso',
        funcionesPrincipales: 'Control de línea',
        requisitos: 'Enseñanza media completa',
        beneficios: 'Casino y acercamiento'
    },
    {
        id: 2,
        tituloCargo: 'Ingeniero DevOps',
        familiaCargo: 'TI',
        ubicacion: 'Remoto',
        modalidad: 'Remota',
        cuposDisponibles: 1,
        descripcion: 'Automatización CI/CD'
    }
];

describe('CargosDisponibles', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.scrollTo = vi.fn();
    });

    it('carga ofertas públicas, filtra por texto/categoría y abre modal de detalle', async () => {
        const user = userEvent.setup();
        api.get.mockResolvedValue({ data: ofertasPublicasMock });

        render(
            <MemoryRouter>
                <CargosDisponibles />
            </MemoryRouter>
        );

        expect(await screen.findByText('Operario de Planta')).toBeInTheDocument();
        expect(screen.getByText('Ingeniero DevOps')).toBeInTheDocument();

        // Filtrar por categoría TI
        await user.click(screen.getByRole('button', { name: 'TI (1)' }));
        expect(screen.queryByText('Operario de Planta')).not.toBeInTheDocument();
        expect(screen.getByText('Ingeniero DevOps')).toBeInTheDocument();

        // Volver a Todas
        await user.click(screen.getByRole('button', { name: 'Todas (2)' }));

        // Abrir detalle de Operario de Planta
        const botonesDetalle = screen.getAllByRole('button', { name: /Detalle/i });
        await user.click(botonesDetalle[0]);

        expect(await screen.findByText('Funciones Principales')).toBeInTheDocument();
        expect(screen.getByText('Casino y acercamiento')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Cerrar' }));
        await waitFor(() => {
            expect(screen.queryByText('Funciones Principales')).not.toBeInTheDocument();
        });
    });

    it('muestra mensaje cuando no hay vacantes publicadas', async () => {
        api.get.mockResolvedValue({ data: [] });

        render(
            <MemoryRouter>
                <CargosDisponibles />
            </MemoryRouter>
        );

        expect(await screen.findByText('Actualmente no hay vacantes publicadas')).toBeInTheDocument();
    });
});