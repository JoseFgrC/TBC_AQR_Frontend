import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PanelContext } from './context.js';

// Hallazgos menores de la revisión (2026-12-31): avisos de Materias y Semestres.
vi.mock('../api/endpoints.js', () => ({
	createMaterias: vi.fn(async () => ({ creadas: [], existentes: [{ id: 1, nombre: 'Física', creada: false }] })),
	deleteMateria: vi.fn(), guardarAsignaciones: vi.fn(), updateMateria: vi.fn(),
	setPeriodoAbierto: vi.fn(async () => { throw Object.assign(new Error('El periodo no existe'), { status: 404 }); }),
	updateSemestre: vi.fn(async () => ({})),
}));
vi.mock('../components/Dialog.jsx', () => ({ useConfirm: () => async () => true }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let container;
let root;
const notify = vi.fn();
beforeEach(() => {
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
});
afterEach(() => {
	act(() => root.unmount());
	container.remove();
	vi.clearAllMocks();
});
const pintar = async elemento => { await act(async () => { root.render(<PanelContext.Provider value={{ notify }}>{elemento}</PanelContext.Provider>); }); };
const click = async el => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const boton = texto => [...container.querySelectorAll('button')].find(b => b.textContent.includes(texto));

it('agregar materias que ya existían (el servidor no creó ninguna): lo dice en vez de "Se agregaron 0 materias"', async () => {
	const { default: Materias } = await import('./calificaciones/Materias.jsx');
	await pintar(<Materias semestre={{ id: 3, nombre: 'S' }} materias={[]} grupos={[]} onCambio={() => {}} dirtyRef={{ current: false }} />);
	const textarea = container.querySelector('textarea');
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(textarea, 'Física');
		textarea.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await click(boton('Agregar'));
	expect(notify).toHaveBeenCalledTimes(1);
	expect(notify.mock.calls[0][0]).not.toMatch(/Se agregaron 0/);
	expect(notify.mock.calls[0][0]).toMatch(/ya existía/);
});

it('"Marcar como actual" con éxito quita el error que había quedado visible', async () => {
	const { default: Semestres } = await import('./calificaciones/Semestres.jsx');
	const semestre = { id: 2, nombre: 'Semestre 2026-A', fecha_inicio: '2026-02-01', fecha_fin: '2026-07-31', estado: 'terminado',
		periodos: [{ id: 11, numero: 1, nombre: 'Parcial 1', abierto: 0 }] };
	await pintar(<Semestres semestres={[semestre]} onSemestres={() => {}} />);
	await click(container.querySelector('[role="switch"]'));
	expect(container.textContent).toContain('El periodo no existe');
	await click(boton('Marcar como actual'));
	expect(container.textContent).not.toContain('El periodo no existe');
});

it('si el servidor creó unas y otras ya existían, dice cuáles ya existían', async () => {
	const { createMaterias } = await import('../api/endpoints.js');
	createMaterias.mockResolvedValueOnce({ creadas: [{ id: 2, nombre: 'Química', creada: true }], existentes: [{ id: 1, nombre: 'Física', creada: false }] });
	const { default: Materias } = await import('./calificaciones/Materias.jsx');
	await pintar(<Materias semestre={{ id: 3, nombre: 'S' }} materias={[]} grupos={[]} onCambio={() => {}} dirtyRef={{ current: false }} />);
	const textarea = container.querySelector('textarea');
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(textarea, 'Química\nfisica');
		textarea.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await click(boton('Agregar'));
	expect(notify.mock.calls[0][0]).toBe('Materia "Química" agregada. Ya existía: Física.');
});
