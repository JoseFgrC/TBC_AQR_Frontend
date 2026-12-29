import { useEffect, useState } from 'react';
import { getEscuelaPublica } from '../api/endpoints.js';

// Datos de la escuela para toda la app (pestaña, login, menú, credencial). Vienen de la BD
// (GET /api/escuela/publica); nunca están escritos en el código. Mientras cargan, textos neutros.
const SIN_DATOS = Object.freeze({ nombre: '', nombre_corto: '', turno: null, logo_url: null });
let actual = SIN_DATOS;
const listeners = new Set();

export const escuelaActual = () => actual;

export const fijarEscuela = datos => {
	actual = Object.freeze({ ...actual, ...datos });
	for (const listener of listeners) listener(actual);
};

// Sin red o sin backend: se queda con lo que tenía (la app funciona igual con textos neutros).
export const cargarEscuela = () => getEscuelaPublica().then(fijarEscuela).catch(() => {});

export const useEscuela = () => {
	const [escuela, setEscuela] = useState(actual);
	useEffect(() => {
		listeners.add(setEscuela);
		setEscuela(actual);
		return () => listeners.delete(setEscuela);
	}, []);
	return escuela;
};

// Nombre completo o, si aún no llega, uno genérico.
export const nombreEscuela = escuela => escuela?.nombre || 'Asistencia escolar';
export const nombreCorto = escuela => escuela?.nombre_corto || escuela?.nombre || 'Asistencia';
