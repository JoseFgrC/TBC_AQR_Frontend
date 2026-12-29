import { useEffect, useRef } from 'react';
import Avatar from './Avatar.jsx';

// Hoja del escáner que pregunta antes de registrar una salida anticipada. No se cierra sola:
// la persona de la entrada decide. "Cancelar" queda enfocado (la opción segura).
export default function ConfirmSalida({ content, busy, onConfirm, onCancel }) {
	const cancelRef = useRef(null);
	useEffect(() => { cancelRef.current?.focus({ preventScroll: true }); }, [content]);
	const { alumno, title, subtitle, detail } = content;

	return (
		<div className="sheet-layer">
			<div className="sheet sheet--blue" role="alertdialog" aria-modal="true" aria-labelledby="confirm-salida-title" aria-describedby="confirm-salida-desc"
				onKeyDown={event => { if (event.key === 'Escape') onCancel(); }}>
				<div className="sheet__body">
					<div className="sheet__grabber" aria-hidden="true" />
					<div className="sheet__header">
						{alumno && <Avatar name={alumno.nombre} src={alumno.foto_url} size={72} />}
						<div className="sheet__heading">
							<h2 id="confirm-salida-title" className="sheet__title">{title}</h2>
							<p id="confirm-salida-desc" className="sheet__subtitle">{subtitle}</p>
							{detail && <p className="sheet__detail">{detail}</p>}
						</div>
					</div>
				</div>
				<div className="sheet__footer sheet__footer--split">
					<button ref={cancelRef} type="button" className="button button--secondary" onClick={onCancel} disabled={busy}>Cancelar</button>
					<button type="button" className="button button--primary" onClick={onConfirm} disabled={busy}>{busy ? 'Registrando…' : 'Registrar salida'}</button>
				</div>
			</div>
		</div>
	);
}
