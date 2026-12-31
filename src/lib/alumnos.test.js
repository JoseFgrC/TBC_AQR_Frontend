import { describe, expect, it } from 'vitest';
import { alumnoChanges, filterAlumnos, sortAlumnos, tieneTelegram } from './alumnos.js';

const alumnos = [
	{ id: 1, nombre: 'Ana Sofía Torres', id_grupo: 7, grado: '3°B', activo: 1, tutores: 'Guadalupe Torres' },
	{ id: 2, nombre: 'Luis Hernández', id_grupo: 9, grado: '6°A', activo: 1, tutores: null },
	{ id: 3, nombre: 'Jorge Salas', id_grupo: 7, grado: '3°B', activo: 0, tutores: 'María López' },
	{ id: 4, nombre: 'Sin Grado', id_grupo: null, grado: null, activo: 1, tutores: null },
];

describe('filterAlumnos', () => {
	it('por defecto solo activos', () => {
		expect(filterAlumnos(alumnos).map(a => a.id)).toEqual([1, 2, 4]);
	});
	it('grupo (id del catálogo), sin grupo y estado', () => {
		expect(filterAlumnos(alumnos, { grupo: '7', estado: 'todos' }).map(a => a.id)).toEqual([1, 3]);
		expect(filterAlumnos(alumnos, { grupo: 'sin' }).map(a => a.id)).toEqual([4]);
		expect(filterAlumnos(alumnos, { estado: 'inactivos' }).map(a => a.id)).toEqual([3]);
	});
	it('busca en nombre, grado y tutores sin acentos ni mayúsculas', () => {
		expect(filterAlumnos(alumnos, { search: 'sofia' }).map(a => a.id)).toEqual([1]);
		expect(filterAlumnos(alumnos, { search: 'LOPEZ', estado: 'todos' }).map(a => a.id)).toEqual([3]);
		expect(filterAlumnos(alumnos, { search: '6°a' }).map(a => a.id)).toEqual([2]);
	});
});

describe('alumnoChanges (PUT solo con lo que cambió)', () => {
	const alumno = { nombre: 'Ana', id_grupo: 7 };
	it('nada cambió', () => expect(alumnoChanges(alumno, { nombre: ' Ana ', idGrupo: '7' })).toEqual({}));
	it('nombre y grupo', () => expect(alumnoChanges(alumno, { nombre: 'Ana María', idGrupo: '9' })).toEqual({ nombre: 'Ana María', id_grupo: 9 }));
	it('sin grupo elegido no se manda (el grupo no se quita, se cambia)', () => expect(alumnoChanges(alumno, { nombre: 'Ana', idGrupo: '' })).toEqual({}));
	it('sin grupo antes y elegido ahora', () => expect(alumnoChanges({ nombre: 'Ana', id_grupo: null }, { nombre: 'Ana', idGrupo: '3' })).toEqual({ id_grupo: 3 }));
});

describe('sortAlumnos y tieneTelegram (2026-12-21)', () => {
	const lista = [
		{ id: 1, nombre: 'Zoe', grado: '2°A', tutores_con_telegram: 0 },
		{ id: 2, nombre: 'ana', grado: '10°A', tutores_con_telegram: 1 },
		{ id: 3, nombre: 'Beto', grado: null },
		{ id: 4, nombre: 'Carla', grado: '2°A' },
	];
	it('por nombre sin importar mayúsculas', () => {
		expect(sortAlumnos(lista).map(a => a.id)).toEqual([2, 3, 4, 1]);
	});
	it('por grupo en orden natural, sin grupo al final', () => {
		expect(sortAlumnos(lista, 'grupo').map(a => a.id)).toEqual([4, 1, 2, 3]);
	});
	it('no cambia la lista original', () => {
		sortAlumnos(lista, 'grupo');
		expect(lista[0].id).toBe(1);
	});
	it('Telegram vinculado si algún tutor lo tiene', () => {
		expect(lista.map(tieneTelegram)).toEqual([false, true, false, false]);
	});
});

describe('estado de baja (2026-12-30)', () => {
	it('"Egresó" si terminó el 6° semestre; "Dado de baja" en otro caso; nada si está activo', async () => {
		const { estadoBaja, MOTIVOS_BAJA } = await import('./alumnos.js');
		expect(estadoBaja({ activo: 0, motivo_baja: 'egreso' })).toBe('Egresó');
		expect(estadoBaja({ activo: 0, motivo_baja: 'baja' })).toBe('Dado de baja');
		expect(estadoBaja({ activo: 0, motivo_baja: null })).toBe('Dado de baja');
		expect(estadoBaja({ activo: 1 })).toBe(null);
		expect(MOTIVOS_BAJA.map(m => m.value)).toEqual(['baja', 'egreso']);
	});
});
