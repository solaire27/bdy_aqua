import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import EstadoPostulacion from './EstadoPostulacion';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        post: vi.fn()
    }
}));

describe('EstadoPostulacion', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.scrollTo = vi.fn();
    });

    it('valida identificador vacío y formato de correo inválido', async () => {
        const user = userEvent.setup();

        const { container } = render(
            <MemoryRouter>
                <EstadoPostulacion />
            </MemoryRouter>
        );

        // 1. Envío vacío: muestra alerta de error y no llama a la API
        await user.click(screen.getByRole('button', { name: /Consultar Estado/i }));
        expect(api.post).not.toHaveBeenCalled();
        expect(container.querySelector('.estado-error-alert')).toHaveTextContent(/ingresa tu RUT/i);

        // 2. RUT válido pero correo inválido: actualiza la alerta y tampoco llama a la API
        await user.type(screen.getByPlaceholderText(/RUT/i), '12345678-9');
        await user.type(screen.getByPlaceholderText(/Correo electrónico/i), 'correo-invalido');
        await user.click(screen.getByRole('button', { name: /Consultar Estado/i }));
        expect(api.post).not.toHaveBeenCalled();
        expect(container.querySelector('.estado-error-alert')).toHaveTextContent(/correo electrónico válido/i);
    });

    it('muestra la tarjeta de estado y progreso cuando encuentra la postulación', async () => {
        const user = userEvent.setup();

        api.post.mockResolvedValue({
            data: {
                nombreCandidato: 'Juan Pérez',
                cargo: 'Operario de Planta',
                familiaCargo: 'Operativo',
                estado: 'EN_PROCESO',
                fechaSolicitud: '2026-11-15T10:00:00'
            }
        });

        render(
            <MemoryRouter>
                <EstadoPostulacion />
            </MemoryRouter>
        );

        await user.type(screen.getByPlaceholderText(/RUT/i), '12345678-9');
        await user.type(screen.getByPlaceholderText(/Correo electrónico/i), 'juan@correo.cl');
        await user.click(screen.getByRole('button', { name: /Consultar Estado/i }));

        expect(await screen.findByRole('heading', { name: 'Operario de Planta' })).toBeInTheDocument();
        expect(screen.getByText(/Juan Pérez/)).toBeInTheDocument();
        expect(screen.getByText(/Estado actual: En Evaluación/i)).toBeInTheDocument();
    });

    it('muestra estado vacío cuando el servidor responde 404', async () => {
        const user = userEvent.setup();

        api.post.mockRejectedValue({ response: { status: 404 } });

        render(
            <MemoryRouter>
                <EstadoPostulacion />
            </MemoryRouter>
        );

        await user.type(screen.getByPlaceholderText(/RUT/i), '99999999-9');
        await user.type(screen.getByPlaceholderText(/Correo electrónico/i), 'nadie@correo.cl');
        await user.click(screen.getByRole('button', { name: /Consultar Estado/i }));

        expect(await screen.findByText('No encontramos postulaciones asociadas')).toBeInTheDocument();
    });
});