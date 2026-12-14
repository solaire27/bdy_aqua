import { describe, it, expect, beforeEach } from 'vitest';
import api from './api';

describe('api service', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('configura baseURL "/api" y Content-Type application/json', () => {
        expect(api.defaults.baseURL).toBe('/api');
        expect(api.defaults.headers['Content-Type']).toBe('application/json');
    });

    it('adjunta el header Authorization Bearer cuando existe token en localStorage', async () => {
        localStorage.setItem('token', 'jwt-token-123');
        const handler = api.interceptors.request.handlers[0].fulfilled;

        const config = await handler({ headers: {} });
        expect(config.headers.Authorization).toBe('Bearer jwt-token-123');
    });

    it('no agrega Authorization cuando no hay token en localStorage', async () => {
        const handler = api.interceptors.request.handlers[0].fulfilled;

        const config = await handler({ headers: {} });
        expect(config.headers.Authorization).toBeUndefined();
    });

    it('propaga errores en el interceptor de request rechazado', async () => {
        const rejectedHandler = api.interceptors.request.handlers[0].rejected;
        const err = new Error('Fallo de red');

        await expect(rejectedHandler(err)).rejects.toThrow('Fallo de red');
    });
});