import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import GestionPrompts from './GestionPrompts';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }
}));

const PROMPT = { _id: 'x', cargo: 'Jefe de Planta', familia_cargo: 'Operaciones', palabras_clave: ['salmón'] };

describe('GestionPrompts', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        api.get.mockResolvedValue({ data: [PROMPT] });
    });

    it('lista los prompts', async () => {
        render(<GestionPrompts />);
        expect(await screen.findByText('Jefe de Planta')).toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith('/prompts');
    });

    it('edita con PUT y codifica el cargo en la URL', async () => {
        api.put.mockResolvedValueOnce({ data: PROMPT });
        render(<GestionPrompts />);
        fireEvent.click(await screen.findByTitle('Editar'));
        fireEvent.click(screen.getByText('Guardar'));
        await waitFor(() => expect(api.put).toHaveBeenCalledWith(
            '/prompts/Jefe%20de%20Planta',
            { cargo: 'Jefe de Planta', familia_cargo: 'Operaciones', palabras_clave: ['salmón'] }
        ));
    });

    it('elimina con DELETE tras confirmar', async () => {
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        api.delete.mockResolvedValueOnce({});
        render(<GestionPrompts />);
        fireEvent.click(await screen.findByTitle('Eliminar'));
        await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/prompts/Jefe%20de%20Planta'));
    });

    it('valida el JSON antes de crear', async () => {
        render(<GestionPrompts />);
        await screen.findByText('Jefe de Planta');
        fireEvent.click(screen.getByText('Nuevo prompt'));
        fireEvent.change(screen.getByLabelText('Documento JSON'), { target: { value: '{malo' } });
        fireEvent.click(screen.getByText('Guardar'));
        expect(await screen.findByText('El JSON no es válido.')).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();
    });
});
