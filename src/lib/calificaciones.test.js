import { describe, expect, it } from 'vitest';
import {
	aplicarCambios, cellKey, materiasVisibles, resumenAlumno, describeCambio, errorCalificacion, estadoMateria, formatCalificacion, gridChanges, gridErrors, gridFrom,
	nombreReporteCalificaciones, parseCalificacion, validateSemestre, validateMateria, nombreSemestre, sugerirSemestre, semestrePorDefecto,
	parsearMateriasLote, asignacionesDe, alternarTodos, cambiosAsignacion, asignacionesParaGuardar, claveAsignacion, filtrarMaterias, chipsAlumno, filtrarBoletas,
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
	it('validateMateria y validateSemestre', () => {
		expect(validateMateria({ nombre: '  ' })).toEqual({ nombre: expect.any(String) });
		expect(validateMateria({ nombre: 'x'.repeat(101) }).nombre).toMatch(/100/);
		expect(validateMateria({ nombre: 'Química' })).toEqual({});
		const ok = { nombre: 'Feb – Jul 2027', fecha_inicio: '2027-02-01', fecha_fin: '2027-07-31' };
		expect(validateSemestre(ok)).toEqual({});
		expect(validateSemestre({ ...ok, nombre: '' }).nombre).toMatch(/Semestre|semestre/);
		expect(validateSemestre({ ...ok, nombre: 'x'.repeat(61) }).nombre).toMatch(/60/);
		expect(validateSemestre({ ...ok, fecha_fin: '2027-02-01' }).fecha_fin).toMatch(/posterior/);
		expect(Object.keys(validateSemestre({ nombre: 'X' }))).toEqual(['fecha_inicio', 'fecha_fin']);
	});
	it('nombreReporteCalificaciones: igual que el backend', () => {
		expect(nombreReporteCalificaciones({ grado: '1°A', semestre: 'Semestre 2026-B' }, 'pdf')).toBe('calificaciones-1A-Semestre-2026-B.pdf');
		expect(nombreReporteCalificaciones({ grado: '1°', semestre: 'Ago 2026 – Ene 2027' }, 'pdf', 'boletas')).toBe('boletas-1-Ago-2026-Ene-2027.pdf');
		expect(nombreReporteCalificaciones({ grado: '', semestre: '' }, 'csv')).toBe('calificaciones-grupo-semestre.csv');
	});
});

describe('resumenAlumno (2026-12-21)', () => {
	const materia = (parciales, estado) => ({ parciales, estado });
	it('promedio de los parciales capturados y estado general', () => {
		expect(resumenAlumno([materia([8, 9, 7], 'Aprobada'), materia([10, 8, 9], 'Aprobada')])).toEqual({ promedio: 8.5, estado: 'Aprobado' });
		expect(resumenAlumno([materia([6, 7, 6], 'Reprobada'), materia([9, null, null], 'Pendiente')])).toEqual({ promedio: 7, estado: 'Reprobado' });
		expect(resumenAlumno([materia([9, null, null], 'Pendiente')])).toEqual({ promedio: 9, estado: 'Pendiente' });
	});
	it('promedio sin redondear, igual que el backend (Boletas, PDF y portal): 8.0, 8.1, 8.1 -> 8.0', () => {
		expect(resumenAlumno([materia([8, 8.1, 8.1], 'Aprobada')]).promedio).toBe(8);
	});
	it('sin calificaciones: sin promedio y pendiente', () => {
		expect(resumenAlumno([materia([null, null, null], 'Pendiente')])).toEqual({ promedio: null, estado: 'Pendiente' });
		expect(resumenAlumno([])).toEqual({ promedio: null, estado: 'Pendiente' });
	});
});

describe('materiasVisibles (revisión 2026-12-22)', () => {
	const materias = [{ id: 1, activo: 1 }, { id: 2, activo: 0 }];
	it('solo activas por defecto; con la opción, también las inactivas', () => {
		expect(materiasVisibles(materias).map(m => m.id)).toEqual([1]);
		expect(materiasVisibles(materias, true).map(m => m.id)).toEqual([1, 2]);
	});
});

describe('semestres (2026-12-30)', () => {
	it('nombreSemestre: "Feb – Jul 2027" y "Ago 2026 – Ene 2027"', () => {
		expect(nombreSemestre('2027-02-01', '2027-07-31')).toBe('Feb – Jul 2027');
		expect(nombreSemestre('2026-08-01', '2027-01-31')).toBe('Ago 2026 – Ene 2027');
	});
	it('sugerirSemestre: el que sigue al más reciente, alternando Ago–Ene y Feb–Jul', () => {
		const agoEne = [{ nombre: 'Ago 2026 – Ene 2027', fecha_inicio: '2026-08-01', fecha_fin: '2027-01-31' }];
		expect(sugerirSemestre(agoEne)).toEqual({ nombre: 'Feb – Jul 2027', fecha_inicio: '2027-02-01', fecha_fin: '2027-07-31' });
		const febJul = [{ nombre: 'Feb – Jul 2027', fecha_inicio: '2027-02-01', fecha_fin: '2027-07-31' }, ...agoEne];
		expect(sugerirSemestre(febJul)).toEqual({ nombre: 'Ago 2027 – Ene 2028', fecha_inicio: '2027-08-01', fecha_fin: '2028-01-31' });
	});
	it('sugerirSemestre sin semestres: el que contiene hoy; no repite un nombre', () => {
		expect(sugerirSemestre([], new Date(2026, 11, 29))).toEqual({ nombre: 'Ago 2026 – Ene 2027', fecha_inicio: '2026-08-01', fecha_fin: '2027-01-31' });
		expect(sugerirSemestre([], new Date(2027, 0, 10)).fecha_inicio).toBe('2026-08-01');
		expect(sugerirSemestre([], new Date(2027, 3, 10)).nombre).toBe('Feb – Jul 2027');
		const repetido = [{ nombre: 'feb – jul 2027', fecha_inicio: '2026-08-01', fecha_fin: '2027-01-31' }];
		expect(sugerirSemestre(repetido).nombre).toBe('Feb – Jul 2027 (2)');
	});
	it('semestrePorDefecto: el actual; si no, el primero', () => {
		expect(semestrePorDefecto([{ id: 2, estado: 'proximo' }, { id: 1, estado: 'actual' }]).id).toBe(1);
		expect(semestrePorDefecto([{ id: 2, estado: 'terminado' }]).id).toBe(2);
		expect(semestrePorDefecto([])).toBe(null);
	});
});

describe('pegar varias materias (2026-12-30)', () => {
	it('marca nuevas, existentes, repetidas, vacías y largas; ignora renglones vacíos al final', () => {
		const filas = parsearMateriasLote('Física\n\n  física  \nMATEMÁTICAS\n' + 'x'.repeat(101) + '\nQuímica   I\n\n\n', [{ nombre: 'Matematicas' }]);
		expect(filas).toEqual([
			{ nombre: 'Física', estado: 'nueva' },
			{ nombre: '', estado: 'vacia' },
			{ nombre: 'física', estado: 'repetida' },
			{ nombre: 'MATEMÁTICAS', estado: 'existente' },
			{ nombre: 'x'.repeat(101), estado: 'larga' },
			{ nombre: 'Química I', estado: 'nueva' },
		]);
		expect(parsearMateriasLote('')).toEqual([]);
	});
});

describe('cuadrícula de asignación (2026-12-30)', () => {
	const materias = [{ id: 1, grupos: [{ id: 10 }, { id: 11 }] }, { id: 2, grupos: [] }];
	it('asignacionesDe, cambios y lo que se guarda', () => {
		const original = asignacionesDe(materias);
		expect([...original].sort()).toEqual(['1:10', '1:11']);
		const draft = new Set(original);
		draft.delete('1:11');
		draft.add(claveAsignacion(2, 10));
		expect(cambiosAsignacion(original, draft)).toBe(2);
		expect(asignacionesParaGuardar(draft)).toEqual([{ id_materia: 1, id_grupo: 10 }, { id_materia: 2, id_grupo: 10 }]);
	});
	it('alternarTodos: marca toda la fila o columna; si ya estaba completa, la quita', () => {
		const fila = ['2:10', '2:11'];
		const marcada = alternarTodos(new Set(['1:10']), fila);
		expect([...marcada].sort()).toEqual(['1:10', '2:10', '2:11']);
		expect([...alternarTodos(marcada, fila)]).toEqual(['1:10']);
	});
});

describe('filtros (2026-12-30)', () => {
	const materias = [{ nombre: 'Matemáticas I', estado: 'Aprobada' }, { nombre: 'Historia', estado: 'Reprobada' }, { nombre: 'Física', estado: 'Pendiente' }];
	it('filtrarMaterias por estado y búsqueda sin acentos', () => {
		expect(filtrarMaterias(materias, 'Reprobada').map(m => m.nombre)).toEqual(['Historia']);
		expect(filtrarMaterias(materias, 'todas', 'matematicas').map(m => m.nombre)).toEqual(['Matemáticas I']);
		expect(filtrarMaterias(materias, 'Aprobada', 'fis')).toEqual([]);
	});
	it('chipsAlumno', () => {
		expect(chipsAlumno({ materias: [{}], reprobadas: 1, pendientes: 2 })).toEqual([{ label: '1 reprobada', tone: 'danger' }, { label: '2 pendientes', tone: 'muted' }]);
		expect(chipsAlumno({ materias: [{}, {}], reprobadas: 0, pendientes: 0 })).toEqual([{ label: 'Todo aprobado', tone: 'ok' }]);
		expect(chipsAlumno({ materias: [] })).toEqual([{ label: 'Sin materias', tone: 'muted' }]);
	});
});

describe('filtrarBoletas (2026-12-30)', () => {
	const alumnos = [
		{ nombre: 'Ana López', materias: [{}, {}], aprobadas: 2, reprobadas: 0, pendientes: 0 },
		{ nombre: 'Beto Ruiz', materias: [{}, {}], aprobadas: 0, reprobadas: 1, pendientes: 1 },
		{ nombre: 'Álvaro', materias: [], aprobadas: 0, reprobadas: 0, pendientes: 0 },
	];
	it('por estado, igual que el backend, y por nombre sin acentos', () => {
		expect(filtrarBoletas(alumnos, 'aprobado').map(a => a.nombre)).toEqual(['Ana López']);
		expect(filtrarBoletas(alumnos, 'reprobadas').map(a => a.nombre)).toEqual(['Beto Ruiz']);
		expect(filtrarBoletas(alumnos, 'pendientes').map(a => a.nombre)).toEqual(['Beto Ruiz']);
		expect(filtrarBoletas(alumnos, 'todos', 'alva').map(a => a.nombre)).toEqual(['Álvaro']);
	});
});

describe('rangoSemestre (2026-12-30)', () => {
	it('fechas cortas sin día de la semana', async () => {
		const { rangoSemestre } = await import('./calificaciones.js');
		expect(rangoSemestre({ fecha_inicio: '2026-08-01', fecha_fin: '2027-01-31' })).toBe('1 ago 2026 al 31 ene 2027');
	});
});
