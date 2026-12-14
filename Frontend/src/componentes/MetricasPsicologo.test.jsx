import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import MetricasPsicologo from './MetricasPsicologo';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: { get: vi.fn() }
}));

// Respuesta de GET /api/metricas/plazos (formato del backend, Tarea 3)
const plazosMock = {
    calculadoEn: '2026-12-10T17:00:00',
    plazosDias: { NUEVA_POSTULACION: 2, PENDIENTE: 5, EN_PROCESO: 7 },
    totalAbiertas: 3,
    totalAtrasadas: 1,
    porcentajeAtrasadas: 33.3,
    atrasadasPorEtapa: { NUEVA_POSTULACION: 0, PENDIENTE: 1, EN_PROCESO: 0 },
    promedioDiasPorEtapa: { NUEVA_POSTULACION: 0.2, PENDIENTE: 4.1, EN_PROCESO: null },
    porEvaluador: [
        { responsableId: 10, nombre: 'Psicóloga Ana', abiertas: 2, atrasadas: 1 },
        { responsableId: null, nombre: 'Sin asignar', abiertas: 1, atrasadas: 0 }
    ],
    casos: [
        {
            solicitudId: 101, candidatoNombre: 'Andrés Morales', cargo: 'Jefe de Turno', estado: 'PENDIENTE',
            responsableId: 10, responsableNombre: 'Psicóloga Ana', inicioEtapa: '2026-12-04T10:00:00',
            diasEnEtapa: 6.3, plazoDias: 5, diasAtraso: 1.3, atrasada: true
        },
        {
            solicitudId: 102, candidatoNombre: 'Beatriz Vidal', cargo: 'Analista Contable', estado: 'PENDIENTE',
            responsableId: 10, responsableNombre: 'Psicóloga Ana', inicioEtapa: '2026-12-08T10:00:00',
            diasEnEtapa: 2.1, plazoDias: 5, diasAtraso: 0, atrasada: false
        },
        {
            solicitudId: 103, candidatoNombre: 'César Pino', cargo: 'Operario de Planta', estado: 'NUEVA_POSTULACION',
            responsableId: null, responsableNombre: null, inicioEtapa: '2026-12-10T13:00:00',
            diasEnEtapa: 0.2, plazoDias: 2, diasAtraso: 0, atrasada: false
        }
    ]
};

const plazosFiltradoAna = {
    ...plazosMock,
    totalAbiertas: 2,
    porcentajeAtrasadas: 50,
    porEvaluador: [plazosMock.porEvaluador[0]],
    casos: plazosMock.casos.slice(0, 2)
};

const columnas = [
    { key: 'NUEVA_POSTULACION', titulo: 'Nuevas Postulaciones', color: '#38bdf8' },
    { key: 'PENDIENTE', titulo: 'Pendientes de Revisión', color: '#f59e0b' },
    { key: 'EN_PROCESO', titulo: 'En Evaluación Psicológica', color: '#a855f7' },
    { key: 'FINALIZADA', titulo: 'Finalizadas', color: '#10b981' }
];

const ahora = new Date();
const hace5DiasYMedio = new Date(ahora.getTime() - 5.5 * 86400000).toISOString();
const hace2DiasYMedia = new Date(ahora.getTime() - 2.6 * 86400000).toISOString();
const hace4Horas = new Date(ahora.getTime() - 4 * 3600000).toISOString();

const solicitudesMock = [
    {
        id: 101,
        nombreCandidato: 'Andrés Morales',
        cargo: 'Jefe de Turno',
        familiaCargo: 'Jefatura',
        estado: 'PENDIENTE',
        nombreResponsable: 'Psicóloga Ana',
        fechaSolicitud: hace5DiasYMedio,
        recomendacionIa: 'Puntaje: 8/10. Buen perfil.'
    },
    {
        id: 102,
        nombreCandidato: 'Beatriz Vidal',
        cargo: 'Analista Contable',
        familiaCargo: 'Administrativo',
        estado: 'PENDIENTE',
        nombreResponsable: 'Psicóloga Ana',
        fechaSolicitud: hace2DiasYMedia
    },
    {
        id: 103,
        nombreCandidato: 'César Pino',
        cargo: 'Operario de Planta',
        familiaCargo: 'Operativo',
        estado: 'NUEVA_POSTULACION',
        nombreResponsable: null,
        fechaSolicitud: hace4Horas
    },
    {
        id: 104,
        nombreCandidato: 'Diana Rojas',
        cargo: 'Desarrollador Java',
        familiaCargo: 'TI',
        estado: 'FINALIZADA',
        resultadoEvaluacion: 'Apto',
        nombreResponsable: 'Psicóloga Ana',
        fechaSolicitud: hace5DiasYMedio
    }
];

const metricasEquipoBase = {
    totalPsicologos: 1,
    totalAsignadasPsicologos: 3,
    sinAsignar: 1,
    promedioDiasEquipo: 4,
    psicologos: []
};

const renderMetricas = (props = {}) => render(
    <MetricasPsicologo
        esAdmin={true}
        rolActual="ADMIN"
        metricasEquipo={metricasEquipoBase}
        solicitudes={solicitudesMock}
        solicitudesFiltradas={solicitudesMock}
        columnas={columnas}
        areasDisponibles={['Jefatura', 'Administrativo', 'Operativo', 'TI']}
        obtenerColorFamilia={() => ({ bg: '#0284c7', text: '#fff' })}
        obtenerIniciales={(n) => (n || '').slice(0, 2).toUpperCase()}
        onIrAlTablero={vi.fn()}
        onIrABandeja={vi.fn()}
        onSeleccionarSolicitud={vi.fn()}
        {...props}
    />
);

describe('MetricasPsicologo y Panel de Plazos', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        api.get.mockImplementation((url, config) => {
            if (url === '/metricas/plazos') {
                return Promise.resolve({ data: config?.params?.responsableId ? plazosFiltradoAna : plazosMock });
            }
            return Promise.resolve({ data: {} });
        });
    });

    it('consume GET /metricas/plazos y muestra el resumen con los plazos vigentes del backend', async () => {
        renderMetricas();

        expect(await screen.findByText(/Control de Plazos y SLA Activo/i)).toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith('/metricas/plazos', undefined);
        expect(screen.getByText(/Nuevas: 2 d · Pendientes: 5 d · En evaluación: 7 d/)).toBeInTheDocument();
        expect(screen.getByText(/1 atrasadas/i)).toBeInTheDocument();
        expect(screen.getByText('33.3%')).toBeInTheDocument();
    });

    it('panel de plazos: marca en rojo los atrasados, muestra "Sin datos" y abre la ficha', async () => {
        const user = userEvent.setup();
        const onSeleccionar = vi.fn();
        renderMetricas({ onSeleccionarSolicitud: onSeleccionar });

        await user.click(await screen.findByRole('button', { name: /Plazos y Atrasados/i }));

        expect(screen.getByRole('heading', { name: /Control de Plazos y Postulaciones Atrasadas/i })).toBeInTheDocument();

        const filaAtrasada = screen.getByTestId('caso-plazo-101');
        expect(filaAtrasada).toHaveClass('fila-atrasada');
        expect(within(filaAtrasada).getByText(/Atrasada \(1,3 d\)/)).toBeInTheDocument();
        expect(screen.getByTestId('caso-plazo-102')).not.toHaveClass('fila-atrasada');

        // promedio null => "Sin datos" (no 0)
        expect(within(screen.getByTestId('promedio-EN_PROCESO')).getByText('Sin datos')).toBeInTheDocument();
        expect(within(screen.getByTestId('promedio-PENDIENTE')).getByText('4,1 d')).toBeInTheDocument();
        expect(within(screen.getByTestId('atrasadas-PENDIENTE')).getByText('1')).toBeInTheDocument();

        // Carga por evaluador, incluida la fila "Sin asignar"
        expect(screen.getAllByText('Sin asignar').length).toBeGreaterThan(0);

        await user.selectOptions(screen.getByLabelText(/Filtrar por estado de plazo/i), 'ATRASADA');
        expect(screen.getByText('Andrés Morales')).toBeInTheDocument();
        expect(screen.queryByText('César Pino')).not.toBeInTheDocument();

        await user.selectOptions(screen.getByLabelText(/Filtrar por estado de plazo/i), 'EN_PLAZO');
        expect(screen.queryByTestId('caso-plazo-101')).not.toBeInTheDocument();

        await user.selectOptions(screen.getByLabelText(/Filtrar por estado de plazo/i), 'TODAS');
        await user.selectOptions(screen.getByLabelText(/Filtrar por etapa/i), 'NUEVA_POSTULACION');
        expect(screen.getByText('César Pino')).toBeInTheDocument();
        expect(screen.queryByText('Andrés Morales')).not.toBeInTheDocument();

        await user.selectOptions(screen.getByLabelText(/Filtrar por etapa/i), 'TODAS');
        await user.type(screen.getByPlaceholderText(/Buscar candidato/i), 'beatriz');
        expect(screen.getByText('Beatriz Vidal')).toBeInTheDocument();
        expect(screen.queryByText('César Pino')).not.toBeInTheDocument();
        await user.clear(screen.getByPlaceholderText(/Buscar candidato/i));

        await user.click(screen.getByTestId('caso-plazo-101'));
        expect(onSeleccionar).toHaveBeenCalledWith(solicitudesMock[0]);
    });

    it('el filtro por evaluador vuelve a pedir ?responsableId= y "Todos" omite el parámetro', async () => {
        const user = userEvent.setup();
        renderMetricas({ rolActual: 'JEFATURA', esAdmin: false });

        await user.click(await screen.findByRole('button', { name: /Plazos y Atrasados/i }));
        const selectEvaluador = screen.getByLabelText('Filtrar por evaluador');
        // "Sin asignar" (responsableId null) no es filtrable
        expect(within(selectEvaluador).getAllByRole('option')).toHaveLength(2);

        await user.selectOptions(selectEvaluador, '10');
        await waitFor(() => {
            expect(api.get).toHaveBeenCalledWith('/metricas/plazos', { params: { responsableId: '10' } });
        });
        await waitFor(() => expect(screen.queryByText('César Pino')).not.toBeInTheDocument());
        expect(screen.getByText('50%')).toBeInTheDocument();

        await user.selectOptions(selectEvaluador, 'TODOS');
        expect(await screen.findByText('César Pino')).toBeInTheDocument();
    });

    it('no consulta ni muestra plazos para PSICOLOGO', async () => {
        renderMetricas({ rolActual: 'PSICOLOGO', esAdmin: false });
        expect(screen.queryByRole('button', { name: /Plazos y Atrasados/i })).not.toBeInTheDocument();
        expect(api.get).not.toHaveBeenCalledWith('/metricas/plazos', expect.anything());
        expect(api.get).not.toHaveBeenCalledWith('/metricas/plazos', undefined);
    });

    it('oculta la sección si el backend responde 403', async () => {
        api.get.mockRejectedValue({ response: { status: 403 } });
        renderMetricas({ rolActual: 'ANALISTA', esAdmin: false });
        await waitFor(() => expect(api.get).toHaveBeenCalled());
        await waitFor(() => {
            expect(screen.queryByRole('button', { name: /Plazos y Atrasados/i })).not.toBeInTheDocument();
        });
        expect(screen.queryByText(/Control de Plazos y SLA Activo/i)).not.toBeInTheDocument();
    });

    it('muestra el mensaje del backend si falla con otro error', async () => {
        const user = userEvent.setup();
        api.get.mockRejectedValue({ response: { status: 500, data: { message: 'Error al calcular plazos' } } });
        renderMetricas();
        await user.click(screen.getByRole('button', { name: /Plazos y Atrasados/i }));
        expect(await screen.findByText('Error al calcular plazos')).toBeInTheDocument();
        expect(screen.getByText(/No hay postulaciones abiertas/i)).toBeInTheDocument();
    });

    it('permite visualizar la subvista Rendimiento del Equipo para roles con supervisión', async () => {
        const user = userEvent.setup();

        render(
            <MetricasPsicologo
                esAdmin={true}
                metricasEquipo={{
                    totalPsicologos: 1,
                    totalAsignadasPsicologos: 3,
                    sinAsignar: 0,
                    promedioDiasEquipo: 3,
                    psicologos: [
                        {
                            psicologoId: 10,
                            nombre: 'Psicóloga Ana',
                            correo: 'ana@aquachile.cl',
                            totalAsignadas: 3,
                            pendientes: 1,
                            enEvaluacion: 1,
                            finalizadas: 1,
                            tasaFinalizacion: 33,
                            aptos: 1,
                            aptosConObservaciones: 0,
                            noAptos: 0,
                            promedioDiasResolucion: 3
                        }
                    ]
                }}
                solicitudes={solicitudesMock}
                solicitudesFiltradas={solicitudesMock}
                columnas={columnas}
                areasDisponibles={['Operativo']}
                obtenerColorFamilia={() => ({ bg: '#0284c7', text: '#fff' })}
                obtenerIniciales={() => 'PA'}
                onIrAlTablero={vi.fn()}
                onSeleccionarSolicitud={vi.fn()}
            />
        );

        await user.click(screen.getByRole('button', { name: /Rendimiento del Equipo/i }));
        expect(screen.getByRole('heading', { name: /Rendimiento del Equipo de Psicólogos/i })).toBeInTheDocument();
        expect(screen.getAllByText('Psicóloga Ana').length).toBeGreaterThanOrEqual(1);
    });
});