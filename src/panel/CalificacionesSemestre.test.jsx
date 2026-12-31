import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Asistente "Nuevo semestre", pegar varias materias y filtros de la boleta (portal y panel).
vi.mock('../api/endpoints.js', () => ({
	createSemestre: vi.fn(async datos => ({ id: 9, ...datos, estado: datos.actual ? 'actual' : 'proximo', periodos: [] })),
	createMaterias: vi.fn(async nombres => ({ creadas: nombres.map((nombre, i) => ({ id: 20 + i, nombre, creada: true })), existentes: [] })),
	deleteMateria: vi.fn(), guardarAsignaciones: vi.fn(), updateMateria: vi.fn(),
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
	vi.clearAllMocks();
});

const pintar = async elemento => { await act(async () => { root.render(elemento); }); };
const click = async el => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const boton = texto => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === texto || b.textContent.includes(texto));
const escribir = async (el, value) => {
	const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
	await act(async () => {
		Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
		el.dispatchEvent(new Event('input', { bubbles: true }));
	});
};

describe('Nuevo semestre', () => {
	const semestres = [{ id: 3, nombre: 'Ago 2026 – Ene 2027', fecha_inicio: '2026-08-01', fecha_fin: '2027-01-31', estado: 'actual', periodos: [] }];
	const materias = [{ id: 1, nombre: 'Química', activo: 1, grupos: [{ id: 7 }, { id: 8 }] }, { id: 2, nombre: 'Vieja', activo: 0, grupos: [{ id: 7 }] }];

	it('sugiere el semestre siguiente, copia las materias del actual por defecto y lo marca como actual', async () => {
		const { createSemestre } = await import('../api/endpoints.js');
		const { default: NuevoSemestre } = await import('./calificaciones/NuevoSemestre.jsx');
		const onCreado = vi.fn();
		await pintar(<NuevoSemestre semestres={semestres} origen={semestres[0]} materiasOrigen={materias} onCreado={onCreado} onCancelar={() => {}} />);
		expect(container.querySelector('input').value).toBe('Feb – Jul 2027');
		await click(boton('Siguiente'));
		expect(container.textContent).toContain('Copiar las materias de Ago 2026 – Ene 2027');
		expect(container.textContent).toContain('1 materia con su asignación a grupos (2 en total)');
		await click(boton('Siguiente'));
		expect(container.textContent).toContain('Ago 2026 – Ene 2027 pasará a Terminado');
		await click(boton('Crear semestre'));
		expect(createSemestre).toHaveBeenCalledWith({ nombre: 'Feb – Jul 2027', fecha_inicio: '2027-02-01', fecha_fin: '2027-07-31', copiar_de: 3, actual: true });
		expect(onCreado).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }), { copiado: true });
	});

	it('no avanza con la fecha de fin antes del inicio', async () => {
		const { default: NuevoSemestre } = await import('./calificaciones/NuevoSemestre.jsx');
		await pintar(<NuevoSemestre semestres={semestres} origen={semestres[0]} materiasOrigen={materias} onCreado={() => {}} onCancelar={() => {}} />);
		await escribir(container.querySelectorAll('input[type=date]')[1], '2027-01-01');
		await click(boton('Siguiente'));
		expect(container.textContent).toContain('La fecha de fin debe ser posterior a la de inicio.');
		expect(container.textContent).not.toContain('¿Con qué materias empieza?');
	});
});

describe('Materias: pegar varias', () => {
	it('vista previa y solo manda las nuevas', async () => {
		const { createMaterias } = await import('../api/endpoints.js');
		const { default: Materias } = await import('./calificaciones/Materias.jsx');
		const onCambio = vi.fn();
		await pintar(<Materias semestre={{ id: 3, nombre: 'S' }} materias={[]} grupos={[]} onCambio={onCambio} dirtyRef={{ current: false }} />);
		expect(container.textContent).toContain('Primero agrega materias');
		await escribir(container.querySelector('textarea'), 'Física\n\nfísica\nInglés');
		expect([...container.querySelectorAll('.lote__fila')].map(f => f.dataset.estado)).toEqual(['nueva', 'vacia', 'repetida', 'nueva']);
		await click(boton('Agregar 2 materias'));
		expect(createMaterias).toHaveBeenCalledWith(['Física', 'Inglés']);
		expect(onCambio).toHaveBeenCalled();
	});
});

describe('Materias: asignación por grupo (revisión 2026-12-30)', () => {
	const semestre = { id: 3, nombre: 'S' };
	const grupos = [{ id: 7, nombre: '1°A', activo: 1 }, { id: 8, nombre: '1°B', activo: 1 }];
	const casilla = etiqueta => container.querySelector(`input[aria-label="${etiqueta}"]`);

	it('al recargar las materias (p. ej. agregar una), lo marcado sin guardar no se pierde', async () => {
		const { default: Materias } = await import('./calificaciones/Materias.jsx');
		const quimica = { id: 1, nombre: 'Química', activo: 1, grupos: [{ id: 7 }], usos: [] };
		await pintar(<Materias semestre={semestre} materias={[quimica]} grupos={grupos} onCambio={() => {}} dirtyRef={{ current: false }} />);
		await click(casilla('Química en 1°B'));
		expect(casilla('Química en 1°B').checked).toBe(true);
		await pintar(<Materias semestre={semestre} materias={[quimica, { id: 2, nombre: 'Física', activo: 1, grupos: [], usos: [] }]} grupos={grupos}
			onCambio={() => {}} dirtyRef={{ current: false }} />);
		expect(casilla('Química en 1°B').checked).toBe(true);
	});

	it('después de guardar, el botón vuelve a "Guardar asignación" aunque no cambie el número de grupos', async () => {
		const { guardarAsignaciones } = await import('../api/endpoints.js');
		guardarAsignaciones.mockResolvedValue({ asignaciones: 1 });
		const { default: Materias } = await import('./calificaciones/Materias.jsx');
		const props = { semestre, grupos, onCambio: () => {}, dirtyRef: { current: false } };
		await pintar(<Materias {...props} materias={[{ id: 1, nombre: 'Química', activo: 1, grupos: [{ id: 7 }], usos: [] }]} />);
		await click(casilla('Química en 1°A'));
		await click(casilla('Química en 1°B'));
		await click(boton('Guardar asignación'));
		await pintar(<Materias {...props} materias={[{ id: 1, nombre: 'Química', activo: 1, grupos: [{ id: 8 }], usos: [] }]} />);
		expect(container.textContent).not.toContain('Guardando…');
		expect(casilla('Química en 1°B').checked).toBe(true);
		expect(casilla('Química en 1°A').checked).toBe(false);
	});
});

describe('BoletaMaterias (portal y panel)', () => {
	const data = {
		semestre: { id: 3, nombre: 'Ago 2026 – Ene 2027' },
		parciales: [{ numero: 1, nombre: 'Parcial 1', cerrado: true }, { numero: 2, nombre: 'Parcial 2', cerrado: true }, { numero: 3, nombre: 'Parcial 3', cerrado: false }],
		materias: [
			{ id: 1, nombre: 'Historia', parciales: [7, 8, 8.9], suma: 23.9, estado: 'Reprobada' },
			{ id: 2, nombre: 'Matemáticas', parciales: [9, 9, null], suma: 18, estado: 'Pendiente' },
		],
		resumen: { promedio: 8.3, aprobadas: 0, reprobadas: 1, pendientes: 1 },
	};

	it('filtra por estado y el alumno ve "En captura" en el parcial abierto', async () => {
		const { default: BoletaMaterias } = await import('../components/BoletaMaterias.jsx');
		await pintar(<BoletaMaterias data={data} />);
		const nombres = () => [...container.querySelectorAll('.materia__nombre')].map(n => n.textContent);
		expect(nombres()).toEqual(['Historia', 'Matemáticas']);
		await click(boton('Reprobadas'));
		expect(nombres()).toEqual(['Historia']);
		await click(boton('Aprobadas'));
		expect(container.textContent).toContain('Ninguna materia coincide con el filtro.');
		await click(boton('Todas'));
		expect(container.querySelector('.chip-nota--captura').textContent).toContain('En captura');
	});

	it('la directora ve lo capturado en el parcial abierto, marcado como abierto', async () => {
		const { default: BoletaMaterias } = await import('../components/BoletaMaterias.jsx');
		await pintar(<BoletaMaterias data={data} conAbiertos />);
		const abierto = container.querySelector('.chip-nota--captura');
		expect(abierto.textContent).toBe('P3 abierto8.9');
	});

	it('con 7 materias o más aparece la búsqueda y filtra sin acentos (2026-12-30)', async () => {
		const { default: BoletaMaterias } = await import('../components/BoletaMaterias.jsx');
		const muchas = ['Matemáticas I', 'Química I', 'Inglés I', 'Ética', 'Historia', 'Física', 'Biología']
			.map((nombre, i) => ({ id: i + 1, nombre, parciales: [8, 8, 8], suma: 24, estado: 'Aprobada' }));
		await pintar(<BoletaMaterias data={{ ...data, materias: muchas }} />);
		const buscar = container.querySelector('input[type=search]');
		expect(buscar).not.toBe(null);
		await escribir(buscar, 'quimica');
		expect([...container.querySelectorAll('.materia__nombre')].map(n => n.textContent)).toEqual(['Química I']);
	});
});
