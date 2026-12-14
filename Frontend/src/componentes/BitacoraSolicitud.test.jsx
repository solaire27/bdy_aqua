import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import BitacoraSolicitud from './BitacoraSolicitud';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn()
    }
}));

const solicitudMock = { id: 77, nombreCandidato: 'Valeria Campos', estado: 'EN_PROCESO' };

// Formato real de GET /api/solicitudes/{id}/bitacora (orden ascendente)
const bitacoraMock = [
    {
        id: 1, tipoEvento: 'CAMBIO_ESTADO', estadoAnterior: null, estadoNuevo: 'NUEVA_POSTULACION',
        observacion: 'Postulación recibida', fechaRegistro: '2026-12-09T10:15:00', usuarioId: null, nombreUsuario: 'Sistema'
    },
    {
        id: 2, tipoEvento: 'ASIGNACION', estadoAnterior: 'NUEVA_POSTULACION', estadoNuevo: 'PENDIENTE',
        observacion: 'Asignada a Dra. Soto', fechaRegistro: '2026-12-09T11:00:00', usuarioId: 4, nombreUsuario: 'Dra. Soto'
    },
    {
        id: 3, tipoEvento: 'AGENDAMIENTO', estadoAnterior: 'PENDIENTE', estadoNuevo: 'EN_PROCESO',
        observacion: 'Entrevista agendada', fechaRegistro: '2026-12-09T12:00:00', usuarioId: 4, nombreUsuario: null
    }
];

// Formato real de GET /api/solicitudes/{id}/correos
const correosMock = [
    { id: 9, solicitudId: 77, destinatario: 'ana@correo.cl', tipoEvento: 'CONFIRMACION_POSTULACION', asunto: 'Confirmación de postulación', resultado: 'ENVIADO', mensajeError: null, fechaEnvio: '2026-12-09T10:15:02' },
    { id: 10, solicitudId: 77, destinatario: 'psi@aquachile.cl', tipoEvento: 'ASIGNACION', asunto: 'Nueva asignación', resultado: 'ERROR', mensajeError: 'Resend 422', fechaEnvio: '2026-12-09T11:00:02' },
    { id: 11, solicitudId: 77, destinatario: 'ana@correo.cl', tipoEvento: 'CAMBIO_ETAPA', asunto: 'Tu postulación avanzó', resultado: 'OMITIDO', mensajeError: null, fechaEnvio: '2026-12-09T12:00:02' }
];

const mockApi = ({ bitacora = bitacoraMock, correos = correosMock } = {}) => {
    api.get.mockImplementation((url) => {
        if (url.endsWith('/bitacora')) return Promise.resolve({ data: bitacora });
        if (url.endsWith('/correos')) return Promise.resolve({ data: correos });
        return Promise.resolve({ data: [] });
    });
};

describe('BitacoraSolicitud (solo lectura)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renderiza los eventos en orden con responsable, "de → a" y "Sistema" si no hay usuario', async () => {
        mockApi();
        render(<BitacoraSolicitud solicitud={solicitudMock} usuario={{ rol: 'PSICOLOGO' }} />);

        const eventos = await screen.findAllByTestId('evento-bitacora');
        expect(eventos).toHaveLength(3);
        expect(eventos[0]).toHaveTextContent('Postulación recibida');
        expect(eventos[1]).toHaveTextContent('Asignada a Dra. Soto');
        expect(eventos[1]).toHaveTextContent('Dra. Soto');
        expect(eventos[1]).toHaveTextContent('Nueva postulación');
        expect(eventos[1]).toHaveTextContent('Pendiente');
        expect(eventos[0]).toHaveTextContent('Sistema');
        expect(eventos[2]).toHaveTextContent('Sistema');
        expect(eventos[2]).toHaveTextContent('Agendamiento');
        expect(api.get).toHaveBeenCalledWith('/solicitudes/77/bitacora');
    });

    it('no ofrece formularios ni hace POST (el backend es solo lectura)', async () => {
        mockApi();
        render(<BitacoraSolicitud solicitud={solicitudMock} usuario={{ rol: 'ADMIN' }} />);
        await screen.findAllByTestId('evento-bitacora');
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Guardar Nota|Enviar Correo/i })).not.toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();
    });

    it('muestra "Sin eventos aún." cuando la bitácora está vacía', async () => {
        mockApi({ bitacora: [] });
        render(<BitacoraSolicitud solicitud={solicitudMock} usuario={{ rol: 'ANALISTA' }} />);
        expect(await screen.findByText('Sin eventos aún.')).toBeInTheDocument();
    });

    it('pestaña de correos con badges ENVIADO, ERROR (con mensaje) y OMITIDO para ADMIN y PSICOLOGO', async () => {
        const user = userEvent.setup();
        mockApi();
        render(<BitacoraSolicitud solicitud={solicitudMock} usuario={{ rol: 'ADMIN' }} />);

        await user.click(await screen.findByRole('tab', { name: /Correos/i }));
        const filas = await screen.findAllByTestId('fila-correo');
        expect(filas).toHaveLength(3);
        expect(filas[0]).toHaveTextContent('Enviado');
        expect(filas[1]).toHaveTextContent('Error');
        expect(filas[1]).toHaveTextContent('Resend 422');
        expect(filas[2]).toHaveTextContent('Omitido');
        expect(api.get).toHaveBeenCalledWith('/solicitudes/77/correos');

        await user.click(screen.getByRole('tab', { name: /Bitácora/i }));
        expect(screen.getAllByTestId('evento-bitacora')).toHaveLength(3);
    });

    it.each(['ANALISTA', 'JEFATURA'])('%s no ve la pestaña de correos ni la consulta', async (rol) => {
        mockApi();
        render(<BitacoraSolicitud solicitud={solicitudMock} usuario={{ rol }} />);
        await screen.findAllByTestId('evento-bitacora');
        expect(screen.queryByRole('tab', { name: /Correos/i })).not.toBeInTheDocument();
        expect(api.get).not.toHaveBeenCalledWith('/solicitudes/77/correos');
    });

    it('muestra estados vacíos y errores del backend', async () => {
        const user = userEvent.setup();
        api.get.mockImplementation((url) => {
            if (url.endsWith('/bitacora')) return Promise.reject({ response: { data: { message: 'Fallo bitácora' } } });
            return Promise.resolve({ data: [] });
        });
        render(<BitacoraSolicitud solicitud={solicitudMock} usuario={{ rol: 'PSICOLOGO' }} />);
        expect(await screen.findByText('Fallo bitácora')).toBeInTheDocument();
        await user.click(screen.getByRole('tab', { name: /Correos/i }));
        expect(await screen.findByText(/No se han enviado correos/i)).toBeInTheDocument();
    });

    it('muestra el error al cargar correos', async () => {
        const user = userEvent.setup();
        api.get.mockImplementation((url) => {
            if (url.endsWith('/correos')) return Promise.reject({});
            return Promise.resolve({ data: [] });
        });
        render(<BitacoraSolicitud solicitud={solicitudMock} usuario={{ rol: 'PSICOLOGO' }} />);
        await user.click(await screen.findByRole('tab', { name: /Correos/i }));
        await waitFor(() => expect(screen.getByText('No fue posible cargar el registro de correos.')).toBeInTheDocument());
    });
});
