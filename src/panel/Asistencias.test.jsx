import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Botones "Descargar PDF" / "Descargar Excel" de la pantalla de Asistencias (reporte), con la API
// y el guardado del archivo simulados. Sin librerías extra: react-dom + jsdom.
vi.mock('../api/endpoints.js', () => ({
	getReporte: vi.fn(),
	getHistorial: vi.fn(),
	getResumenDia: vi.fn(),
	listAllAlumnos: vi.fn(),
	listGrupos: vi.fn(),
	descargarReportePdf: vi.fn(),
	descargarReporteCsv: vi.fn(),
}));
vi.mock('../lib/download.js', () => ({ saveBlob: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let api;
let saveBlob;
let ApiError;
let Asistencias;
let container;
let root;

const REPORTE = { desde: '2026-11-01', hasta: '2026-11-14', alumnos: [{ id: 1, nombre: 'Ana', grado: '1°A', dias_clase: 10, asistencias: 9, faltas: 1, retardos: 0, salidas_anticipadas: 0 }] };
// Desde 2026-12-22 el filtro usa el catálogo de grupos (id_grupo).
const ALUMNOS = [{ id: 1, nombre: 'Ana', id_grupo: 1, grado: '1°A' }, { id: 2, nombre: 'Beto', id_grupo: 2, grado: '2°B' }];
const GRUPOS = [{ id: 1, grado: 1, nombre: '1°A', activo: true }, { id: 2, grado: 2, nombre: '2°B', activo: true }];

beforeEach(async () => {
	// Los filtros guardados viven en el módulo: se recarga para que cada prueba empiece igual.
	vi.resetModules();
	api = await import('../api/endpoints.js');
	({ saveBlob } = await import('../lib/download.js'));
	({ ApiError } = await import('../api/client.js'));
	({ default: Asistencias } = await import('./Asistencias.jsx'));
	api.getReporte.mockResolvedValue(REPORTE);
	api.getHistorial.mockResolvedValue([]);
	api.getResumenDia.mockResolvedValue({ fecha: '2026-11-14', sin_clases: null, inscritos: 2, presentes: 1, retardos: 0, salidas: 0, anticipadas: 0, sin_entrada: 1 });
	api.listAllAlumnos.mockResolvedValue(ALUMNOS);
	api.listGrupos.mockResolvedValue(GRUPOS);
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
	vi.clearAllMocks();
});

const render = async (params = ['reporte']) => {
	await act(async () => { root.render(<Asistencias params={params} />); });
};
const button = text => [...container.querySelectorAll('button')].find(b => b.textContent.includes(text));
const click = async element => { await act(async () => { element.click(); }); };
const alert = () => container.querySelector('[role="alert"]');
const field = label => {
	const node = [...container.querySelectorAll('label')].find(l => l.textContent.trim().startsWith(label));
	return node.control ?? container.querySelector(`#${node.htmlFor}`);
};
// React escucha "input" en <input> y "change" en <select>; el valor se pone con el setter nativo.
const setValue = async (element, value) => {
	const proto = element.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
	Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value);
	await act(async () => {
		element.dispatchEvent(new Event('input', { bubbles: true }));
		element.dispatchEvent(new Event('change', { bubbles: true }));
	});
};
const deferred = () => {
	let resolve;
	let reject;
	const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
	return { promise, resolve, reject };
};
const archivo = (filename = null) => ({ blob: new Blob(['x']), filename });

describe('descargas del reporte', () => {
	it('muestra "Descargar PDF" y "Descargar Excel" en el reporte, no en el historial', async () => {
		await render();
		expect(button('Descargar PDF')).toBeTruthy();
		expect(button('Descargar Excel')).toBeTruthy();
		await render(['historial']);
		expect(button('Descargar PDF')).toBeFalsy();
	});

	it('PDF: usa los filtros que se ven y guarda con el nombre del servidor', async () => {
		api.descargarReportePdf.mockResolvedValue(archivo('reporte-asistencia-todos-2026-11-01-al-2026-11-14.pdf'));
		await render();
		await click(button('Descargar PDF'));
		const [filtros] = api.descargarReportePdf.mock.calls[0];
		expect(filtros).toEqual({ desde: expect.stringMatching(/^\d{4}-\d{2}-01$/), hasta: expect.any(String), alumnoId: '', idGrupo: '' });
		expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), 'reporte-asistencia-todos-2026-11-01-al-2026-11-14.pdf');
		expect(alert()).toBeNull();
	});

	it('Excel: manda los filtros aplicados con "Consultar" (grupo y fechas), no el borrador', async () => {
		api.descargarReporteCsv.mockResolvedValue(archivo(null));
		await render();
		await setValue(field('Desde'), '2026-10-01');
		await setValue(field('Hasta'), '2026-10-31');
		await setValue(field('Grupo'), '1');
		await click(button('Consultar'));
		// Cambio sin aplicar: no debe usarse.
		await setValue(field('Desde'), '2026-09-01');
		await click(button('Descargar Excel'));
		expect(api.descargarReporteCsv).toHaveBeenCalledWith({ desde: '2026-10-01', hasta: '2026-10-31', alumnoId: '', idGrupo: '1' });
		expect(api.descargarReportePdf).not.toHaveBeenCalled();
		// Sin Content-Disposition: nombre de respaldo con el mismo formato que el backend.
		expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), 'reporte-asistencia-1A-2026-10-01-al-2026-10-31.csv');
	});

	it('mientras se prepara: texto "Preparando…" y los dos botones deshabilitados', async () => {
		const pending = deferred();
		api.descargarReportePdf.mockReturnValue(pending.promise);
		await render();
		await click(button('Descargar PDF'));
		expect(button('Preparando PDF…').disabled).toBe(true);
		expect(button('Descargar Excel').disabled).toBe(true);
		await act(async () => { pending.resolve(archivo('r.pdf')); });
		expect(button('Descargar PDF').disabled).toBe(false);
		expect(button('Descargar Excel').disabled).toBe(false);
	});
});

describe('mensajes de error', () => {
	it('sin conexión', async () => {
		api.descargarReportePdf.mockRejectedValue(new ApiError('network', 'Sin conexión'));
		await render();
		await click(button('Descargar PDF'));
		expect(alert().textContent).toBe('No se pudo descargar el reporte. Sin conexión. Revisa el internet y vuelve a intentar.');
		expect(saveBlob).not.toHaveBeenCalled();
	});

	it('rango inválido del servidor: muestra su mensaje', async () => {
		api.descargarReporteCsv.mockRejectedValue(new ApiError('http', 'El rango máximo es de un ciclo escolar (366 días)', 400));
		await render();
		await click(button('Descargar Excel'));
		expect(alert().textContent).toContain('El rango máximo es de un ciclo escolar (366 días)');
	});

	it('sin permiso (403)', async () => {
		api.descargarReportePdf.mockRejectedValue(new ApiError('http', 'No tienes permisos para esta operación', 403));
		await render();
		await click(button('Descargar PDF'));
		expect(alert().textContent).toContain('Tu cuenta no tiene permiso para hacer esto.');
	});

	it('error del servidor (500): mensaje genérico, sin detalles técnicos', async () => {
		api.descargarReportePdf.mockRejectedValue(new ApiError('http', 'Error interno', 500));
		await render();
		await click(button('Descargar PDF'));
		expect(alert()).not.toBeNull();
		expect(alert().textContent).not.toContain('Error interno');
	});

	it('sesión vencida (401): no muestra error aquí (la app ya regresa al login)', async () => {
		api.descargarReportePdf.mockRejectedValue(new ApiError('http', 'Token inválido', 401));
		await render();
		await click(button('Descargar PDF'));
		expect(alert()).toBeNull();
	});

	it('el error se borra al reintentar con éxito, también con el otro formato', async () => {
		api.descargarReportePdf.mockRejectedValue(new ApiError('network', 'Sin conexión'));
		api.descargarReporteCsv.mockResolvedValue(archivo('r.csv'));
		await render();
		await click(button('Descargar PDF'));
		expect(alert()).not.toBeNull();
		await click(button('Descargar Excel'));
		expect(alert()).toBeNull();
		expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), 'r.csv');
	});
});

describe('lista de alumnos que no carga (prueba E2E con el backend apagado)', () => {
	it('el filtro "Alumno" no se queda en "Cargando…" y el error ofrece Reintentar', async () => {
		api.listAllAlumnos.mockRejectedValue(new ApiError('network', 'Sin conexión'));
		await render();
		const opcion = field('Alumno').options[0].textContent;
		expect(opcion).not.toMatch(/Cargando/);
		expect(opcion).toMatch(/No se pudo cargar/);
		expect(button('Reintentar')).toBeTruthy();
	});
});
