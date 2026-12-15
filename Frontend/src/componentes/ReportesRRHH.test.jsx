import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import ReportesRRHH from './ReportesRRHH';
import api from '../services/api';

vi.mock('../services/api', () => ({
    default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }
}));

describe('ReportesRRHH', () => {
    beforeEach(() => vi.clearAllMocks());

    it('muestra las líneas del reporte por estados', async () => {
        api.get.mockResolvedValueOnce({ data: { lineas: ['ESTADO: Solicitado', '  Entrevista 1'] } });
        render(<ReportesRRHH />);
        fireEvent.click(screen.getByText('Ejecutar reporte'));
        expect(await screen.findByText(/ESTADO: Solicitado/)).toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith('/reportes/estados');
    });

    it('muestra -1 como evaluación incompleta', async () => {
        api.get.mockResolvedValueOnce({ data: [{ entrevistaId: 3, promedio: -1 }] });
        render(<ReportesRRHH />);
        fireEvent.click(screen.getByText('Promedios IA'));
        fireEvent.click(screen.getByText('Cargar promedios'));
        expect(await screen.findByText('Evaluación incompleta')).toBeInTheDocument();
    });

    it('muestra el error del backend', async () => {
        api.get.mockRejectedValueOnce({ response: { data: { mensaje: 'Oracle no responde' } } });
        render(<ReportesRRHH />);
        fireEvent.click(screen.getByText('Ejecutar reporte'));
        expect(await screen.findByText('Oracle no responde')).toBeInTheDocument();
    });
});

describe('ReportesRRHH - demo de triggers', () => {
    beforeEach(() => vi.clearAllMocks());

    it('muestra el error ORA-20001 al cambiar el estado', async () => {
        api.put.mockRejectedValueOnce({ response: { status: 409, data: { mensaje: 'ORA-20001: faltan competencias' } } });
        render(<ReportesRRHH />);
        fireEvent.click(screen.getByText('Demo de triggers'));
        fireEvent.change(screen.getByLabelText('ID entrevista', { selector: '#estado-entrevista' }), { target: { value: '3' } });
        fireEvent.click(screen.getByText('Cambiar estado'));
        expect(await screen.findByText('ORA-20001: faltan competencias')).toBeInTheDocument();
        expect(api.put).toHaveBeenCalledWith('/reportes/entrevistas/3/estado', { estadoId: 3, resultado: 'Apto' });
    });

    it('asigna una decisión y muestra la auditoría', async () => {
        api.put.mockResolvedValueOnce({ data: {} });
        api.get.mockResolvedValueOnce({ data: [{ id: 99, decisionNueva: 'Seleccionado' }] });
        render(<ReportesRRHH />);
        fireEvent.click(screen.getByText('Demo de triggers'));
        fireEvent.change(screen.getByLabelText('ID entrevista', { selector: '#decision-entrevista' }), { target: { value: '5' } });
        fireEvent.click(screen.getByRole('button', { name: 'Asignar decisión' }));
        expect(await screen.findByText('99')).toBeInTheDocument();
        expect(api.put).toHaveBeenCalledWith('/reportes/entrevistas/5/decision', { decisionId: 1 });
    });
});
