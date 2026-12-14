import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import PostulacionesFinalizadas from './PostulacionesFinalizadas';

const mockObtenerColorFamilia = (familia) => ({
    bg: familia === 'Operativo' ? '#2563eb' : '#10b981',
    text: '#ffffff'
});

const mockObtenerIniciales = (nombre) =>
    (nombre || 'NA')
        .split(' ')
        .map((p) => p[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

const ahora = new Date();
const hace3Dias = new Date(ahora.getTime() - 3 * 86400000).toISOString();
const hace40Dias = new Date(ahora.getTime() - 40 * 86400000).toISOString();

const solicitudesBase = [
    {
        id: 101,
        nombreCandidato: 'Camila Soto',
        cargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        responsableId: 10,
        nombreResponsable: 'Dra. Ana Pérez',
        resultadoEvaluacion: 'Apto',
        recomendacionIa: 'PUNTAJE_IA: 9/10 | Candidata altamente recomendada.',
        fechaSolicitud: ahora.toISOString()
    },
    {
        id: 102,
        nombreCandidato: 'Jorge Muñoz',
        cargo: 'Analista Contable',
        familiaCargo: 'Administrativo',
        responsableId: 20,
        nombreResponsable: 'Dr. Luis Rojas',
        resultadoEvaluacion: 'No Apto',
        recomendacionIa: 'ERROR_IA: Timeout al analizar CV',
        fechaSolicitud: hace3Dias
    },
    {
        id: 103,
        nombreCandidato: 'Valeria Díaz',
        cargo: 'Jefe de Turno',
        familiaCargo: '',
        responsableId: null,
        nombreResponsable: '',
        resultadoEvaluacion: 'Apto con Observaciones',
        recomendacionIa: '',
        fechaSolicitud: hace40Dias
    },
    {
        id: 104,
        nombreCandidato: 'Pedro Lagos',
        cargo: 'Soporte TI',
        familiaCargo: 'TI',
        responsableId: 10,
        nombreResponsable: 'Dra. Ana Pérez',
        resultadoEvaluacion: '',
        recomendacionIa: null,
        fechaSolicitud: null
    }
];

describe('PostulacionesFinalizadas', () => {
    it('renderiza el estado vacío cuando no hay solicitudes finalizadas', () => {
        render(
            <PostulacionesFinalizadas
                solicitudesFinalizadas={[]}
                obtenerColorFamilia={mockObtenerColorFamilia}
                obtenerIniciales={mockObtenerIniciales}
                onSeleccionarSolicitud={vi.fn()}
            />
        );

        expect(screen.getByText('Postulaciones Finalizadas')).toBeInTheDocument();
        expect(screen.getByText('No hay postulaciones finalizadas para mostrar')).toBeInTheDocument();
        expect(screen.getByText('procesos cerrados')).toBeInTheDocument();
    });

    it('filtra por texto, fecha, área y psicólogo, y limpia filtros correctamente', async () => {
        const user = userEvent.setup();
        const onSeleccionarSolicitud = vi.fn();

        render(
            <PostulacionesFinalizadas
                solicitudesFinalizadas={solicitudesBase}
                mostrarFiltroPsicologo={true}
                psicologosOpciones={[
                    { id: 10, nombre: 'Dra. Ana Pérez' },
                    { id: 20, nombre: 'Dr. Luis Rojas' }
                ]}
                areasDisponibles={['Operativo', 'Administrativo', 'TI']}
                obtenerColorFamilia={mockObtenerColorFamilia}
                obtenerIniciales={mockObtenerIniciales}
                onSeleccionarSolicitud={onSeleccionarSolicitud}
            />
        );

        // Verifica contadores iniciales y dictámenes
        expect(document.querySelector('.finalizadas-count-chip')?.textContent).toMatch(/4\s*procesos cerrados/i);
        expect(screen.getByText('Apto')).toBeInTheDocument();
        expect(screen.getByText('No Apto')).toBeInTheDocument();
        expect(screen.getByText('Apto con Observaciones')).toBeInTheDocument();
        expect(screen.getByText('Finalizada')).toBeInTheDocument();
        expect(screen.getByText('Error IA')).toBeInTheDocument();

        // Filtro por psicólogo
        const selectPsi = screen.getByLabelText('Filtrar por psicólogo');
        await user.selectOptions(selectPsi, '20');
        expect(screen.getByText('Jorge Muñoz')).toBeInTheDocument();
        expect(screen.queryByText('Camila Soto')).not.toBeInTheDocument();

        // Limpiar filtros
        await user.click(screen.getByRole('button', { name: /Limpiar filtros/i }));
        expect(screen.getByText('Camila Soto')).toBeInTheDocument();

        // Filtro por fecha: Hoy, Últimos 7 días, Este mes, Todas
        await user.click(screen.getByRole('button', { name: 'Hoy' }));
        expect(screen.getByText('Camila Soto')).toBeInTheDocument();
        expect(screen.queryByText('Valeria Díaz')).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Últimos 7 días' }));
        expect(screen.getByText('Jorge Muñoz')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Este mes' }));
        await user.click(screen.getByRole('button', { name: 'Todas' }));

        // Filtro por área (seleccionar y deseleccionar)
        const btnAreaOperativo = screen.getByRole('button', { name: /Operativo/i });
        await user.click(btnAreaOperativo);
        expect(screen.getByText('Camila Soto')).toBeInTheDocument();
        await user.click(btnAreaOperativo); // Deselecciona área -> vuelve a TODAS

        // Búsqueda por texto y botón limpiar input
        const inputBusqueda = screen.getByPlaceholderText(/Buscar por candidato/i);
        await user.type(inputBusqueda, '#sol-101');
        expect(screen.getByText('Camila Soto')).toBeInTheDocument();

        // Clic en fila y en botón "Ver Ficha"
        await user.click(screen.getByText('Camila Soto'));
        expect(onSeleccionarSolicitud).toHaveBeenCalledTimes(1);

        await user.click(screen.getByRole('button', { name: /Ver Ficha/i }));
        expect(onSeleccionarSolicitud).toHaveBeenCalledTimes(2);

        // Búsqueda sin resultados y limpiar input con la X
        await user.clear(inputBusqueda);
        await user.type(inputBusqueda, 'InexistenteXYZ');
        expect(screen.getByText('No hay postulaciones finalizadas para mostrar')).toBeInTheDocument();
        expect(screen.getByText(/Prueba ajustando o limpiando los filtros/i)).toBeInTheDocument();

        const clearBtn = document.querySelector('.clear-input-btn');
        if (clearBtn) fireEvent.click(clearBtn);
        expect(screen.getByText('Camila Soto')).toBeInTheDocument();
    });
});