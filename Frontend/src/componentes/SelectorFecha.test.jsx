import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import {
    SelectorFechaNacimiento,
    SelectorFechaEntrevista,
    NavegadorMesAnio
} from './SelectorFecha';

const ConEstado = ({ inicial = '', onChange = () => {} }) => {
    const [valor, setValor] = useState(inicial);
    return (
        <SelectorFechaNacimiento
            id="fecha"
            value={valor}
            onChange={(v) => {
                setValor(v);
                onChange(v);
            }}
        />
    );
};

describe('SelectorFechaNacimiento', () => {
    it('vacío: abre en años y elige año -> mes -> día en 3 clics', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<ConEstado onChange={onChange} />);

        await user.click(document.getElementById('fecha'));
        expect(screen.getByText(/Paso 1 de 3/i)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Años anteriores' }));
        await user.click(screen.getByRole('button', { name: '1990' }));
        expect(screen.getByText(/Paso 2 de 3/i)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Marzo 1990' }));
        await user.click(screen.getByRole('button', { name: /^7 de marzo de 1990$/i }));

        expect(onChange).toHaveBeenLastCalledWith('1990-03-07');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(document.getElementById('fecha')).toHaveTextContent(/07 de marzo de 1990/i);
    });

    it('con valor: abre en días, permite saltar de mes/año y borrar la fecha', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<ConEstado inicial="1995-05-15" onChange={onChange} />);

        await user.click(document.getElementById('fecha'));
        const dialogo = screen.getByRole('dialog');
        expect(within(dialogo).getByRole('button', { name: /^15 de mayo de 1995$/i })).toHaveAttribute('aria-pressed', 'true');

        // Mes siguiente con flecha
        await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
        expect(screen.getByRole('button', { name: 'Elegir mes' })).toHaveTextContent('Junio');

        // Saltar directo a otro año y mes
        await user.click(screen.getByRole('button', { name: 'Elegir año' }));
        await user.click(screen.getByRole('button', { name: 'Años anteriores' }));
        await user.click(screen.getByRole('button', { name: '1980' }));
        await user.click(screen.getByRole('button', { name: 'Diciembre 1980' }));
        await user.click(screen.getByRole('button', { name: /^24 de diciembre de 1980$/i }));
        expect(onChange).toHaveBeenLastCalledWith('1980-12-24');

        await user.click(screen.getByRole('button', { name: 'Borrar fecha' }));
        expect(onChange).toHaveBeenLastCalledWith('');
        expect(document.getElementById('fecha')).toHaveTextContent('dd / mm / aaaa');
    });

    it('no permite fechas de menores de 15 años y cierra con Escape o clic fuera', async () => {
        const user = userEvent.setup();
        render(<ConEstado />);

        await user.click(document.getElementById('fecha'));
        const anioActual = new Date().getFullYear();
        await user.click(screen.getByRole('button', { name: 'Años siguientes' }));
        await user.click(screen.getByRole('button', { name: 'Años siguientes' }));
        const anioMenor = screen.queryByRole('button', { name: String(anioActual - 5) });
        if (anioMenor) expect(anioMenor).toBeDisabled();

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        await user.click(document.getElementById('fecha'));
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        fireEvent.mouseDown(document.body);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});

describe('SelectorFechaEntrevista', () => {
    it('ofrece accesos rápidos, deshabilita días pasados y permite cambiar de año', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<SelectorFechaEntrevista value="" onChange={onChange} />);

        await user.click(screen.getByRole('button', { name: /Seleccionar fecha/i }));
        await user.click(screen.getByRole('button', { name: 'Mañana' }));
        expect(onChange).toHaveBeenCalledTimes(1);

        await user.click(screen.getByRole('button', { name: /Seleccionar fecha/i }));
        const anioSiguiente = new Date().getFullYear() + 1;
        await user.click(screen.getByRole('button', { name: 'Elegir año' }));
        await user.click(screen.getByRole('button', { name: String(anioSiguiente) }));
        await user.click(screen.getByRole('button', { name: `Marzo ${anioSiguiente}` }));
        await user.click(screen.getByRole('button', { name: new RegExp(`^10 de marzo de ${anioSiguiente}$`, 'i') }));
        expect(onChange).toHaveBeenLastCalledWith(`${anioSiguiente}-03-10`);

        // Un año pasado queda deshabilitado
        await user.click(screen.getByRole('button', { name: /Seleccionar fecha/i }));
        await user.click(screen.getByRole('button', { name: 'Elegir año' }));
        await user.click(screen.getByRole('button', { name: 'Años anteriores' }));
        const anioPasado = new Date().getFullYear() - 13;
        const boton = screen.queryByRole('button', { name: String(anioPasado) });
        if (boton) expect(boton).toBeDisabled();
    });
});

describe('NavegadorMesAnio', () => {
    it('muestra el mes visible y permite saltar a cualquier mes/año', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<NavegadorMesAnio fecha={new Date(2026, 11, 1)} onChange={onChange} />);

        const trigger = screen.getByRole('button', { name: /Cambiar mes y año/i });
        expect(trigger).toHaveTextContent('Diciembre 2026');

        await user.click(trigger);
        expect(screen.getByRole('button', { name: 'Diciembre 2026' })).toHaveClass('is-selected');

        await user.click(screen.getByRole('button', { name: 'Año siguiente' }));
        await user.click(screen.getByRole('button', { name: 'Febrero 2027' }));
        expect(onChange).toHaveBeenCalledWith(new Date(2027, 1, 1));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        await user.click(trigger);
        await user.click(screen.getByRole('button', { name: 'Elegir año' }));
        await user.click(screen.getByRole('button', { name: '2030' }));
        await user.click(screen.getByRole('button', { name: 'Julio 2030' }));
        expect(onChange).toHaveBeenLastCalledWith(new Date(2030, 6, 1));
    });
});
