import { afterEach, describe, expect, it } from 'vitest';
import { fijarEscuela } from './escuela.js';
import { tituloPestana } from './titulo.js';

// El nombre de la escuela ya no está en el código: sale de Datos de la escuela (BD).
describe('título de la pestaña', () => {
	afterEach(() => fijarEscuela({ nombre: '', nombre_corto: '' }));
	it('sección · nombre corto de la escuela', () => {
		fijarEscuela({ nombre: 'Telebachillerato de Prueba Núm. 7', nombre_corto: 'TBC 7' });
		expect(tituloPestana('Alumnos')).toBe('Alumnos · TBC 7');
		expect(tituloPestana('Escáner')).toBe('Escáner · TBC 7');
	});
	it('mientras no llegan los datos, un nombre genérico', () => {
		expect(tituloPestana('Alumnos')).toBe('Alumnos · Asistencia');
	});
});
