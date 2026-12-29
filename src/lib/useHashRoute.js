import { useEffect, useState } from 'react';

// Un solo listener para toda la app: así una página con cambios sin guardar puede frenar cualquier
// salida (enlaces, menú y el "atrás" del celular) antes de que se desmonte.
// Cada entrada del historial lleva su posición (idx) para saber si un cambio fue "atrás" o "adelante"
// y deshacerlo sin dejar entradas repetidas.
let current = location.hash;
let index = history.state?.idx ?? 0;
let leaveGuard = null;
const listeners = new Set();
const marcar = () => history.replaceState({ ...history.state, idx: index }, '');
marcar();

window.addEventListener('hashchange', () => {
	const target = location.hash;
	if (target === current) return;
	const idx = history.state?.idx;
	// El guardia devuelve true si frena la salida (y él decide si después navega a target).
	if (leaveGuard?.(target)) {
		// Se deshace: "atrás" con forward(); una entrada nueva (enlace) o "adelante" con back().
		if (idx !== undefined && idx <= index) history.forward();
		else history.back();
		return;
	}
	current = target;
	index = idx ?? index + 1;
	marcar();
	for (const listener of listeners) listener(target);
});

export const setLeaveGuard = guard => { leaveGuard = guard; };

export const useHash = () => {
	const [hash, setHash] = useState(current);
	useEffect(() => {
		listeners.add(setHash);
		setHash(current);
		return () => listeners.delete(setHash);
	}, []);
	return hash;
};

// Cada cambio crea una entrada en el historial (el "atrás" del celular regresa a la anterior).
export const navigate = hash => {
	const target = hash.startsWith('#') ? hash : `#${hash}`;
	if (location.hash !== target) location.hash = target;
};

// Al cerrar sesión: limpia el hash sin dejar una entrada que regrese al panel.
export const clearHash = () => {
	current = '';
	if (location.hash) history.replaceState({ idx: index }, '', location.pathname + location.search);
};
