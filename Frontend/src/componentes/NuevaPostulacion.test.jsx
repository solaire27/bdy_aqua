import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import NuevaPostulacion from './NuevaPostulacion';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn()
    }
}));

describe('NuevaPostulacion', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('carga ofertas activas desde /ofertas/public, permite cambiar familia/cargo y navegar a bandeja', async () => {
        const user = userEvent.setup();
        const onIrABandeja = vi.fn();

        api.get.mockResolvedValueOnce({
            data: [
                { familiaCargo: 'Logística', tituloCargo: 'Coordinador Bodega' },
                { familiaCargo: 'Logística', tituloCargo: 'Operador Grúa' },
                { familiaCargo: 'Calidad', tituloCargo: 'Inspector Calidad' }
            ]
        });

        render(<NuevaPostulacion puedeVerBandeja={true} onIrABandeja={onIrABandeja} />);

        const selectFamilia = await screen.findByLabelText(/Familia de Cargo/i);
        await waitFor(() => {
            expect(selectFamilia.value).toBe('Logística');
        });

        await user.selectOptions(selectFamilia, 'Calidad');
        expect(screen.getByLabelText(/Cargo al que Postula/i).value).toBe('Inspector Calidad');

        await user.click(screen.getByRole('button', { name: /Ir a Bandeja sin Asignar/i }));
        expect(onIrABandeja).toHaveBeenCalledTimes(1);
    });

    it('valida formatos inválidos de RUT, correo, teléfono y archivos PDF incorrectos o > 5MB', async () => {
        const user = userEvent.setup();
        api.get.mockRejectedValueOnce(new Error('Fallo red'));

        render(<NuevaPostulacion />);

        // Ingresar formatos inválidos
        await user.type(screen.getByLabelText(/RUT/i), '12.345.678-9');
        await user.type(screen.getByLabelText(/Nombre Completo/i), 'Carlos Ruiz');
        await user.type(screen.getByLabelText(/Teléfono/i), '123');
        await user.type(screen.getByLabelText(/Correo Electrónico/i), 'correo-malo');

        // Subir archivo no PDF
        const inputFile = document.querySelector('#np-cv-upload');
        const txtFile = new File(['hola'], 'notas.txt', { type: 'text/plain' });
        fireEvent.change(inputFile, { target: { files: [txtFile] } });
        expect(screen.getByText(/Solo se permiten archivos en formato PDF/i)).toBeInTheDocument();

        // Subir PDF > 5 MB
        const bigPdf = new File(['x'], 'pesado.pdf', { type: 'application/pdf' });
        Object.defineProperty(bigPdf, 'size', { value: 6 * 1024 * 1024 });
        fireEvent.change(inputFile, { target: { files: [bigPdf] } });
        expect(screen.getByText(/supera el tamaño máximo permitido de 5 MB/i)).toBeInTheDocument();

        // Intentar enviar para disparar validaciones regex de RUT, correo y teléfono
        await user.click(screen.getByRole('button', { name: /Registrar Postulación/i }));
        expect(screen.getByText(/Formato inválido sin puntos y con guion/i)).toBeInTheDocument();
        expect(screen.getByText(/Ingresa un correo electrónico válido/i)).toBeInTheDocument();
        expect(screen.getByText(/Formato inválido \(Ej: \+56912345678\)/i)).toBeInTheDocument();
    });

    it('muestra error general cuando falla el envío al backend y permite limpiar campos', async () => {
        const user = userEvent.setup();
        api.get.mockResolvedValueOnce({ data: [] });
        api.post.mockRejectedValueOnce({
            response: { data: { message: 'RUT ya postulado a este cargo' } }
        });

        render(<NuevaPostulacion />);

        await user.type(screen.getByLabelText(/RUT/i), '18456789-K');
        await user.type(screen.getByLabelText(/Nombre Completo/i), 'Sofía Vargas');
        await user.type(screen.getByLabelText(/Teléfono/i), '+56912345678');
        await user.type(screen.getByLabelText(/Correo Electrónico/i), 'sofia@ejemplo.cl');

        // Calendario de fecha de nacimiento: año -> mes -> día
        await user.click(document.getElementById('np-fecha'));
        await user.click(screen.getByRole('button', { name: '1995' }));
        await user.click(screen.getByRole('button', { name: 'Mayo 1995' }));
        await user.click(screen.getByRole('button', { name: /^15 de mayo de 1995$/i }));
        expect(document.getElementById('np-fecha')).toHaveTextContent(/15 de mayo de 1995/i);

        const inputFile = document.querySelector('#np-cv-upload');
        const pdfFile = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
        await user.upload(inputFile, pdfFile);

        await user.click(screen.getByRole('button', { name: /Registrar Postulación/i }));
        expect(await screen.findByText(/RUT ya postulado a este cargo/i)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Limpiar Campos/i }));
        expect(screen.getByLabelText(/RUT/i).value).toBe('');
    });

    it('permite arrastrar y soltar el CV y rechaza PDF de más de 5 MB', async () => {
        api.get.mockResolvedValueOnce({ data: [] });
        render(<NuevaPostulacion />);

        const zona = screen.getByTestId('cv-dropzone');
        const grande = new File([new Uint8Array(6 * 1024 * 1024)], 'grande.pdf', { type: 'application/pdf' });
        fireEvent.dragOver(zona, { dataTransfer: { files: [grande], dropEffect: 'none' } });
        expect(zona).toHaveClass('is-dragging');
        fireEvent.drop(zona, { dataTransfer: { files: [grande] } });
        expect(await screen.findByText(/supera el tamaño máximo permitido de 5 MB/i)).toBeInTheDocument();

        const pdf = new File(['%PDF-1.4'], 'cv_np.pdf', { type: 'application/pdf' });
        fireEvent.drop(zona, { dataTransfer: { files: [pdf] } });
        expect(await screen.findByText(/cv_np\.pdf/)).toBeInTheDocument();
        expect(zona).not.toHaveClass('is-dragging');
    });
});
