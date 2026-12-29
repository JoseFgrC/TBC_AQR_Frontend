import { describe, expect, it } from 'vitest';
import { cambiosEscuela, formEscuela, validateEscuela } from './escuelaForm.js';
import { escuelaActual, fijarEscuela, nombreCorto, nombreEscuela } from './escuela.js';

describe('Datos de la escuela', () => {
	const base = { nombre: 'Telebachillerato de Prueba', nombre_corto: 'TBC P', cct: null, direccion: null, turno: 'vespertino' };
	it('nombre y nombre corto obligatorios; CCT opcional con formato SEP', () => {
		expect(validateEscuela({ nombre: '', nombre_corto: '' })).toEqual({ nombre: expect.any(String), nombre_corto: expect.any(String) });
		expect(validateEscuela({ ...formEscuela(base), cct: '123' }).cct).toMatch(/10 caracteres/);
		expect(validateEscuela({ ...formEscuela(base), cct: '06etk0001q' })).toEqual({});
		expect(validateEscuela({ ...formEscuela(base), nombre_corto: 'x'.repeat(41) }).nombre_corto).toMatch(/40/);
	});
	it('detecta cambios sin contar espacios de las orillas', () => {
		expect(cambiosEscuela(base, formEscuela(base))).toBe(false);
		expect(cambiosEscuela(base, { ...formEscuela(base), nombre: ' Telebachillerato de Prueba ' })).toBe(false);
		expect(cambiosEscuela(base, { ...formEscuela(base), cct: '06ETK0001Q' })).toBe(true);
	});
	it('la tienda avisa los datos nuevos y usa textos genéricos mientras no llegan', () => {
		expect(nombreEscuela({})).toBe('Asistencia escolar');
		expect(nombreCorto({ nombre: 'Escuela Larga' })).toBe('Escuela Larga');
		fijarEscuela(base);
		expect(escuelaActual().nombre_corto).toBe('TBC P');
		fijarEscuela({ nombre: '', nombre_corto: '' });
	});
});
