import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// El login muestra el nombre de la escuela de la BD, y con contraseña temporal se pide una nueva.
vi.mock('../api/endpoints.js', () => ({ login: vi.fn(), loginAlumno: vi.fn(), cambiarPassword: vi.fn() }));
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
	vi.clearAllMocks();
	(await import('../lib/escuela.js')).fijarEscuela({ nombre: '', nombre_corto: '' });
});

const escribir = async (input, value) => {
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
};

it('el login muestra el nombre y la pestaña el nombre corto de Datos de la escuela', async () => {
	const { fijarEscuela } = await import('../lib/escuela.js');
	const { default: Login } = await import('./Login.jsx');
	await act(async () => { root.render(<Login onLoggedIn={() => {}} />); });
	await act(async () => { fijarEscuela({ nombre: 'Telebachillerato de Prueba Núm. 7', nombre_corto: 'TBC 7' }); });
	expect(container.textContent).toContain('Telebachillerato de Prueba Núm. 7');
	expect(document.title).toBe('Iniciar sesión · TBC 7');
});

it('con contraseña temporal: pide la temporal y una nueva; al guardar sigue', async () => {
	const api = await import('../api/endpoints.js');
	const { session } = await import('../api/client.js');
	api.cambiarPassword.mockResolvedValue({ accessToken: 'nuevo', user: { id: 2, nombre: 'Portero', rol: 'escaner', debe_cambiar_password: false } });
	const { default: CambiarTemporal } = await import('./CambiarTemporal.jsx');
	const listo = vi.fn();
	await act(async () => { root.render(<CambiarTemporal user={{ email: 'p@escuela.test' }} onDone={listo} onLogout={() => {}} />); });
	const campos = container.querySelectorAll('input[type=password]');
	await escribir(campos[0], 'K7PQ-M3XA-9RTW');
	await escribir(campos[1], 'mi frase nueva de entrada');
	await escribir(campos[2], 'mi frase nueva de entrada');
	await act(async () => { container.querySelector('form').requestSubmit(); });
	expect(api.cambiarPassword).toHaveBeenCalledWith('K7PQ-M3XA-9RTW', 'mi frase nueva de entrada');
	expect(session.user.debe_cambiar_password).toBe(false);
	expect(listo).toHaveBeenCalled();
	session.clear();
});
