import { useEffect } from 'react';
import { escuelaActual, nombreCorto, useEscuela } from './escuela.js';

// Pestaña: "Alumnos · <nombre corto de la escuela>". El nombre sale de la BD (Datos de la escuela).
export const tituloPestana = (seccion, escuela = escuelaActual()) => (seccion ? `${seccion} · ${nombreCorto(escuela)}` : nombreCorto(escuela));

export const useTituloPestana = seccion => {
	const escuela = useEscuela();
	useEffect(() => { document.title = tituloPestana(seccion, escuela); }, [seccion, escuela]);
};
