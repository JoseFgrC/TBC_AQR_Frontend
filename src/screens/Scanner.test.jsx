import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Día sin clases en el escáner de la directora: "Habilitar" guarda el día especial y abre la cámara.
vi.mock('../api/endpoints.js', () => ({ escanear: vi.fn(), getHorarioDia: vi.fn(), guardarDiaEspecial: vi.fn() }));
vi.mock('../components/Viewfinder.jsx', () => ({ default: () => <p>Cámara abierta</p> }));
vi.mock('../lib/feedback.js', () => ({ noticeFeedback: vi.fn(), successFeedback: vi.fn(), unlockAudio: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let api;
let Scanner;
let container;
let root;

beforeEach(async () => {
	api = await import('../api/endpoints.js');
	({ default: Scanner } = await import('./Scanner.jsx'));
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
	vi.clearAllMocks();
});

it('si el día se guardó pero volver a pedir el horario falla, abre la cámara (no se queda en "Habilitando…")', async () => {
	api.getHorarioDia
		.mockResolvedValueOnce({ fecha: '2026-12-19', hay_clases: false, motivo: 'Sábado' })
		.mockRejectedValue(new TypeError('Failed to fetch'));
	api.guardarDiaEspecial.mockResolvedValue({});
	await act(async () => { root.render(<Scanner rol="directora" onBack={() => {}} />); });

	const habilitar = [...container.querySelectorAll('button')].find(b => b.textContent.includes('Habilitar'));
	await act(async () => { habilitar.click(); });
	const form = container.querySelector('form');
	await act(async () => { form.requestSubmit(); });

	expect(api.guardarDiaEspecial).toHaveBeenCalledOnce();
	expect(container.textContent).toContain('Cámara abierta');
	expect(container.textContent).not.toContain('Habilitando');
});
