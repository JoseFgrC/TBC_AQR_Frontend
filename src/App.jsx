import { useCallback, useEffect, useState } from 'react';
import { onUnauthorized, session } from './api/client.js';
import { logout as logoutApi, logoutAlumno } from './api/endpoints.js';
import { cargarEscuela } from './lib/escuela.js';
import { homeScreen, rutaEspecial } from './lib/entry.js';
import { ACTIVAR_HASH } from './lib/portal.js';
import { RECOVER_HASH } from './lib/recuperacion.js';
import { clearHash, useHash } from './lib/useHashRoute.js';
import Activar from './screens/Activar.jsx';
import AvisoPrivacidad from './screens/AvisoPrivacidad.jsx';
import CambiarTemporal from './screens/CambiarTemporal.jsx';
import Login, { modoGuardado } from './screens/Login.jsx';
import NoEncontrada from './screens/NoEncontrada.jsx';
import PerfilEscaner from './screens/PerfilEscaner.jsx';
import Recuperar from './screens/Recuperar.jsx';
import Scanner from './screens/Scanner.jsx';
import Panel from './panel/Panel.jsx';
import Portal from './portal/Portal.jsx';

const readSession = () => ({ token: session.token, user: session.user });
const PERFIL_HASH = '#/perfil';
// "#/alumno" abre el login en el formulario del alumno (enlace para compartir con los alumnos).
const ALUMNO_HASH = '#/alumno';

export default function App() {
	const [auth, setAuth] = useState(readSession);
	const [expired, setExpired] = useState(false);
	// Después de recuperar la contraseña: el login muestra un aviso con el correo ya escrito.
	const [recovered, setRecovered] = useState(null);
	const hash = useHash();

	// Nombre y logo de la escuela (BD) para el login, la pestaña y el menú.
	useEffect(() => { cargarEscuela(); }, []);

	useEffect(() => onUnauthorized(() => {
		setExpired(true);
		setAuth({ token: null, user: null });
	}), []);

	// revocar: avisa al servidor para que el token deje de servir (todos los dispositivos de la cuenta).
	// "Volver a entrar" antes de que venza la sesión del escáner no revoca: solo limpia este dispositivo.
	const logout = useCallback(({ revocar = true } = {}) => {
		if (revocar && session.token) (session.user?.tipo === 'alumno' ? logoutAlumno() : logoutApi()).catch(() => {});
		session.clear();
		clearHash();
		setExpired(false);
		setAuth({ token: null, user: null });
	}, []);

	// La sesión guardada cambió (token nuevo tras cambiar el nombre o la contraseña).
	const refresh = useCallback(() => setAuth(readSession()), []);

	// /privacidad (con o sin sesión) y 404 para cualquier otra ruta que no sea la app.
	const especial = rutaEspecial(location.pathname);
	if (especial === 'privacidad') return <AvisoPrivacidad />;
	if (especial === 'no-encontrada') return <NoEncontrada />;

	const screen = homeScreen(auth);
	if (screen === 'login') {
		if (hash === RECOVER_HASH) {
			// replace: el "atrás" del celular no regresa al formulario del código ya usado.
			return <Recuperar onDone={email => { setExpired(false); setRecovered({ email }); location.replace('#/'); }} />;
		}
		if (hash === ACTIVAR_HASH) return <Activar onDone={() => { setExpired(false); location.replace('#/'); refresh(); }} />;
		return <Login expired={expired} recovered={recovered} modoInicial={hash === ALUMNO_HASH ? 'alumno' : modoGuardado()}
			onLoggedIn={() => { setExpired(false); setRecovered(null); if (hash === ALUMNO_HASH) location.replace('#/'); refresh(); }} />;
	}
	if (screen === 'portal') return <Portal user={auth.user} onLogout={logout} />;
	// Contraseña temporal (la restableció la directora): primero crear una propia.
	if (auth.user?.debe_cambiar_password) return <CambiarTemporal user={auth.user} onDone={refresh} onLogout={logout} />;
	if (screen === 'panel') return <Panel user={auth.user} onLogout={logout} onSessionChange={refresh} />;
	if (hash === PERFIL_HASH) return <PerfilEscaner user={auth.user} onSaved={refresh} />;
	return <Scanner onLogout={logout} onPerfil={() => { location.hash = PERFIL_HASH; }} />;
}
