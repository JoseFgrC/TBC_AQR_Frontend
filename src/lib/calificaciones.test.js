import { describe, expect, it } from 'vitest';
import {
	aplicarCambios, alumnosParaBoleta, cellKey, materiasVisibles, resumenAlumno, describeCambio, errorCalificacion, estadoMateria, formatCalificacion, gridChanges, gridErrors, gridFrom,
	nombreReporteCalificaciones, parseCalificacion, validateCiclo, validateMateria,
} from './calificaciones.js';

describe('parseCalificacion y errorCalificacion', () => {
	it('acepta de 0 a 10 con un decimal, con punto o coma', () => {
		expect(parseCalificacion('8')).toBe(8);
		expect(parseCalificacion(' 8.5 ')).toBe(8.5);
		expect(parseCalificacion('8,5')).toBe(8.5);
		expect(parseCalificacion('0')).toBe(0);
		expect(parseCalificacion('10.0')).toBe(10);
	});
	it('vacía es null (no hay calificación)', () => {
		expect(parseCalificacion('')).toBeNull();
		expect(parseCalificacion('   ')).toBeNull();
		expect(errorCalificacion('')).toBe('');
	});
	it('rechaza fuera de rango, dos o tres decimales, negativos y texto', () => {
		for (const text of ['10.1', '11', '8.75', '8.755', '-1', 'ocho', '8.', '.5', '1e1', '100']) {
			expect(Number.isNaN(parseCalificacion(text)), text).toBe(true);
			expect(errorCalificacion(text), text).toMatch(/de 0 a 10/);
		}
	});
});

describe('estadoMateria: suma de 3 parciales >= 24', () => {
	it('4 + 10 + 10 = 24 aprueba', () => {
		expect(estadoMateria([4, 10, 10])).toEqual({ suma: 24, capturadas: 3, estado: 'Aprobada' });
	});
	it('8 + 8 + 7.9 = 23.9 reprueba (sin redondear)', () => {
		expect(estadoMateria([8, 8, 7.9])).toEqual({ suma: 23.9, capturadas: 3, estado: 'Reprobada' });
	});
	it('6.6 + 9.7 + 7.7 da 24 exacto (sin error de punto flotante)', () => {
		expect(6.6 + 9.7 + 7.7).toBeLessThan(24);
		expect(estadoMateria([6.6, 9.7, 7.7]).estado).toBe('Aprobada');
	});
	it('con parciales sin capturar queda Pendiente', () => {
		expect(estadoMateria([10, null, 10])).toEqual({ suma: 20, capturadas: 2, estado: 'Pendiente' });
		expect(estadoMateria([null, null, null])).toEqual({ suma: null, capturadas: 0, estado: 'Pendiente' });
	});
	it('ceros capturados reprueban', () => {
		expect(estadoMateria([0, 0, 0]).estado).toBe('Reprobada');
	});
});

describe('tabla de captura', () => {
	const captura = {
		alumnos: [{ id: 1, nombre: 'Ana' }, { id: 2, nombre: 'Beto' }],
		materias: [{ id: 10, nombre: 'Matemáticas' }, { id: 20, nombre: 'Historia' }],
		calificaciones: [{ id_alumno: 1, id_materia: 10, calificacion: 8 }, { id_alumno: 9, id_materia: 10, calificacion: 7 }],
	};
	it('gridFrom: una celda por alumno y materia; ignora alumnos que ya no están en el grupo', () => {
		expect(gridFrom(captura)).toEqual({ '1:10': '8.0', '1:20': '', '2:10': '', '2:20': '' });
		expect(gridFrom(null)).toEqual({});
	});
	it('gridChanges: solo lo que cambió; "8" igual a "8.0"; vaciar manda null', () => {
		const original = gridFrom(captura);
		const draft = { ...original, '1:10': '8', '1:20': '9,5', '2:10': '' };
		expect(gridChanges(original, draft)).toEqual([{ id_alumno: 1, id_materia: 20, calificacion: 9.5 }]);
		expect(gridChanges(original, { ...original, '1:10': '' })).toEqual([{ id_alumno: 1, id_materia: 10, calificacion: null }]);
	});
	it('gridErrors: marca solo las celdas no válidas', () => {
		expect(gridErrors({ '1:10': '8.5', '1:20': '10.5', '2:10': '' })).toEqual({ '1:20': expect.stringMatching(/de 0 a 10/) });
	});
	it('aplicarCambios: actualiza, agrega y quita sin tocar lo demás', () => {
		const antes = [{ id_alumno: 1, id_materia: 10, calificacion: 8 }, { id_alumno: 2, id_materia: 10, calificacion: 6 }];
		const despues = aplicarCambios(antes, [
			{ id_alumno: 1, id_materia: 10, calificacion: 9.5 },
			{ id_alumno: 2, id_materia: 10, calificacion: null },
			{ id_alumno: 2, id_materia: 20, calificacion: 7 },
		]);
		expect(despues).toEqual([{ id_alumno: 1, id_materia: 10, calificacion: 9.5 }, { id_alumno: 2, id_materia: 20, calificacion: 7 }]);
		expect(antes[0].calificacion).toBe(8);
		expect(gridFrom({ alumnos: [{ id: 1 }], materias: [{ id: 10 }], calificaciones: despues })).toEqual({ '1:10': '9.5' });
	});
	it('cellKey', () => {
		expect(cellKey(3, 7)).toBe('3:7');
	});
});

describe('listas y textos', () => {
	const materias = [
		{ id: 1, nombre: 'Mate', activo: 1, grupos: ['2°B', '1°A'] },
		{ id: 2, nombre: 'Historia', activo: 1, grupos: ['1°A'] },
		{ id: 3, nombre: 'Vieja', activo: 0, grupos: ['3°C'] },
	];
	it('describeCambio', () => {
		expect(describeCambio({ valor_anterior: 7, valor_nuevo: 8.5 })).toBe('7.0 → 8.5');
		expect(describeCambio({ valor_anterior: null, valor_nuevo: 7 })).toBe('Se capturó 7.0');
		expect(describeCambio({ valor_anterior: 9, valor_nuevo: null })).toBe('Se borró 9.0');
	});
	it('formatCalificacion', () => {
		expect(formatCalificacion(8)).toBe('8.0');
		expect(formatCalificacion(null)).toBe('');
	});
	it('validateMateria y validateCiclo', () => {
		expect(validateMateria({ nombre: '  ' })).toEqual({ nombre: expect.any(String) });
		expect(validateMateria({ nombre: 'x'.repeat(101) }).nombre).toMatch(/100/);
		expect(validateMateria({ nombre: 'Química' })).toEqual({});
		expect(validateCiclo({ nombre: '' }).nombre).toMatch(/Semestre/);
		expect(validateCiclo({ nombre: 'x'.repeat(61) }).nombre).toMatch(/60/);
		expect(validateCiclo({ nombre: 'Semestre 2026-B' })).toEqual({});
	});
	it('nombreReporteCalificaciones: igual que el backend', () => {
		expect(nombreReporteCalificaciones({ grado: '1°A', ciclo: 'Semestre 2026-B' }, 'pdf')).toBe('calificaciones-1A-Semestre-2026-B.pdf');
		expect(nombreReporteCalificaciones({ grado: '', ciclo: '' }, 'csv')).toBe('calificaciones-grupo-ciclo.csv');
	});
});

describe('resumenAlumno (2026-12-21)', () => {
	const materia = (parciales, estado) => ({ parciales, estado });
	it('promedio de los parciales capturados y estado general', () => {
		expect(resumenAlumno([materia([8, 9, 7], 'Aprobada'), materia([10, 8, 9], 'Aprobada')])).toEqual({ promedio: 8.5, estado: 'Aprobado' });
		expect(resumenAlumno([materia([6, 7, 6], 'Reprobada'), materia([9, null, null], 'Pendiente')])).toEqual({ promedio: 7, estado: 'Reprobado' });
		expect(resumenAlumno([materia([9, null, null], 'Pendiente')])).toEqual({ promedio: 9, estado: 'Pendiente' });
	});
	it('sin calificaciones: sin promedio y pendiente', () => {
		expect(resumenAlumno([materia([null, null, null], 'Pendiente')])).toEqual({ promedio: null, estado: 'Pendiente' });
		expect(resumenAlumno([])).toEqual({ promedio: null, estado: 'Pendiente' });
	});
});

describe('alumnosParaBoleta (revisión 2026-12-22)', () => {
	const alumnos = [
		{ id: 1, nombre: 'Zoe', id_grupo: 1, activo: 1 },
		{ id: 2, nombre: 'Elena', id_grupo: 1, activo: 0 },
		{ id: 3, nombre: 'Ana', id_grupo: 2, activo: 1 },
		{ id: 4, nombre: 'Beto', id_grupo: 1, activo: 1 },
	];
	it('los dados de baja también tienen boleta (al final y marcados)', () => {
		expect(alumnosParaBoleta(alumnos, '1').map(a => [a.id, a.baja])).toEqual([[4, false], [1, false], [2, true]]);
	});
	it('sin grupo: todos', () => {
		expect(alumnosParaBoleta(alumnos, '').map(a => a.id)).toEqual([3, 4, 1, 2]);
	});
});

describe('materiasVisibles (revisión 2026-12-22)', () => {
	const materias = [{ id: 1, activo: 1 }, { id: 2, activo: 0 }];
	it('solo activas por defecto; con la opción, también las inactivas', () => {
		expect(materiasVisibles(materias).map(m => m.id)).toEqual([1]);
		expect(materiasVisibles(materias, true).map(m => m.id)).toEqual([1, 2]);
	});
});
