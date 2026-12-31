import { describe, expect, it } from 'vitest';
import { avisoMovidos, filtrarGrupos, nombreDe, nombreGrupo, opcionesGrupo, validateGrupo } from './grupos.js';

const grupos = [
	{ id: 2, grado: 2, nombre: '2°', activo: true },
	{ id: 1, grado: 1, nombre: '1°', activo: 1 },
	{ id: 3, grado: 3, nombre: '3°', activo: true },
	{ id: 4, grado: 6, nombre: '6°', activo: false },
];

describe('grupos (2026-12-22)', () => {
	it('nombre igual al de la BD', () => {
		expect(nombreGrupo(1)).toBe('1°');
		expect(nombreGrupo(3)).toBe('3°');
	});
	it('opciones: solo activos y en orden; el actual inactivo se conserva', () => {
		expect(opcionesGrupo(grupos).map(g => g.nombre)).toEqual(['1°', '2°', '3°']);
		expect(opcionesGrupo(grupos, 4).map(g => g.nombre)).toEqual(['1°', '2°', '3°', '6°']);
	});
	it('filtro de la lista: activos por defecto, inactivos o todos', () => {
		expect(filtrarGrupos(grupos).length).toBe(3);
		expect(filtrarGrupos(grupos, { estado: 'inactivos' }).map(g => g.id)).toEqual([4]);
		expect(filtrarGrupos(grupos, { estado: 'todos' }).length).toBe(4);
	});
	it('nombre por id', () => {
		expect(nombreDe(grupos, '2')).toBe('2°');
		expect(nombreDe(grupos, 99)).toBe('');
	});
	it('validación: grado 1-6 y sin duplicados (aunque esté inactivo)', () => {
		expect(validateGrupo({ grado: '' })).toEqual({ grado: 'Elige el grado (1 a 6).' });
		expect(validateGrupo({ grado: 6 }, grupos)).toEqual({ grado: 'Ya existe el grupo 6°.' });
		expect(validateGrupo({ grado: 1 }, grupos, 1)).toEqual({});
		expect(validateGrupo({ grado: 4 }, grupos)).toEqual({});
	});
});

describe('grupos desactivados en filtros de consulta (revisión 2026-12-22)', () => {
	it('conInactivos: los activos primero y luego los desactivados', () => {
		expect(opcionesGrupo(grupos, null, { conInactivos: true }).map(g => g.nombre)).toEqual(['1°', '2°', '3°', '6°']);
	});
});

describe('avisoMovidos (inscripciones, 2026-12-31)', () => {
	it('dice cuántos pasaron y, al promover, cuántos siguen en su grupo anterior este semestre', () => {
		expect(avisoMovidos({ movidos: 1, conservan_grupo: 0 }, '2°', '1°')).toBe('1 alumno pasó a 2°.');
		expect(avisoMovidos({ movidos: 5, conservan_grupo: 2 }, '2°', '1°'))
			.toBe('5 alumnos pasaron a 2°. 2 ya tienen calificaciones este semestre: sus calificaciones de este semestre se siguen capturando en 1°.');
		expect(avisoMovidos({ movidos: 3, conservan_grupo: 1 }, '2°', '1°')).toContain('1 ya tiene calificaciones este semestre');
	});
});
