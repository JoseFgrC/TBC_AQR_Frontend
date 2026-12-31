import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Página de Calificaciones completa (2026-12-30): antes se montaba Captura con la lista de materias de "sin
// semestre" y se quedaba sin grupo, y con los datos aún sin llegar la página se caía.
const SEMESTRE = { id: 3, nombre: 'Ago 2026 – Ene 2027', fecha_inicio: '2026-08-01', fecha_fin: '2027-01-31', estado: 'actual',
	periodos: [{ id: 7, numero: 1, nombre: 'Parcial 1', abierto: 1 }, { id: 8, numero: 2, nombre: 'Parcial 2', abierto: 1 }, { id: 9, numero: 3, nombre: 'Parcial 3', abierto: 0 }] };
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));
let semestres = [SEMESTRE];
vi.mock('../api/endpoints.js', () => ({
	listSemestres: vi.fn(async () => { await esperar(20); return semestres; }),
	listGrupos: vi.fn(async () => [{ id: 1, grado: 1, nombre: '1°', activo: 1 }, { id: 2, grado: 2, nombre: '2°', activo: 1 }]),
	listMaterias: vi.fn(async () => { await esperar(20); return [{ id: 5, nombre: 'Química', activo: 1, con_calificaciones: false, grupos: [{ id: 2, nombre: '2°' }], usos: [] }]; }),
	getCaptura: vi.fn(async () => ({ id_grupo: 2, grado: '2°', periodo: SEMESTRE.periodos[0], alumnos: [{ id: 1, nombre: 'Ana' }], materias: [{ id: 5, nombre: 'Química' }], calificaciones: [] })),
	getReporteCalificaciones: vi.fn(async () => ({ alumnos: [], resumen: {} })),
	guardarCalificaciones: vi.fn(), descargarCalificacionesCsv: vi.fn(), descargarCalificacionesPdf: vi.fn(),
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
	semestres = [SEMESTRE];
});

const pintar = async elemento => {
	await act(async () => { root.render(elemento); });
	// Varios pasos: dentro de un solo act React aplaza los efectos (la carga de materias empieza al llegar el semestre).
	for (let i = 0; i < 6; i++) await act(async () => { await esperar(30); });
};

it('abre el semestre actual y Captura con el único grupo que tiene materias (2°)', async () => {
	const { getCaptura } = await import('../api/endpoints.js');
	const { default: Calificaciones } = await import('./Calificaciones.jsx');
	await pintar(<Calificaciones params={[]} />);
	expect(container.querySelector('.semestre-bar').textContent).toContain('Ago 2026 – Ene 2027');
	expect(container.querySelector('.semestre-bar').textContent).toContain('Actual');
	expect(getCaptura).toHaveBeenCalledWith({ idGrupo: '2', idPeriodo: '7' });
	expect(container.textContent).toContain('Reporte de 2° en Ago 2026 – Ene 2027');
	expect(container.querySelectorAll('.grade-cell').length).toBe(1);
});

it('sin semestres invita a crear el primero', async () => {
	semestres = [];
	const { default: Calificaciones } = await import('./Calificaciones.jsx');
	await pintar(<Calificaciones params={[]} />);
	expect(container.textContent).toContain('Empieza creando el semestre');
	expect(container.querySelector('a[href="#/calificaciones/nuevo-semestre"]')).not.toBe(null);
});

// Revisión 2026-12-30: con un error de carga no debe quedar a la vista (ni editable) la tabla de la selección anterior,
// ni promedios en "—" sin decir por qué.
const cambiarSelect = async (select, value) => {
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, value);
		select.dispatchEvent(new Event('change', { bubbles: true }));
	});
	for (let i = 0; i < 4; i++) await act(async () => { await esperar(30); });
};

it('si falla la captura del parcial nuevo, no queda la tabla del parcial anterior', async () => {
	const { getCaptura } = await import('../api/endpoints.js');
	const { default: Calificaciones } = await import('./Calificaciones.jsx');
	await pintar(<Calificaciones params={[]} />);
	expect(container.querySelectorAll('.grade-cell').length).toBe(1);
	getCaptura.mockRejectedValueOnce(Object.assign(new Error('Sin conexión'), { status: 0 }));
	await cambiarSelect(container.querySelector('select'), '8');
	expect(container.querySelectorAll('.grade-cell').length).toBe(0);
	expect(container.textContent).toContain('Reintentar');
});

it('si falla el reporte, avisa que no se pudo calcular el promedio y el estado', async () => {
	const { getReporteCalificaciones } = await import('../api/endpoints.js');
	getReporteCalificaciones.mockRejectedValueOnce(Object.assign(new Error('Sin conexión'), { status: 0 }));
	const { default: Calificaciones } = await import('./Calificaciones.jsx');
	await pintar(<Calificaciones params={[]} />);
	expect(container.textContent).toContain('No se pudo calcular el promedio');
});
