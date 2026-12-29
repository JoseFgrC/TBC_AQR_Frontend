import { describe, expect, it } from 'vitest';
import {
	estadoAcceso, estadoMateria, formatDia, formatMes, moverMes, normalizeCodigo, normalizeNumero, nota, registroTexto, resumenDia,
	validateActivacion, validateLoginAlumno,
} from './portal.js';
import { homeScreen } from './entry.js';

describe('entrada del portal', () => {
	it('una sesión de alumno va al portal, nunca al panel ni al escáner', () => {
		expect(homeScreen({ token: 't', user: { tipo: 'alumno', nombre: 'Ana' } })).toBe('portal');
		expect(homeScreen({ token: 't', user: { tipo: 'alumno', rol: 'directora' } })).toBe('portal');
	});
});

describe('número y código', () => {
	it('el número solo acepta 6 dígitos', () => {
		expect(normalizeNumero(' 12 34-56 7')).toBe('123456');
		expect(normalizeNumero('abc')).toBe('');
	});
	it('el código se escribe en mayúsculas con guion y sin letras confusas', () => {
		expect(normalizeCodigo('abcd')).toBe('ABCD');
		expect(normalizeCodigo('abcde')).toBe('ABCD-E');
		expect(normalizeCodigo('ab cd-ef gh')).toBe('ABCD-EFGH');
		expect(normalizeCodigo('A0O1IL')).toBe('A');
		expect(normalizeCodigo('ABCDEFGHJK')).toBe('ABCD-EFGH');
	});
});

describe('validaciones', () => {
	it('login: número de 6 dígitos y contraseña', () => {
		expect(validateLoginAlumno({ numero: '12345', password: '' })).toEqual({ numero: expect.any(String), password: expect.any(String) });
		expect(validateLoginAlumno({ numero: '123456', password: 'x' })).toEqual({});
	});
	it('activar: código completo, contraseña de 12+ y que coincidan', () => {
		const ok = { numero: '123456', codigo: 'ABCD-EFGH', password: 'mi perro come tacos', confirmar: 'mi perro come tacos' };
		expect(validateActivacion(ok)).toEqual({});
		expect(validateActivacion({ ...ok, codigo: 'ABC' }).codigo).toMatch(/8 letras/);
		expect(validateActivacion({ ...ok, password: 'corta', confirmar: 'corta' }).password).toMatch(/12/);
		expect(validateActivacion({ ...ok, confirmar: 'otra cosa distinta' }).confirmar).toMatch(/No coincide/);
	});
});

describe('textos', () => {
	it('estado de la cuenta para la directora', () => {
		expect(estadoAcceso('activa')).toEqual({ label: 'Activa', tone: 'ok' });
		expect(estadoAcceso('bloqueada').label).toBe('Bloqueada');
		expect(estadoAcceso('raro').label).toBe('Sin código');
	});
	it('estado de la materia con texto e ícono', () => {
		expect(estadoMateria('Aprobada')).toMatchObject({ label: 'Aprobado', icon: '✓' });
		expect(estadoMateria('Reprobada')).toMatchObject({ label: 'Reprobado', icon: '✕' });
		expect(estadoMateria(undefined).label).toBe('Pendiente');
	});
	it('notas con un decimal o raya', () => {
		expect(nota(8)).toBe('8.0');
		expect(nota(7.9)).toBe('7.9');
		expect(nota(null)).toBe('—');
	});
	it('meses y días', () => {
		expect(formatMes('2026-12')).toBe('Diciembre 2026');
		expect(moverMes('2026-12', 1)).toBe('2027-01');
		expect(moverMes('2026-01', -1)).toBe('2025-12');
		expect(formatDia('2026-12-22')).toEqual({ dia: 'martes', fecha: '22 de diciembre' });
	});
	it('resumen de cada día', () => {
		expect(resumenDia({ sin_clases: 'Nochebuena' })).toEqual({ label: 'Nochebuena', tone: 'muted' });
		expect(resumenDia({ falta: true }).label).toBe('Falta');
		expect(resumenDia({ entrada: { hora: '13:20', estado: 'retardo' } }).label).toBe('Retardo');
		expect(resumenDia({ entrada: { hora: '12:58', estado: 'puntual' } }).label).toBe('Asistió');
		expect(registroTexto({ hora: '16:00', estado: 'anticipada' }, 'salida')).toBe('16:00 · anticipada');
		expect(registroTexto(null, 'salida')).toBe('Sin salida');
	});
});
