import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Portal: si falla el cambio de semestre, se avisa y se puede reintentar (revisión 2026-12-30). Antes el selector
// regresaba solo al semestre anterior sin decir nada, y elegir el mismo otra vez no volvía a pedirlo.
const data = id => ({
	semestres: [{ id: 2, nombre: 'Semestre 2026-B', estado: 'actual' }, { id: 1, nombre: 'Semestre 2026-A', estado: 'terminado' }],
	semestre: id === 1 ? { id: 1, nombre: 'Semestre 2026-A', estado: 'terminado' } : { id: 2, nombre: 'Semestre 2026-B', estado: 'actual' },
	parciales: [1, 2, 3].map(numero => ({ numero, nombre: `Parcial ${numero}`, cerrado: true })),
	materias: [{ id: 1, nombre: 'Español', parciales: [8, 8, 8], suma: 24, estado: 'Aprobada' }],
	resumen: { promedio: 8, aprobadas: 1, reprobadas: 0, pendientes: 0 },
});
vi.mock('../api/endpoints.js', () => ({
	getMisCalificaciones: vi.fn(async id => data(id)),
	descargarMiBoleta: vi.fn(),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let container;
let root;
beforeEach(() => {
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
});
afterEach(() => {
	act(() => root.unmount());
	container.remove();
});
const esperar = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });

it('si falla el cambio de semestre, avisa y "Reintentar" lo vuelve a pedir', async () => {
	const { getMisCalificaciones } = await import('../api/endpoints.js');
	const { default: Calificaciones } = await import('./Calificaciones.jsx');
	await act(async () => { root.render(<Calificaciones />); });
	await esperar();
	getMisCalificaciones.mockRejectedValueOnce(Object.assign(new Error('Sin conexión'), { status: 0 }));
	const select = container.querySelector('select');
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, '1');
		select.dispatchEvent(new Event('change', { bubbles: true }));
	});
	await esperar();
	const alerta = container.querySelector('[role="alert"]');
	expect(alerta?.textContent ?? '').toContain('Reintentar');
	await act(async () => { alerta.querySelector('button').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
	await esperar();
	expect(getMisCalificaciones).toHaveBeenLastCalledWith(1);
	expect(container.querySelector('.resumen__ciclo')?.textContent ?? container.textContent).toContain('Semestre 2026-A');
});
