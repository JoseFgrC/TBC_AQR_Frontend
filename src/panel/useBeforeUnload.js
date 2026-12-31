import { useEffect } from 'react';

// Recargar o cerrar la pestaña con cambios sin guardar: el navegador pregunta.
export const useBeforeUnload = active => {
	useEffect(() => {
		if (!active) return undefined;
		const warn = event => { event.preventDefault(); event.returnValue = ''; };
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	}, [active]);
};
