import { useEffect, useState } from 'react';
import { isoDate } from './format.js';

// Fecha de hoy (YYYY-MM-DD) que cambia sola a medianoche o al volver a la pestaña, para que un
// panel abierto de un día para otro no siga en "ayer".
export const useHoy = () => {
	const [hoy, setHoy] = useState(isoDate);
	useEffect(() => {
		const revisar = () => setHoy(isoDate());
		const reloj = setInterval(revisar, 60_000);
		document.addEventListener('visibilitychange', revisar);
		return () => {
			clearInterval(reloj);
			document.removeEventListener('visibilitychange', revisar);
		};
	}, []);
	return hoy;
};
