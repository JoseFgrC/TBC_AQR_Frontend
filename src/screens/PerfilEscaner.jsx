import { useState } from 'react';
import PerfilPersonal from '../components/PerfilPersonal.jsx';
import { useTituloPestana } from '../lib/titulo.js';

// "Mi perfil" del personal de entrada: se abre desde el escáner y regresa a él.
export default function PerfilEscaner({ user, onSaved }) {
	const [aviso, setAviso] = useState('');
	useTituloPestana('Mi perfil');
	return (
		<main className="login recuperar perfil-escaner">
			<a className="button button--plain recuperar__back" href="#/">‹ Escáner</a>
			<h1 className="title">Mi perfil</h1>
			<div role="status">{aviso && <p className="notice notice--success">{aviso}</p>}</div>
			<PerfilPersonal user={user} onSaved={texto => { setAviso(texto); onSaved(); }} />
		</main>
	);
}
