import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import TableroKanban from './TableroKanban';

const columnas = [
    { key: 'NUEVA_POSTULACION', titulo: 'Nuevas Postulaciones', color: '#38bdf8' },
    { key: 'PENDIENTE', titulo: 'Pendientes de Revisión', color: '#f59e0b' },
    { key: 'EN_PROCESO', titulo: 'En Evaluación Psicológica', color: '#a855f7' },
    { key: 'FINALIZADA', titulo: 'Finalizadas', color: '#10b981' }
];

const solicitudes = [
    {
        id: 1,
        nombreCandidato: 'Camila Soto',
        cargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        estado: 'NUEVA_POSTULACION',
        responsableId: 10,
        nombreResponsable: 'Psicóloga Ana',
        fechaSolicitud: new Date().toISOString()
    },
    {
        id: 2,
        nombreCandidato: 'Diego Fuentes',
        cargo: 'Analista TI',
        familiaCargo: 'TI',
        estado: 'EN_PROCESO',
        responsableId: 10,
        nombreResponsable: 'Psicóloga Ana',
        fechaEntrevista: new Date(Date.now() + 86400000).toISOString(),
        meetUrl: 'https://meet.google.com/abc-defg-hij',
        estadoReserva: 'AGENDADA',
        recomendacionIa: 'Puntaje: 9/10. Excelente.',
        observaciones: 'Buen candidato',
        fechaSolicitud: new Date().toISOString()
    }
];

describe('TableroKanban', () => {
    it('renderiza columnas, tarjetas, enlace Meet, badge de reserva, filtros y drag and drop', async () => {
        const user = userEvent.setup();
        const setBusqueda = vi.fn();
        const setFiltroFamilia = vi.fn();
        const setFiltroFecha = vi.fn();
        const setFiltroPsicologo = vi.fn();
        const onIrAFinalizadas = vi.fn();
        const onSeleccionar = vi.fn();
        const onDropTarjeta = vi.fn();

        render(
            <TableroKanban
                solicitudes={solicitudes}
                solicitudesFiltradas={solicitudes}
                columnas={columnas}
                areasDisponibles={['Operativo', 'TI']}
                obtenerColorFamilia={() => ({ bg: '#0284c7', text: '#fff' })}
                busqueda="Camila"
                setBusqueda={setBusqueda}
                filtroFamilia="Operativo"
                setFiltroFamilia={setFiltroFamilia}
                filtroFecha="HOY"
                setFiltroFecha={setFiltroFecha}
                mostrarFiltroPsicologo={true}
                psicologosOpciones={[{ id: '10', nombre: 'Psicóloga Ana', etiqueta: 'Psicóloga Ana' }]}
                filtroPsicologo="10"
                setFiltroPsicologo={setFiltroPsicologo}
                totalFinalizadas={4}
                onIrAFinalizadas={onIrAFinalizadas}
                analizandoIaId={1}
                obtenerIniciales={(n) => n.slice(0, 2).toUpperCase()}
                onSeleccionarSolicitud={onSeleccionar}
                onDropTarjeta={onDropTarjeta}
            />
        );

        expect(screen.getByText('Camila Soto')).toBeInTheDocument();
        expect(screen.getByText('Diego Fuentes')).toBeInTheDocument();
        expect(screen.getByText('AGENDADA')).toBeInTheDocument();

        const linkMeet = screen.getByRole('link', { name: /Unirse a Meet/i });
        expect(linkMeet).toHaveAttribute('href', 'https://meet.google.com/abc-defg-hij');

        const btnInfo = document.querySelector('.info-bubble-btn');
        if (btnInfo) {
            await user.click(btnInfo);
            expect(await screen.findByText(/Bandeja de Cierre de Procesos/i)).toBeInTheDocument();
            await user.click(document.querySelector('.finalized-info-close'));
        }
        const btnFinalizadas = document.querySelector('.btn-go-finalizadas');
        if (btnFinalizadas) {
            await user.click(btnFinalizadas);
            expect(onIrAFinalizadas).toHaveBeenCalled();
        }

        await user.click(screen.getByRole('button', { name: /Limpiar filtros/i }));
        expect(setBusqueda).toHaveBeenCalledWith('');
        expect(setFiltroFamilia).toHaveBeenCalledWith('TODAS');
        expect(setFiltroFecha).toHaveBeenCalledWith('TODAS');

        const tarjetas = document.querySelectorAll('.trello-card');
        const listas = document.querySelectorAll('.trello-list');
        const dataTransfer = {
            store: {},
            setData(k, v) { this.store[k] = v; },
            getData(k) { return this.store[k]; }
        };

        fireEvent.dragStart(tarjetas[0], { dataTransfer });
        fireEvent.dragOver(listas[1], { dataTransfer });
        fireEvent.dragLeave(listas[1]);
        fireEvent.drop(listas[1], { dataTransfer });

        expect(onDropTarjeta).toHaveBeenCalledWith('1', 'NUEVA_POSTULACION', 'PENDIENTE');

        await user.click(tarjetas[0]);
        expect(onSeleccionar).toHaveBeenCalledWith(solicitudes[0]);
    });

    it('bloquea arrastre en modo solo lectura (JEFATURA/ANALISTA) y muestra badge ERROR_CALENDAR sin botón Meet', () => {
        const onDropTarjeta = vi.fn();
        const solErrorCalendar = [
            {
                ...solicitudes[1],
                meetUrl: null,
                estadoReserva: 'ERROR_CALENDAR'
            }
        ];

        render(
            <TableroKanban
                solicitudes={solErrorCalendar}
                solicitudesFiltradas={solErrorCalendar}
                columnas={columnas}
                areasDisponibles={['TI']}
                obtenerColorFamilia={() => ({ bg: '#0284c7', text: '#fff' })}
                busqueda=""
                setBusqueda={vi.fn()}
                filtroFamilia="TODAS"
                setFiltroFamilia={vi.fn()}
                filtroFecha="TODAS"
                setFiltroFecha={vi.fn()}
                obtenerIniciales={() => 'DF'}
                soloLectura={true}
                onSeleccionarSolicitud={vi.fn()}
                onDropTarjeta={onDropTarjeta}
            />
        );

        expect(screen.getByText(/Vista Solo Lectura/i)).toBeInTheDocument();
        expect(
            screen.getByText(/No se pudo crear el evento en Google Calendar; la invitación salió por correo/i)
        ).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Unirse a Meet/i })).not.toBeInTheDocument();

        const tarjeta = document.querySelector('.trello-card');
        expect(tarjeta).toHaveAttribute('draggable', 'false');
        const listas = document.querySelectorAll('.trello-list');
        fireEvent.drop(listas[1]);
        expect(onDropTarjeta).not.toHaveBeenCalled();
    });
});