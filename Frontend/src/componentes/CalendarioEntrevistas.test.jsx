import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import CalendarioEntrevistas from './CalendarioEntrevistas';

describe('CalendarioEntrevistas', () => {
    it('muestra enlace Unirse a Meet y badge AGENDADA cuando existe meetUrl', async () => {
        const user = userEvent.setup();
        const onSeleccionar = vi.fn();
        const hoyIso = new Date().toISOString();

        const solicitudes = [
            {
                id: 50,
                nombreCandidato: 'Mateo Silva',
                cargo: 'Jefe de Turno',
                familiaCargo: 'Jefatura',
                fechaEntrevista: hoyIso,
                duracionEntrevistaMinutos: 45,
                modalidadEntrevista: 'Online (Google Meet)',
                meetUrl: 'https://meet.google.com/xyz-1234-uvw',
                estadoReserva: 'AGENDADA',
                nombreResponsable: 'Psicóloga Ana',
                notasEntrevista: 'Enlace enviado por correo'
            }
        ];

        render(
            <CalendarioEntrevistas
                solicitudes={solicitudes}
                esAdmin={true}
                obtenerColorFamilia={() => ({ bg: '#7c3aed', text: '#fff' })}
                obtenerIniciales={() => 'MS'}
                onSeleccionarSolicitud={onSeleccionar}
            />
        );

        expect(screen.getByRole('heading', { name: /Agenda de Entrevistas/i })).toBeInTheDocument();
        expect(screen.getAllByText(/Mateo Silva/).length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('Enlace enviado por correo')).toBeInTheDocument();
        expect(screen.getByText('AGENDADA')).toBeInTheDocument();

        const linkMeet = screen.getByRole('link', { name: /Unirse a Meet/i });
        expect(linkMeet).toHaveAttribute('href', 'https://meet.google.com/xyz-1234-uvw');
        expect(screen.queryByRole('link', { name: /Agregar a Google Calendar/i })).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Ver Ficha/i }));
        expect(onSeleccionar).toHaveBeenCalledWith(solicitudes[0]);

        await user.click(screen.getByTitle('Mes siguiente'));
        await user.click(screen.getByRole('button', { name: 'Hoy' }));
    });

    it('muestra Agregar a Google Calendar como respaldo y explica ERROR_CALENDAR cuando meetUrl es null', () => {
        const hoyIso = new Date().toISOString();
        const solicitudes = [
            {
                id: 51,
                nombreCandidato: 'Laura Méndez',
                cargo: 'Analista Contable',
                familiaCargo: 'Administrativo',
                fechaEntrevista: hoyIso,
                duracionEntrevistaMinutos: 30,
                modalidadEntrevista: 'Online (Google Meet)',
                meetUrl: null,
                estadoReserva: 'ERROR_CALENDAR',
                nombreResponsable: 'Psicóloga Ana'
            }
        ];

        render(
            <CalendarioEntrevistas
                solicitudes={solicitudes}
                esAdmin={false}
                obtenerColorFamilia={() => ({ bg: '#d97706', text: '#fff' })}
                obtenerIniciales={() => 'LM'}
                onSeleccionarSolicitud={vi.fn()}
            />
        );

        expect(screen.queryByRole('link', { name: /Unirse a Meet/i })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Agregar a Google Calendar/i })).toBeInTheDocument();
        expect(
            screen.getByText(/No se pudo crear el evento en Google Calendar; la invitación salió por correo/i)
        ).toBeInTheDocument();
    });

    it('permite saltar de mes y año desde el título del calendario, y volver con "Hoy"', async () => {
        const user = userEvent.setup();
        render(
            <CalendarioEntrevistas
                solicitudes={[]}
                esAdmin={true}
                obtenerColorFamilia={() => ({ bg: '#7c3aed', text: '#fff' })}
                obtenerIniciales={() => 'MS'}
                onSeleccionarSolicitud={vi.fn()}
            />
        );

        const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const hoy = new Date();
        const trigger = screen.getByRole('button', { name: /Cambiar mes y año/i });
        expect(trigger).toHaveTextContent(`${MESES[hoy.getMonth()]} ${hoy.getFullYear()}`);

        await user.click(trigger);
        await user.click(screen.getByRole('button', { name: 'Año siguiente' }));
        await user.click(screen.getByRole('button', { name: `Marzo ${hoy.getFullYear() + 1}` }));
        expect(trigger).toHaveTextContent(`Marzo ${hoy.getFullYear() + 1}`);
        expect(screen.getByRole('heading', { name: `Marzo ${hoy.getFullYear() + 1}` })).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Hoy' }));
        expect(trigger).toHaveTextContent(`${MESES[hoy.getMonth()]} ${hoy.getFullYear()}`);
    });
});
