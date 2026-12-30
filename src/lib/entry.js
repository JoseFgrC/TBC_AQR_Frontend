// Qué pantalla ve cada cuenta. Un rol desconocido (o una sesión vieja sin rol) va al escáner,
// que es lo que menos permisos necesita; el backend responde 403 a todo lo demás de todas formas.
// La sesión del portal del alumno se guarda con tipo 'alumno' (nunca tiene rol del personal).
export const homeScreen = ({ token, user }) => {
	if (!token) return 'login';
	if (user?.tipo === 'alumno') return 'portal';
	return user?.rol === 'directora' ? 'panel' : 'scanner';
};

// Dentro del escáner: la cámara, o la pantalla de "Hoy no hay clases".
// noClasses es el motivo (texto, puede ser '') o null si hay clases.
// La directora además puede volver al panel o habilitar clases ese día.
export const scannerScreen = ({ noClasses, rol }) => {
	if (noClasses === null || noClasses === undefined) return 'camera';
	return rol === 'directora' ? 'no-classes-directora' : 'no-classes';
};

// La app vive en "/" y navega por #hash. Rutas propias: el aviso de privacidad (se abre sin sesión, desde el
// login, el portal y el panel). Cualquier otra ruta (Nginx y el service worker responden index.html) es 404.
export const AVISO_PRIVACIDAD_URL = '/privacidad';
export const rutaEspecial = pathname => {
	const ruta = String(pathname || '/').replace(/\/+$/, '') || '/';
	if (ruta === '/' || ruta === '/index.html') return null;
	return ruta === AVISO_PRIVACIDAD_URL ? 'privacidad' : 'no-encontrada';
};
