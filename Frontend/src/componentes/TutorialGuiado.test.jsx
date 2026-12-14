import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TutorialGuiado from './TutorialGuiado';

describe('TutorialGuiado', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
    });

    it('se abre automáticamente la primera vez para un rol y guarda la marca al finalizar', async () => {
        const user = userEvent.setup();

        const { unmount } = render(
            <TutorialGuiado rol="PSICOLOGO" usuarioId={10} />
        );

        expect(await screen.findByText(/Guía Rápida — Portal Psicólogos/i)).toBeInTheDocument();
        expect(screen.getByText(/1\. Resumen y Alertas de Plazos/i)).toBeInTheDocument();

        // Avanzar hasta el último paso
        await user.click(screen.getByRole('button', { name: /Siguiente/i }));
        expect(screen.getByText(/2\. Bandeja sin Asignar/i)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Ir al paso 5/i }));
        expect(screen.getByText(/5\. Bitácora, Carpeta y Dictamen Final/i)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Finalizar recorrido/i }));

        expect(localStorage.getItem('aquachile_tutorial_visto_PSICOLOGO_10')).toBe('true');
        expect(screen.queryByText(/Guía Rápida — Portal Psicólogos/i)).not.toBeInTheDocument();

        // Al volver a renderizar sin isOpen forzado, no debe abrirse automáticamente
        unmount();
        render(<TutorialGuiado rol="PSICOLOGO" usuarioId={10} />);
        expect(screen.queryByText(/Guía Rápida — Portal Psicólogos/i)).not.toBeInTheDocument();
    });

    it('adapta los pasos según el rol ADMIN, ANALISTA y JEFATURA', () => {
        const { rerender } = render(
            <TutorialGuiado rol="ADMIN" usuarioId={1} isOpen={true} onClose={vi.fn()} />
        );
        expect(screen.getByText(/Guía Rápida — Portal Administración/i)).toBeInTheDocument();
        expect(screen.getByText(/1\. Métricas Globales del Equipo/i)).toBeInTheDocument();

        rerender(
            <TutorialGuiado rol="ANALISTA" usuarioId={2} isOpen={true} onClose={vi.fn()} />
        );
        expect(screen.getByText(/Guía Rápida — Portal Analista/i)).toBeInTheDocument();
        expect(screen.getByText(/1\. Resumen General de Procesos/i)).toBeInTheDocument();

        rerender(
            <TutorialGuiado rol="JEFATURA" usuarioId={3} isOpen={true} onClose={vi.fn()} />
        );
        expect(screen.getByText(/Guía Rápida — Portal Jefatura/i)).toBeInTheDocument();
        expect(screen.getByText(/1\. Indicadores y Panel de Plazos/i)).toBeInTheDocument();
    });

    it('permite retroceder pasos y navegar directamente a la sección del paso activo', async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        const onNavegar = vi.fn();

        render(
            <TutorialGuiado
                rol="ADMIN"
                usuarioId={1}
                isOpen={true}
                onClose={onClose}
                onNavegar={onNavegar}
            />
        );

        await user.click(screen.getByRole('button', { name: /Siguiente/i }));
        expect(screen.getByText(/2\. Supervisión Multi-Tablero Kanban/i)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Anterior/i }));
        expect(screen.getByText(/1\. Métricas Globales del Equipo/i)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Siguiente/i }));
        await user.click(screen.getByRole('button', { name: /Ir a Tablero Kanban/i }));

        expect(onClose).toHaveBeenCalled();
        expect(onNavegar).toHaveBeenCalledWith('/dashboard/kanban');
    });

    it('permite omitir el tutorial sin marcarlo si el usuario desactiva el checkbox', async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();

        render(
            <TutorialGuiado
                rol="PSICOLOGO"
                usuarioId={77}
                isOpen={true}
                onClose={onClose}
            />
        );

        const checkbox = screen.getByRole('checkbox');
        await user.click(checkbox); // Desmarca "No volver a abrir automáticamente"

        await user.click(screen.getByRole('button', { name: /Omitir tutorial/i }));

        expect(localStorage.getItem('aquachile_tutorial_visto_PSICOLOGO_77')).toBeNull();
        expect(onClose).toHaveBeenCalled();
    });
});