import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Login from './Login';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        post: vi.fn(),
        get: vi.fn()
    }
}));

describe('Login', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        // Por defecto el backend NO tiene habilitado Entra ID
        api.get.mockResolvedValue({ data: { habilitado: false } });
    });

    it('inicia sesión correctamente, guarda el token y redirige a /dashboard', async () => {
        const user = userEvent.setup();
        const alAutenticar = vi.fn();

        api.post.mockResolvedValue({
            data: {
                token: 'token-abc',
                id: 1,
                nombre: 'Camila Soto',
                correo: 'camila@aquachile.cl',
                rol: 'PSICOLOGO'
            }
        });

        render(
            <MemoryRouter initialEntries={['/login']}>
                <Routes>
                    <Route path="/login" element={<Login alAutenticar={alAutenticar} />} />
                    <Route path="/dashboard" element={<h1>Panel Principal</h1>} />
                </Routes>
            </MemoryRouter>
        );

        await user.type(screen.getByPlaceholderText('ejemplo@aquachile.cl'), 'camila@aquachile.cl');
        await user.type(screen.getByPlaceholderText('••••••••'), '123456');
        await user.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith('/auth/login', {
                correo: 'camila@aquachile.cl',
                password: '123456'
            });
        });

        expect(localStorage.getItem('token')).toBe('token-abc');
        expect(alAutenticar).toHaveBeenCalledWith({
            id: 1,
            nombre: 'Camila Soto',
            correo: 'camila@aquachile.cl',
            rol: 'PSICOLOGO'
        });
        expect(screen.getByRole('heading', { name: 'Panel Principal' })).toBeInTheDocument();
    });

    it('muestra alerta de error cuando el backend rechaza las credenciales', async () => {
        const user = userEvent.setup();
        api.post.mockRejectedValue(new Error('Unauthorized'));

        render(
            <MemoryRouter>
                <Login alAutenticar={vi.fn()} />
            </MemoryRouter>
        );

        await user.type(screen.getByPlaceholderText('ejemplo@aquachile.cl'), 'malo@aquachile.cl');
        await user.type(screen.getByPlaceholderText('••••••••'), 'wrong');
        await user.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

        expect(await screen.findByText('Credenciales inválidas o servidor no disponible.')).toBeInTheDocument();
    });

    it('muestra validaciones por campo cuando se intenta enviar el formulario vacío', async () => {
        const user = userEvent.setup();

        render(
            <MemoryRouter>
                <Login alAutenticar={vi.fn()} />
            </MemoryRouter>
        );

        await user.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

        expect(screen.getByText('El correo institucional es obligatorio.')).toBeInTheDocument();
        expect(screen.getByText('La contraseña es obligatoria.')).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();
    });

    it('muestra "Credenciales inválidas." cuando el backend responde 401', async () => {
        const user = userEvent.setup();
        api.post.mockRejectedValue({ response: { status: 401, data: { message: 'Credenciales inválidas' } } });

        render(
            <MemoryRouter>
                <Login alAutenticar={vi.fn()} />
            </MemoryRouter>
        );

        await user.type(screen.getByPlaceholderText('ejemplo@aquachile.cl'), 'malo@aquachile.cl');
        await user.type(screen.getByPlaceholderText('••••••••'), 'wrong');
        await user.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));

        expect(await screen.findByText('Credenciales inválidas.')).toBeInTheDocument();
    });

    it('no muestra el botón de Entra ID si el backend no lo habilita o falla /config', async () => {
        api.get.mockRejectedValueOnce({ response: { status: 404 } });

        render(
            <MemoryRouter>
                <Login alAutenticar={vi.fn()} />
            </MemoryRouter>
        );

        await waitFor(() => expect(api.get).toHaveBeenCalledWith('/auth/entra-id/config'));
        expect(screen.queryByRole('button', { name: /Microsoft Entra ID/i })).not.toBeInTheDocument();
    });

    const renderConEntra = (alAutenticar = vi.fn()) => {
        api.get.mockResolvedValue({ data: { habilitado: true, simulado: true, dominioPermitido: 'aquachile.cl' } });
        render(
            <MemoryRouter initialEntries={['/login']}>
                <Routes>
                    <Route path="/login" element={<Login alAutenticar={alAutenticar} />} />
                    <Route path="/dashboard" element={<h1>Panel Principal</h1>} />
                </Routes>
            </MemoryRouter>
        );
    };

    it('muestra el botón con rótulo de simulación y valida el dominio @aquachile.cl sin llamar al backend', async () => {
        const user = userEvent.setup();
        renderConEntra();

        await user.click(await screen.findByRole('button', { name: /Acceder con Microsoft Entra ID/i }));
        expect(screen.getByText('Simulación de Microsoft Entra ID')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Iniciar sesión con Microsoft/i }));
        expect(screen.getByText('Ingresa tu correo corporativo.')).toBeInTheDocument();
        expect(screen.getAllByText('La contraseña es obligatoria.').length).toBeGreaterThan(0);

        await user.type(screen.getByLabelText('Correo corporativo'), 'externo@gmail.com');
        await user.type(screen.getByLabelText('Contraseña', { selector: '#entra-password' }), 'clave123');
        await user.click(screen.getByRole('button', { name: /Iniciar sesión con Microsoft/i }));

        expect(screen.getByText('Solo se admiten cuentas corporativas @aquachile.cl.')).toBeInTheDocument();
        expect(screen.getByLabelText('Correo corporativo')).toHaveAttribute('aria-invalid', 'true');

        await user.clear(screen.getByLabelText('Correo corporativo'));
        await user.type(screen.getByLabelText('Correo corporativo'), 'ana@aquachile.com');
        await user.click(screen.getByRole('button', { name: /Iniciar sesión con Microsoft/i }));
        expect(screen.getByText('Solo se admiten cuentas corporativas @aquachile.cl.')).toBeInTheDocument();

        expect(api.post).not.toHaveBeenCalled();
    });

    it('completa el flujo authorize + callback con el mismo nonce y guarda la sesión', async () => {
        const user = userEvent.setup();
        const alAutenticar = vi.fn();
        api.post
            .mockResolvedValueOnce({ data: { idToken: 'id-token-firmado' } })
            .mockResolvedValueOnce({
                data: { token: 'jwt-portal', id: 7, nombre: 'Ana Pérez', correo: 'ana.perez@aquachile.cl', rol: 'JEFATURA' }
            });

        renderConEntra(alAutenticar);

        await user.click(await screen.findByRole('button', { name: /Acceder con Microsoft Entra ID/i }));
        await user.type(screen.getByLabelText('Correo corporativo'), 'Ana.Perez@aquachile.cl');
        await user.type(screen.getByLabelText('Contraseña', { selector: '#entra-password' }), 'clave123');
        await user.click(screen.getByRole('button', { name: /Iniciar sesión con Microsoft/i }));

        expect(await screen.findByRole('heading', { name: 'Panel Principal' })).toBeInTheDocument();

        const [rutaAuth, cuerpoAuth] = api.post.mock.calls[0];
        const [rutaCallback, cuerpoCallback] = api.post.mock.calls[1];
        expect(rutaAuth).toBe('/auth/entra-id/simulado/authorize');
        expect(cuerpoAuth).toEqual(expect.objectContaining({ correo: 'ana.perez@aquachile.cl', password: 'clave123' }));
        expect(cuerpoAuth.nonce).toBeTruthy();
        expect(rutaCallback).toBe('/auth/entra-id/callback');
        expect(cuerpoCallback).toEqual({ idToken: 'id-token-firmado', nonce: cuerpoAuth.nonce });

        expect(localStorage.getItem('token')).toBe('jwt-portal');
        expect(alAutenticar).toHaveBeenCalledWith(expect.objectContaining({
            id: 7, rol: 'JEFATURA', proveedorAuth: 'MICROSOFT_ENTRA_ID'
        }));
    });

    it.each([
        [401, {}, 'Credenciales inválidas o sesión de Microsoft expirada.'],
        [403, { message: 'La cuenta no está registrada en el portal' }, 'La cuenta no está registrada en el portal'],
        [400, { message: 'Solo admite cuentas corporativas @aquachile.cl' }, 'Solo admite cuentas corporativas @aquachile.cl'],
        [500, {}, 'No fue posible iniciar sesión con Microsoft Entra ID.']
    ])('muestra el error %s de Entra ID sin crear sesión falsa', async (status, data, mensaje) => {
        const user = userEvent.setup();
        api.post.mockRejectedValueOnce({ response: { status, data } });

        renderConEntra();

        await user.click(await screen.findByRole('button', { name: /Acceder con Microsoft Entra ID/i }));
        await user.type(screen.getByLabelText('Correo corporativo'), 'ana@aquachile.cl');
        await user.type(screen.getByLabelText('Contraseña', { selector: '#entra-password' }), 'x');
        await user.click(screen.getByRole('button', { name: /Iniciar sesión con Microsoft/i }));

        expect(await screen.findByText(mensaje)).toBeInTheDocument();
        expect(localStorage.getItem('token')).toBeNull();
    });

    it('cierra el modal de Entra ID con el botón de cerrar', async () => {
        const user = userEvent.setup();
        renderConEntra();

        await user.click(await screen.findByRole('button', { name: /Acceder con Microsoft Entra ID/i }));
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Cerrar ventana Microsoft Entra ID/i }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});
