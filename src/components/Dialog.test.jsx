import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ConfirmProvider, useConfirm } from './Dialog.jsx';

// confirm({ opciones }) muestra opciones (radio) y devuelve { value } con la elegida (2026-12-30: motivo de baja).
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
HTMLDialogElement.prototype.showModal ??= function showModal() { this.open = true; };
HTMLDialogElement.prototype.close ??= function close() { this.open = false; };

let container;
let root;
let confirmar;
function Captura() { confirmar = useConfirm(); return null; }
beforeEach(async () => {
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
	await act(async () => { root.render(<ConfirmProvider><Captura /></ConfirmProvider>); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

it('opciones: la primera viene marcada y devuelve la elegida', async () => {
	let respuesta;
	await act(async () => { confirmar({ title: '¿Dar de baja?', confirmLabel: 'Dar de baja', opciones: { label: 'Motivo', items: [{ value: 'baja', label: 'Se dio de baja' }, { value: 'egreso', label: 'Egresó' }] } }).then(r => { respuesta = r; }); });
	const radios = [...document.querySelectorAll('input[type=radio]')];
	expect(radios.map(r => r.checked)).toEqual([true, false]);
	await act(async () => { radios[1].click(); });
	await act(async () => { [...document.querySelectorAll('button')].find(b => b.textContent === 'Dar de baja').click(); });
	expect(respuesta).toEqual({ value: 'egreso' });
});
