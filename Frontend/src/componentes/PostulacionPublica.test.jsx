import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import PostulacionPublica from './PostulacionPublica';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn()
    }
}));

const seleccionarFechaNacimiento = async (user) => {
    // Calendario desplegable: con el campo vacío abre en años -> meses -> días
    await user.click(document.getElementById('fechaNacimiento'));
    await user.click(screen.getByRole('button', { name: '1995' }));
    await user.click(screen.getByRole('button', { name: 'Mayo 1995' }));
    await user.click(screen.getByRole('button', { name: /^15 de mayo de 1995$/i }));
};

describe('PostulacionPublica', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.scrollTo = vi.fn();
        api.get.mockResolvedValue({
            data: [
                { familiaCargo: 'Operativo', tituloCargo: 'Operario de Planta' },
                { familiaCargo: 'TI', tituloCargo: 'Desarrollador Java' }
            ]
        });
    });

    it('valida campos obligatorios y rechaza archivos que no sean PDF o superen 5 MB', async () => {
        const user = userEvent.setup();

        render(
            <MemoryRouter initialEntries={['/postular?familia=TI&cargo=Desarrollador%20Java']}>
                <PostulacionPublica />
            </MemoryRouter>
        );

        await waitFor(() => expect(api.get).toHaveBeenCalledWith('/ofertas/public'));

        await user.click(screen.getByRole('button', { name: /Enviar Postulación/i }));
        expect(await screen.findByText('El RUT es obligatorio.')).toBeInTheDocument();
        expect(screen.getByText('El nombre es obligatorio.')).toBeInTheDocument();

        const inputFile = document.getElementById('cv-upload');
        const txtFile = new File(['hola'], 'cv.txt', { type: 'text/plain' });
        fireEvent.change(inputFile, { target: { files: [txtFile] } });
        expect(await screen.findByText(/Solo se permiten archivos en formato PDF/i)).toBeInTheDocument();

        const bigPdf = new File([new Uint8Array(6 * 1024 * 1024)], 'grande.pdf', { type: 'application/pdf' });
        fireEvent.change(inputFile, { target: { files: [bigPdf] } });
        expect(await screen.findByText(/supera el tamaño máximo permitido de 5 MB/i)).toBeInTheDocument();
    });

    it('envía una postulación válida con PDF y muestra el modal de éxito', async () => {
        const user = userEvent.setup();
        api.post.mockResolvedValue({ data: { id: 99 } });

        render(
            <MemoryRouter>
                <PostulacionPublica />
            </MemoryRouter>
        );

        await waitFor(() => expect(api.get).toHaveBeenCalledWith('/ofertas/public'));

        await user.type(screen.getByLabelText(/RUT/i), '18765432-1');
        await user.type(screen.getByLabelText(/Nombre Completo/i), 'María González');
        await seleccionarFechaNacimiento(user);
        await user.type(screen.getByLabelText(/Teléfono/i), '+56912345678');
        await user.type(screen.getByLabelText(/Correo Electrónico/i), 'maria@correo.cl');

        const pdfValido = new File(['%PDF-1.4'], 'cv_maria.pdf', { type: 'application/pdf' });
        fireEvent.change(document.getElementById('cv-upload'), { target: { files: [pdfValido] } });

        await user.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                '/postulaciones/public',
                expect.any(FormData),
                expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } })
            );
        });

        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Entendido' }));
    });

    it('muestra notificación flotante si el servidor rechaza la postulación', async () => {
        const user = userEvent.setup();
        api.post.mockRejectedValue({
            response: { data: { message: 'El RUT ya se encuentra postulando a este cargo.' } }
        });

        render(
            <MemoryRouter>
                <PostulacionPublica />
            </MemoryRouter>
        );

        await waitFor(() => expect(api.get).toHaveBeenCalled());

        await user.type(screen.getByLabelText(/RUT/i), '18765432-1');
        await user.type(screen.getByLabelText(/Nombre Completo/i), 'María González');
        await seleccionarFechaNacimiento(user);
        await user.type(screen.getByLabelText(/Teléfono/i), '+56912345678');
        await user.type(screen.getByLabelText(/Correo Electrónico/i), 'maria@correo.cl');

        const pdfValido = new File(['%PDF-1.4'], 'cv_maria.pdf', { type: 'application/pdf' });
        fireEvent.change(document.getElementById('cv-upload'), { target: { files: [pdfValido] } });

        await user.click(screen.getByRole('button', { name: /Enviar Postulación/i }));

        const alerta = await screen.findByRole('alert');
        expect(alerta).toHaveTextContent(/El RUT ya se encuentra postulando/i);
    });

    it('permite arrastrar y soltar el CV en la zona de documentación (con la misma validación)', async () => {
        render(
            <MemoryRouter>
                <PostulacionPublica />
            </MemoryRouter>
        );
        await waitFor(() => expect(api.get).toHaveBeenCalled());

        const zona = screen.getByTestId('cv-dropzone');
        const txt = new File(['hola'], 'cv.txt', { type: 'text/plain' });
        fireEvent.dragOver(zona, { dataTransfer: { files: [txt], dropEffect: 'none' } });
        expect(zona).toHaveClass('is-dragging');
        expect(zona).toHaveTextContent('Suelta el PDF para adjuntarlo');
        fireEvent.drop(zona, { dataTransfer: { files: [txt] } });
        expect(zona).not.toHaveClass('is-dragging');
        expect(await screen.findByText(/Solo se permiten archivos en formato PDF/i)).toBeInTheDocument();

        const pdf = new File(['%PDF-1.4'], 'cv_arrastrado.pdf', { type: 'application/pdf' });
        fireEvent.dragEnter(zona, { dataTransfer: { files: [pdf], dropEffect: 'none' } });
        fireEvent.dragLeave(zona, { relatedTarget: document.body });
        expect(zona).not.toHaveClass('is-dragging');
        fireEvent.drop(zona, { dataTransfer: { files: [pdf] } });
        expect(await screen.findByText(/cv_arrastrado\.pdf/)).toBeInTheDocument();
        expect(screen.queryByText(/Solo se permiten archivos en formato PDF/i)).not.toBeInTheDocument();
    });
});
