import { useEffect, useRef } from 'react';
import Avatar from '../components/Avatar.jsx';
import { AttendanceTabIcon, GradesTabIcon, IdCardIcon } from '../components/icons.jsx';
import { parseRoute, toHash } from '../lib/route.js';
import { useTituloPestana } from '../lib/titulo.js';
import { useHash } from '../lib/useHashRoute.js';
import Asistencia from './Asistencia.jsx';
import Calificaciones from './Calificaciones.jsx';
import Credencial from './Credencial.jsx';
import Perfil from './Perfil.jsx';

// Pestañas de la barra inferior (en orden). "perfil" se abre con el botón de arriba.
export const TABS = [
	{ id: 'credencial', title: 'Credencial', Icon: IdCardIcon, Component: Credencial },
	{ id: 'calificaciones', title: 'Calificaciones', Icon: GradesTabIcon, Component: Calificaciones },
	{ id: 'asistencia', title: 'Asistencia', Icon: AttendanceTabIcon, Component: Asistencia },
];
const SECCIONES = [...TABS.map(tab => tab.id), 'perfil'];

// Portal del alumno. Sin hash (o uno desconocido) abre la credencial: así la app instalada llega directo a ella.
export default function Portal({ user, onLogout }) {
	const hash = useHash();
	const { section } = parseRoute(hash, SECCIONES);
	const actual = section === 'inicio' ? 'credencial' : section;
	const tab = TABS.find(item => item.id === actual);
	const titulo = tab ? tab.title : 'Mi perfil';
	const headingRef = useRef(null);
	const primera = useRef(true);
	useTituloPestana(titulo);

	// Al cambiar de pestaña: arriba del todo y el foco al título (el lector de pantalla anuncia la sección).
	useEffect(() => {
		window.scrollTo(0, 0);
		if (primera.current) { primera.current = false; return; }
		headingRef.current?.focus({ preventScroll: true });
	}, [actual]);

	return (
		<div className="portal">
			<header className="portal__header">
				<h1 className="title portal__title" ref={headingRef} tabIndex={-1}>{titulo}</h1>
				<a className="portal__perfil" href={toHash('perfil')} aria-label={`Mi perfil: ${user?.nombre ?? ''}`}
					aria-current={actual === 'perfil' ? 'page' : undefined}>
					<Avatar name={user?.nombre} src={user?.foto_url} size={40} />
				</a>
			</header>
			<main className="portal__main">
				{tab ? <tab.Component user={user} /> : <Perfil user={user} onLogout={onLogout} />}
			</main>
			<nav className="tabbar" aria-label="Secciones del portal">
				{TABS.map(({ id, title, Icon }) => (
					<a key={id} className="tabbar__item" href={toHash(id)} aria-current={id === actual ? 'page' : undefined}>
						<Icon />
						<span>{title}</span>
					</a>
				))}
			</nav>
		</div>
	);
}
