import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Salida anticipada: el escáner pregunta antes de registrarla y solo la manda con confirmar_salida.
vi.mock('../api/endpoints.js', () => ({ escanear: vi.fn(), escanearConfirmando: vi.fn(), getHorarioDia: vi.fn(), guardarDiaEspecial: vi.fn() }));
vi.mock('../components/Viewfinder.jsx', () => ({ default: ({ onScan }) => <button type="button" onClick={() => onScan('A1.7.abc.firma')}>Leer QR</button> }));
vi.mock('../lib/feedback.js', () => ({ noticeFeedback: vi.fn(), successFeedback: vi.fn(), unlockAudio: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let api;
let Scanner;
let container;
let root;

const pregunta = () => Object.assign(new Error('¿Registrar SALIDA anticipada de Ana López?'), {
	kind: 'http', status: 409,
	data: { confirmar_salida: true, alumno: { id: 7, nombre: 'Ana López', grado: '1°' }, entrada: '13:00', hora_salida: '18:00', token_confirmacion: 'A1.7.conf.firma' },
});
const registro = { alumno: { id: 7, nombre: 'Ana López', grado: '1°', foto_url: null }, asistencia: { id: 1, tipo: 'salida', estado: 'anticipada', hora_programada: '18:00', fecha_hora: '2026-12-22 16:00:00', tutores_por_avisar: 1 } };
const boton = texto => [...document.querySelectorAll('button')].find(b => b.textContent.includes(texto));

beforeEach(async () => {
	api = await import('../api/endpoints.js');
	({ default: Scanner } = await import('./Scanner.jsx'));
	api.getHorarioDia.mockResolvedValue({ fecha: '2026-12-22', hay_clases: true, hora_entrada: '13:00', hora_salida: '18:00' });
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
	await act(async () => { root.render(<Scanner onLogout={() => {}} onPerfil={() => {}} />); });
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
	vi.clearAllMocks();
});

it('pregunta "¿Registrar SALIDA anticipada…?" y con "Registrar salida" manda el QR de confirmación', async () => {
	api.escanear.mockRejectedValue(pregunta());
	api.escanearConfirmando.mockResolvedValue(registro);
	await act(async () => { boton('Leer QR').click(); });
	expect(container.textContent).toContain('¿Registrar SALIDA anticipada de Ana López?');
	expect(container.textContent).toContain('Su salida es a las 18:00.');
	expect(document.activeElement.textContent).toBe('Cancelar');
	await act(async () => { boton('Registrar salida').click(); });
	expect(api.escanearConfirmando).toHaveBeenCalledWith('A1.7.conf.firma');
	expect(container.textContent).toContain('Salió antes de su horario');
});

it('con "Cancelar" no se registra nada', async () => {
	api.escanear.mockRejectedValue(pregunta());
	await act(async () => { boton('Leer QR').click(); });
	await act(async () => { boton('Cancelar').click(); });
	expect(api.escanearConfirmando).not.toHaveBeenCalled();
	expect(container.textContent).not.toContain('¿Registrar SALIDA');
});

it('el personal de entrada tiene el botón "Perfil"', () => {
	expect(boton('Perfil')).toBeTruthy();
});
