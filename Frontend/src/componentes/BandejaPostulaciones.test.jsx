import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import BandejaPostulaciones from './BandejaPostulaciones';

const mockSolicitudes = [
    {
        id: 201,
        nombreCandidato: 'Camila Soto',
        cargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        urlCv: 'cv_camila.pdf',
        fechaSolicitud: new Date().toISOString()
    },
    {
        id: 202,
        nombreCandidato: 'Jorge Rivas',
        cargo: 'Desarrollador Java',
        familiaCargo: 'TI',
        urlCv: null,
        fechaSolicitud: new Date(Date.now() - 3 * 86400000).toISOString()
    }
];

describe('BandejaPostulaciones', () => {
    it('filtra por texto, fecha y área, limpia filtros y ejecuta acciones de ficha/aceptar', async () => {
        const user = userEvent.setup();
        const onAceptar = vi.fn();
        const onSeleccionar = vi.fn();

        render(
            <BandejaPostulaciones
                solicitudesSinAsignar={mockSolicitudes}
                areasDisponibles={['Operativo', 'TI', 'Jefatura']}
                obtenerColorFamilia={() => ({ bg: '#0284c7', text: '#fff' })}
                obtenerIniciales={(n) => n.slice(0, 2).toUpperCase()}
                tomandoId={null}
                onAceptarPostulacion={onAceptar}
                onSeleccionarSolicitud={onSeleccionar}
            />
        );

        expect(screen.getByText('Camila Soto')).toBeInTheDocument();
        expect(screen.getByText('Jorge Rivas')).toBeInTheDocument();

        // Filtros de fecha
        await user.click(screen.getByRole('button', { name: 'Hoy' }));
        expect(screen.queryByText('Jorge Rivas')).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Últimos 7 días' }));
        expect(screen.getByText('Jorge Rivas')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Este mes' }));
        await user.click(screen.getByRole('button', { name: 'Todas' }));

        // Filtro por área
        const btnAreaTi = Array.from(document.querySelectorAll('.area-filter-pill')).find(b =>
            b.textContent.includes('TI')
        );
        await user.click(btnAreaTi);
        expect(screen.queryByText('Camila Soto')).not.toBeInTheDocument();

        // Limpiar filtros
        await user.click(screen.getByRole('button', { name: /Limpiar filtros/i }));
        expect(screen.getByText('Camila Soto')).toBeInTheDocument();

        // Búsqueda sin resultados y limpieza
        const inputBuscar = screen.getByPlaceholderText(/Buscar por nombre/i);
        await user.type(inputBuscar, 'Inexistente');
        expect(screen.getByText(/No hay postulaciones con los filtros seleccionados/i)).toBeInTheDocument();
        await user.click(document.querySelector('.clear-input-btn'));

        // Ver ficha y aceptar postulación
        const botonesFicha = screen.getAllByRole('button', { name: /Ver Ficha/i });
        await user.click(botonesFicha[0]);
        expect(onSeleccionar).toHaveBeenCalledWith(mockSolicitudes[0]);

        const botonesAceptar = screen.getAllByRole('button', { name: /Aceptar Postulación/i });
        await user.click(botonesAceptar[0]);
        expect(onAceptar).toHaveBeenCalledWith(mockSolicitudes[0]);
    });

    it('muestra mensaje de bandeja al día cuando no hay postulaciones pendientes', () => {
        render(
            <BandejaPostulaciones
                solicitudesSinAsignar={[]}
                areasDisponibles={['Operativo']}
                obtenerColorFamilia={() => ({ bg: '#0284c7', text: '#fff' })}
                obtenerIniciales={() => 'AC'}
                tomandoId={null}
                onAceptarPostulacion={vi.fn()}
                onSeleccionarSolicitud={vi.fn()}
            />
        );

        expect(screen.getByText(/¡Todo al día! No hay postulaciones sin asignar/i)).toBeInTheDocument();
    });
});