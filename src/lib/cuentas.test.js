import { describe, expect, it } from 'vitest';
import { isActiva, validateCambioPassword, validateCuenta, validatePassword } from './cuentas.js';

describe('cuentas (reglas de auth.schemas.js)', () => {
	it('contraseña de 12 a 100', () => {
		expect(validatePassword('')).toMatch(/Escribe/);
		expect(validatePassword('12345678901')).toMatch(/12/);
		expect(validatePassword('x'.repeat(101))).toMatch(/100/);
		expect(validatePassword('123456789012')).toBeNull();
	});
	it('nueva cuenta', () => {
		expect(Object.keys(validateCuenta({ nombre: '', email: 'malo', password: '1' }))).toEqual(['nombre', 'email', 'password']);
		expect(validateCuenta({ nombre: 'Portero', email: 'entrada@escuela.com', password: 'Entrada-1234' })).toEqual({});
	});
	it('cambio de contraseña propia', () => {
		expect(validateCambioPassword({ actual: '', nueva: 'Nueva-clave-1234', confirmar: 'Nueva-clave-1234' })).toEqual({ actual: 'Escribe tu contraseña actual.' });
		expect(validateCambioPassword({ actual: 'a', nueva: 'Nueva-clave-1234', confirmar: 'Nueva-clave-12' })).toEqual({ confirmar: 'No coincide con la contraseña nueva.' });
		expect(validateCambioPassword({ actual: 'a', nueva: 'Nueva-clave-1234', confirmar: 'Nueva-clave-1234' })).toEqual({});
	});
	it('activo puede llegar como booleano o 0/1', () => {
		expect([true, 1, '1', false, 0, null].map(value => isActiva({ activo: value }))).toEqual([true, true, true, false, false, false]);
	});
});
