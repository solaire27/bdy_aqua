import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import GestionUsuarios from './GestionUsuarios';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        delete: vi.fn()
    }
}));

const usuariosMock = [
    { id: 1, nombre: 'Admin Principal', correo: 'admin@aquachile.cl', rol: 'ADMIN' },
    { id: 2, nombre: 'Sofía Vera', correo: 'sofia@aquachile.cl', rol: 'PSICOLOGO' }
];

describe('GestionUsuarios', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        api.get.mockResolvedValue({ data: usuariosMock });
    });

    it('crea un nuevo usuario, incluye el rol JEFATURA en el selector y filtra la lista', async () => {
        const user = userEvent.setup();
        api.post.mockResolvedValue({
            data: { id: 3, nombre: 'Carlos Ruiz', correo: 'carlos@aquachile.cl', rol: 'JEFATURA' }
        });

        render(<GestionUsuarios usuarioActual={{ id: 1 }} />);

        expect(await screen.findByText('Sofía Vera')).toBeInTheDocument();

        const selectorRol = document.querySelector('form select');
        expect(Array.from(selectorRol.options).map(o => o.value)).toContain('JEFATURA');

        await user.type(screen.getByPlaceholderText(/María Victoria/i), 'Carlos Ruiz');
        await user.type(screen.getByPlaceholderText('psicologa@aquachile.cl'), 'carlos@aquachile.cl');
        await user.type(screen.getByPlaceholderText('Mínimo 6 caracteres'), 'clave123');
        await user.selectOptions(selectorRol, 'JEFATURA');
        await user.click(screen.getByRole('button', { name: /Crear Usuario/i }));

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                '/usuarios',
                expect.objectContaining({
                    nombre: 'Carlos Ruiz',
                    correo: 'carlos@aquachile.cl',
                    rol: 'JEFATURA'
                })
            );
        });

        await user.type(screen.getByPlaceholderText(/Buscar por nombre, correo o rol/i), 'Sofía');
        expect(screen.queryByText('Admin Principal')).not.toBeInTheDocument();
    });

    it('edita y elimina un usuario distinto al usuario actual', async () => {
        const user = userEvent.setup();
        api.put.mockResolvedValue({ data: {} });
        api.delete.mockResolvedValue({ data: {} });

        render(<GestionUsuarios usuarioActual={{ id: 1 }} />);
        expect(await screen.findByText('Sofía Vera')).toBeInTheDocument();

        const botonesEditar = screen.getAllByRole('button', { name: /Editar/i });
        await user.click(botonesEditar[1]);
        await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

        await waitFor(() => {
            expect(api.put).toHaveBeenCalledWith('/usuarios/2', expect.any(Object));
        });

        await user.click(screen.getByTitle('Eliminar usuario'));
        expect(await screen.findByText('¿Eliminar usuario?')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Sí, Eliminar/i }));

        await waitFor(() => {
            expect(api.delete).toHaveBeenCalledWith('/usuarios/2');
        });
    });

    it('muestra validaciones inline por campo al crear y editar usuarios, y maneja errores API', async () => {
        const user = userEvent.setup();
        render(<GestionUsuarios usuarioActual={{ id: 1 }} />);
        expect(await screen.findByText('Sofía Vera')).toBeInTheDocument();

        // Envío vacío: muestra errores junto a cada campo obligatorio
        await user.click(screen.getByRole('button', { name: /Crear Usuario/i }));
        expect(screen.getByText('El nombre completo es obligatorio.')).toBeInTheDocument();
        expect(screen.getByText('El correo de acceso es obligatorio.')).toBeInTheDocument();
        expect(screen.getByText('La contraseña temporal es obligatoria.')).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();

        // Contraseña corta (< 6) y correo de notificación inválido
        await user.type(screen.getByPlaceholderText(/María Victoria/i), 'Test User');
        await user.type(screen.getByPlaceholderText('psicologa@aquachile.cl'), 'test@aquachile.cl');
        await user.type(screen.getByPlaceholderText('Mínimo 6 caracteres'), '123');
        await user.type(screen.getByPlaceholderText('correo.personal@gmail.com'), 'correo-invalido');
        await user.click(screen.getByRole('button', { name: /Crear Usuario/i }));

        expect(screen.getByText('La contraseña debe tener al menos 6 caracteres.')).toBeInTheDocument();
        expect(screen.getByText('Ingresa un correo de notificación válido.')).toBeInTheDocument();

        // Corregir campos y simular error del backend
        api.post.mockRejectedValueOnce({ response: { data: { message: 'Correo ya registrado' } } });
        const inputPass = screen.getByPlaceholderText('Mínimo 6 caracteres');
        const inputNotif = screen.getByPlaceholderText('correo.personal@gmail.com');
        await user.clear(inputPass);
        await user.type(inputPass, 'clave1234');
        await user.clear(inputNotif);
        await user.click(screen.getByRole('button', { name: /Crear Usuario/i }));
        expect(await screen.findByText('Correo ya registrado')).toBeInTheDocument();

        // Validaciones inline en el modal de edición
        const botonesEditar = screen.getAllByRole('button', { name: /Editar/i });
        await user.click(botonesEditar[1]);
        const inputEditNombre = screen.getByLabelText(/Nombre Completo/i, { selector: '#edit-usr-nombre' });
        await user.clear(inputEditNombre);
        const inputEditPass = screen.getByPlaceholderText('Dejar vacío para mantener');
        await user.type(inputEditPass, '12');
        await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

        expect(screen.getByText('El nombre completo es obligatorio.')).toBeInTheDocument();
        expect(screen.getByText('La nueva contraseña debe tener al menos 6 caracteres.')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Cancelar/i }));

        // Cancelar eliminación
        await user.click(screen.getByTitle('Eliminar usuario'));
        expect(await screen.findByText('¿Eliminar usuario?')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Cancelar/i }));
    });
});