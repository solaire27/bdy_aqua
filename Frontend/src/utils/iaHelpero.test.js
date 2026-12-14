import { describe, it, expect } from 'vitest';
import { analizarEstadoIa, parsearAnalisisIa } from './iaHelper';

describe('iaHelper', () => {
    describe('analizarEstadoIa', () => {
        it('retorna estado pendiente cuando el texto es nulo, vacío o espacios', () => {
            expect(analizarEstadoIa(null)).toEqual({ estado: 'pendiente', puntaje: null });
            expect(analizarEstadoIa('   ')).toEqual({ estado: 'pendiente', puntaje: null });
        });

        it('detecta respuestas de error', () => {
            expect(analizarEstadoIa('Error al conectar con modelo')).toEqual({ estado: 'error', puntaje: null });
            expect(analizarEstadoIa('No se recibió respuesta válida del servicio')).toEqual({ estado: 'error', puntaje: null });
            expect(analizarEstadoIa('404 Not Found')).toEqual({ estado: 'error', puntaje: null });
        });

        it('detecta cuando el candidato no adjuntó CV', () => {
            expect(analizarEstadoIa('El postulante no adjuntó un archivo CV.')).toEqual({
                estado: 'sin_cv',
                puntaje: null
            });
        });

        it('extrae puntajes en formato X/10, X de 10 y Puntaje: X', () => {
            expect(analizarEstadoIa('Adecuación alta: 8.5/10')).toEqual({ estado: 'ok', puntaje: 8.5 });
            expect(analizarEstadoIa('Evaluación: 7,5 de 10')).toEqual({ estado: 'ok', puntaje: 7.5 });
            expect(analizarEstadoIa('Puntaje: 9')).toEqual({ estado: 'ok', puntaje: 9 });
        });

        it('ignora puntajes fuera del rango 0-10', () => {
            expect(analizarEstadoIa('Puntaje: 15')).toEqual({ estado: 'ok', puntaje: null });
        });
    });

    describe('parsearAnalisisIa', () => {
        it('retorna vacío si no hay texto y mantiene el texto crudo si el estado no es ok', () => {
            expect(parsearAnalisisIa('')).toEqual({ resumen: '', preguntas: [] });
            expect(parsearAnalisisIa('Error interno')).toEqual({ resumen: 'Error interno', preguntas: [] });
        });

        it('separa resumen, preguntas numeradas y elimina la nota final', () => {
            const texto = [
                'Buen perfil técnico 8/10.',
                'Preguntas sugeridas:',
                '1) ¿Cuál fue tu rol en planta?',
                '2) ¿Cómo gestionas turnos críticos?',
                'Nota: Este análisis es referencial.'
            ].join('\n');

            const res = parsearAnalisisIa(texto);
            expect(res.resumen).toBe('Buen perfil técnico 8/10.');
            expect(res.preguntas).toEqual([
                '¿Cuál fue tu rol en planta?',
                '¿Cómo gestionas turnos críticos?'
            ]);
        });

        it('soporta preguntas en formato de viñetas cuando no están numeradas', () => {
            const texto = [
                'Perfil acorde 7/10.',
                'Preguntas sugeridas:',
                '- Experiencia previa en acuicultura',
                '- Disponibilidad de traslado'
            ].join('\n');

            const res = parsearAnalisisIa(texto);
            expect(res.preguntas).toEqual([
                'Experiencia previa en acuicultura',
                'Disponibilidad de traslado'
            ]);
        });
    });
});