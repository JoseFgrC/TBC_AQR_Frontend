import { useState } from 'react';
import { resolveAssetUrl } from '../api/client.js';
import { useEscuela } from '../lib/escuela.js';

// Logo de Datos de la escuela; sin logo (o si no carga), el emblema que trae la app.
export const LOGO_PREDETERMINADO = '/logo-telebachillerato.png';

export default function EscuelaLogo({ alt = '', className, size = 400 }) {
	const escuela = useEscuela();
	const [fallo, setFallo] = useState(null);
	const propio = resolveAssetUrl(escuela.logo_url);
	const src = propio && fallo !== propio ? propio : LOGO_PREDETERMINADO;
	return <img className={className} src={src} alt={alt} width={size} height={size} onError={() => setFallo(propio)} />;
}
