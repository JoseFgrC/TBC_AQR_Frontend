import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// "Entrar" está deshabilitado mientras falte el correo o la contraseña, y dice qué falta.
vi.mock('../api/endpoints.js', () => ({ login: vi.fn() }));
vi.mock('../lib/feedback.js', () => ({ unlockAudio: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let Login;
let container;
let root;

beforeEach(async () => {
	({ default: Login } = await import('./Login.jsx'));
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
	await act(async () => { root.render(<Login onLoggedIn={() => {}} />); });
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
});

const escribir = async (input, value) => {
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
};
const boton = () => container.querySelector('button[type=submit]');
const motivo = () => document.getElementById(boton().getAttribute('aria-describedby'))?.textContent;

it('dice qué falta mientras "Entrar" está deshabilitado', async () => {
	expect(boton().disabled).toBe(true);
	expect(motivo()).toBe('Escribe tu correo y tu contraseña para entrar.');
	await escribir(container.querySelector('input[type=email]'), 'dir@escuela.com');
	expect(motivo()).toBe('Escribe tu contraseña para entrar.');
	await escribir(container.querySelector('input[type=email]'), '   ');
	await escribir(container.querySelector('input[type=password]'), 'secreta');
	expect(motivo()).toBe('Escribe tu correo para entrar.');
	await escribir(container.querySelector('input[type=email]'), 'dir@escuela.com');
	expect(boton().disabled).toBe(false);
	expect(boton().hasAttribute('aria-describedby')).toBe(false);
});
