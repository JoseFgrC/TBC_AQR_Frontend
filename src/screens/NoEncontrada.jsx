import { useTituloPestana } from '../lib/titulo.js';

// Página 404 propia: rutas que no son de la app (la app vive en "/" y navega por #hash).
export default function NoEncontrada() {
	useTituloPestana('Página no encontrada');
	return (
		<main className="empty">
			<div className="empty__body">
				<h1 className="title">Página no encontrada</h1>
				<p className="empty__text">La dirección que abriste no existe en esta app.</p>
			</div>
			<div className="empty__actions">
				<a className="button button--primary" href="/">Ir al inicio</a>
			</div>
		</main>
	);
}
