import { afterEach, describe, expect, it, vi } from 'vitest';
import { navigate, setLeaveGuard } from './useHashRoute.js';

const hashChanged = () => new Promise(resolve => window.addEventListener('hashchange', resolve, { once: true }));

describe('setLeaveGuard: una página con cambios sin guardar frena cualquier navegación', () => {
	afterEach(() => setLeaveGuard(null));

	it('si el guardia la frena, la URL regresa a la página actual y el guardia recibe el destino', async () => {
		navigate('#/calificaciones');
		await hashChanged();
		const guard = vi.fn(() => true);
		setLeaveGuard(guard);
		location.hash = '#/';
		await hashChanged();
		expect(guard).toHaveBeenCalledWith('#/');
		await hashChanged(); // history.back() deshace la entrada nueva
		expect(location.hash).toBe('#/calificaciones');
	});

	it('si el guardia la deja pasar (o no hay guardia), se navega normal', async () => {
		navigate('#/horarios');
		await hashChanged();
		setLeaveGuard(() => false);
		navigate('#/alumnos');
		await hashChanged();
		expect(location.hash).toBe('#/alumnos');
	});
});
