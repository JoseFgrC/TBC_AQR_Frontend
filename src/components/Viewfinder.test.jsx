import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Hallazgo de la prueba E2E (2026-12-21): en desarrollo (<StrictMode>, como en main.jsx) el efecto
// se monta, se limpia y se vuelve a montar. Arrancaban dos escáneres sobre el mismo <video> y el
// destroy() del primero dejaba la cámara en negro. Debe arrancar uno solo y no destruirlo.
const instancias = [];
vi.mock('qr-scanner', () => ({
	default: class {
		constructor() { this.destroyed = false; this.started = false; instancias.push(this); }
		start() { this.started = true; return Promise.resolve(); }
		destroy() { this.destroyed = true; }
		hasFlash() { return Promise.resolve(false); }
	},
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: Viewfinder } = await import('./Viewfinder.jsx');

let root;
let container;
afterEach(() => {
	act(() => root.unmount());
	container.remove();
	instancias.length = 0;
	vi.useRealTimers();
});

describe('Viewfinder', () => {
	it('en StrictMode arranca un solo escáner y queda vivo', async () => {
		vi.useFakeTimers();
		container = document.createElement('div');
		document.body.append(container);
		root = createRoot(container);
		await act(async () => { root.render(<StrictMode><Viewfinder onScan={() => {}} hint="x" /></StrictMode>); });
		await act(async () => { await vi.runAllTimersAsync(); });
		const iniciados = instancias.filter(s => s.started);
		expect(iniciados).toHaveLength(1);
		expect(iniciados[0].destroyed).toBe(false);
	});

	it('al desmontar destruye el escáner', async () => {
		vi.useFakeTimers();
		container = document.createElement('div');
		document.body.append(container);
		root = createRoot(container);
		await act(async () => { root.render(<Viewfinder onScan={() => {}} hint="x" />); });
		await act(async () => { await vi.runAllTimersAsync(); });
		act(() => root.unmount());
		root = createRoot(container);
		expect(instancias.every(s => s.destroyed)).toBe(true);
	});
});
