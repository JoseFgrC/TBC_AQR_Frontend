import { describe, expect, it } from 'vitest';
import { debeAvisar, vencimientoDe } from './sesion.js';

const token = payload => `x.${btoa(JSON.stringify(payload)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.y`;

describe('vencimiento de la sesión', () => {
	it('lee exp del token', () => {
		expect(vencimientoDe(token({ id: 1, exp: 1_800_000_000 })).getTime()).toBe(1_800_000_000_000);
	});
	it('token ilegible: null', () => {
		expect(vencimientoDe('basura')).toBeNull();
		expect(vencimientoDe(null)).toBeNull();
	});
	it('avisa en los últimos 10 minutos, no antes ni después de vencer', () => {
		const vence = new Date('2026-12-21T20:00:00');
		expect(debeAvisar(vence, new Date('2026-12-21T19:49:00'))).toBe(false);
		expect(debeAvisar(vence, new Date('2026-12-21T19:50:00'))).toBe(true);
		expect(debeAvisar(vence, new Date('2026-12-21T19:59:59'))).toBe(true);
		expect(debeAvisar(vence, new Date('2026-12-21T20:00:01'))).toBe(false);
		expect(debeAvisar(null)).toBe(false);
	});
});
