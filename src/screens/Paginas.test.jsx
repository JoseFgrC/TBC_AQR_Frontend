import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rutaEspecial, AVISO_PRIVACIDAD_URL } from '../lib/entry.js';

// Aviso de privacidad (/privacidad, sin sesión) y página 404 propia para rutas que no son de la app.
vi.mock('../api/endpoints.js', () => ({ login: vi.fn(), loginAlumno: vi.fn() }));
vi.mock('../lib/feedback.js', () => ({ unlockAudio: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
beforeEach(() => {
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
});
afterEach(async () => {
	act(() => root.unmount());
	container.remove();
	(await import('../lib/escuela.js')).fijarEscuela({ nombre: '', nombre_corto: '' });
});
const pintar = async elemento => { await act(async () => { root.render(elemento); }); };

describe('rutaEspecial', () => {
	it('la raíz y /index.html son la app; /privacidad el aviso; lo demás, 404', () => {
		expect(rutaEspecial('/')).toBe(null);
		expect(rutaEspecial('/index.html')).toBe(null);
		expect(AVISO_PRIVACIDAD_URL).toBe('/privacidad');
		expect(rutaEspecial('/privacidad')).toBe('privacidad');
		expect(rutaEspecial('/privacidad/')).toBe('privacidad');
		expect(rutaEspecial('/admin')).toBe('no-encontrada');
		expect(rutaEspecial('/alumnos/12')).toBe('no-encontrada');
	});
});

describe('Aviso de privacidad', () => {
	it('tiene las secciones del aviso integral, el nombre de la escuela y los datos pendientes marcados', async () => {
		const { fijarEscuela } = await import('../lib/escuela.js');
		fijarEscuela({ nombre: 'Telebachillerato de Prueba', nombre_corto: 'TBC Prueba' });
		const { default: AvisoPrivacidad } = await import('./AvisoPrivacidad.jsx');
		await pintar(<AvisoPrivacidad />);
		const texto = container.textContent;
		expect(container.querySelector('h1').textContent).toBe('Aviso de privacidad');
		const titulos = [...container.querySelectorAll('h2')].map(h => h.textContent);
		for (const titulo of ['Responsable', 'Datos que recabamos', 'Para qué los usamos', 'Con quién se comparten', 'Dónde se guardan',
			'Cuánto tiempo los conservamos', 'Derechos ARCO', 'Leyes que aplican', 'Cookies y almacenamiento', 'Cambios al aviso', 'Contacto']) {
			expect(titulos, titulo).toContain(titulo);
		}
		expect(texto).toContain('Telebachillerato de Prueba');
		expect(texto).toMatch(/menores de edad/);
		expect(texto).toMatch(/fotograf/i);
		expect(texto).toMatch(/Telegram/);
		expect(texto).toMatch(/Gmail/);
		expect(texto).toMatch(/no usa cookies/);
		// 2026-12-30: datos que dio Jose; solo queda pendiente la calle, el municipio y el código postal.
		expect(texto).toContain('Lilia Carolina Lleneras Moctezuma');
		expect(texto).toContain('tbc01@secolima.gob.mx');
		expect(texto).toContain('México Central (Querétaro)');
		expect(texto).toContain('incluidas las fotos de los alumnos, se guardan en México');
		expect(texto).toContain('las 30 copias más recientes');
		expect(texto).toContain('hasta 1 año después');
		expect(texto).toContain('a más tardar 30 días después');
		expect(texto).toContain('14 días en el servidor y las 30 copias más recientes');
		expect(texto).toContain('Sujetos Obligados');
		expect(texto).not.toContain('Particulares');
		expect(texto.match(/\[PENDIENTE: [^\]]+\]/g)).toEqual(['[PENDIENTE: calle, municipio y código postal]']);
		expect(document.title).toMatch(/^Aviso de privacidad/);
		expect(container.querySelector('a[href="/"]')).not.toBe(null);
	});
});

describe('Página no encontrada', () => {
	it('dice que la página no existe y lleva al inicio', async () => {
		const { default: NoEncontrada } = await import('./NoEncontrada.jsx');
		await pintar(<NoEncontrada />);
		expect(container.querySelector('h1').textContent).toBe('Página no encontrada');
		expect(container.querySelector('a[href="/"]').textContent).toMatch(/inicio/i);
		expect(document.title).toMatch(/^Página no encontrada/);
	});
});

describe('enlaces al aviso', () => {
	it('el login enlaza al aviso de privacidad', async () => {
		const { default: Login } = await import('./Login.jsx');
		await pintar(<Login onLoggedIn={() => {}} />);
		expect(container.querySelector('a[href="/privacidad"]').textContent).toBe('Aviso de privacidad');
	});
});
