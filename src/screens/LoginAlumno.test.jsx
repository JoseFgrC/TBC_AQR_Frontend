import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Login con "Alumno / Personal": formularios separados; el del alumno pide número y contraseña.
vi.mock('../api/endpoints.js', () => ({ login: vi.fn(), loginAlumno: vi.fn() }));
vi.mock('../lib/feedback.js', () => ({ unlockAudio: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let api;
let Login;
let client;
let container;
let root;
let entro;

const escribir = async (input, value) => {
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
};
const tab = nombre => [...container.querySelectorAll('[role=tab]')].find(t => t.textContent === nombre);

beforeEach(async () => {
	localStorage.clear();
	api = await import('../api/endpoints.js');
	client = await import('../api/client.js');
	({ default: Login } = await import('./Login.jsx'));
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
	entro = vi.fn();
	await act(async () => { root.render(<Login onLoggedIn={entro} />); });
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
	vi.clearAllMocks();
	client.session.clear();
});

it('sin preferencia abre "Personal" (como antes) y "Alumno" cambia al formulario del alumno', async () => {
	expect(tab('Personal').getAttribute('aria-selected')).toBe('true');
	expect(container.querySelector('input[type=email]')).toBeTruthy();
	await act(async () => { tab('Alumno').click(); });
	expect(container.querySelector('input[type=email]')).toBeNull();
	expect(container.textContent).toContain('Número de alumno');
	expect(container.querySelector('a[href="#/activar"]').textContent).toBe('Activar mi cuenta');
	expect(container.textContent).toContain('Pídele a la dirección un código nuevo');
	expect(localStorage.getItem('aqr.login.modo')).toBe('alumno');
});

it('el número solo acepta dígitos; al entrar guarda la sesión como alumno', async () => {
	api.loginAlumno.mockResolvedValue({ accessToken: 'tok', alumno: { nombre: 'Ana', numero: '123456', grupo: '1°' } });
	await act(async () => { tab('Alumno').click(); });
	const numero = container.querySelector('input[inputmode=numeric]');
	await escribir(numero, '12a34 56');
	expect(numero.value).toBe('123456');
	await escribir(container.querySelector('input[type=password]'), 'mi perro come tacos');
	await act(async () => { container.querySelector('form').requestSubmit(); });
	expect(api.loginAlumno).toHaveBeenCalledWith('123456', 'mi perro come tacos');
	expect(client.session.user).toMatchObject({ tipo: 'alumno', numero: '123456' });
	expect(entro).toHaveBeenCalled();
});

it('número incompleto: no llama a la API y dice cómo corregirlo', async () => {
	await act(async () => { tab('Alumno').click(); });
	await escribir(container.querySelector('input[inputmode=numeric]'), '123');
	await act(async () => { container.querySelector('form').requestSubmit(); });
	expect(api.loginAlumno).not.toHaveBeenCalled();
	expect(container.textContent).toContain('6 dígitos');
});
