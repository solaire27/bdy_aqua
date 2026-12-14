import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import App from './App';
import api from './services/api';

vi.mock('./services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn()
    }
}));

describe('App routing y protección de rutas', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        window.scrollTo = vi.fn();
        api.get.mockResolvedValue({ data: [] });
    });

    it('renderiza el inicio público en "/" y redirige rutas desconocidas a "/"', () => {
        render(
            <MemoryRouter initialEntries={['/ruta-inexistente']}>
                <App />
            </MemoryRouter>
        );

        expect(screen.getByRole('heading', { level: 1, name: 'AquaChile' })).toBeInTheDocument();
    });

    it('redirige /dashboard a /login cuando no existe token de sesión', () => {
        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <App />
            </MemoryRouter>
        );

        expect(screen.getByRole('heading', { name: /Portal Psicolaboral/i })).toBeInTheDocument();
    });

    it('permite acceder a /dashboard cuando el usuario está autenticado en localStorage', async () => {
        localStorage.setItem('token', 'token-valido');
        localStorage.setItem(
            'usuario',
            JSON.stringify({ id: 1, nombre: 'Admin AquaChile', rol: 'ADMIN' })
        );

        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <App />
            </MemoryRouter>
        );

        expect(await screen.findByText(/Portal Administración/i)).toBeInTheDocument();
    });
});