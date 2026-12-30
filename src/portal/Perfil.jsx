import { useState } from 'react';
import { session } from '../api/client.js';
import { cambiarPasswordAlumno } from '../api/endpoints.js';
import Avatar from '../components/Avatar.jsx';
import { PasswordField } from '../components/Field.jsx';
import { LogoutIcon } from '../components/icons.jsx';
import { erroresCambioPassword, validateCambioPassword } from '../lib/cuentas.js';
import { PASSWORD_HINT_ALUMNO } from '../lib/portal.js';
import { PASSWORD_CAMBIADA } from '../lib/textos.js';
import { AVISO_PRIVACIDAD_URL } from '../lib/entry.js';

// Perfil del alumno: sus datos (solo lectura), cambiar contraseña y cerrar sesión.
export default function Perfil({ user, onLogout }) {
	const [form, setForm] = useState({ actual: '', nueva: '', confirmar: '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [listo, setListo] = useState(false);
	const [busy, setBusy] = useState(false);
	const set = key => event => setForm({ ...form, [key]: event.target.value });

	const submit = async event => {
		event.preventDefault();
		const local = validateCambioPassword(form);
		setErrors(local);
		setMessage('');
		setListo(false);
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const data = await cambiarPasswordAlumno(form.actual, form.nueva);
			// El token anterior deja de servir: se guarda el nuevo para seguir con la sesión.
			session.save(data.accessToken, { ...user, ...data.alumno, tipo: 'alumno' });
			setForm({ actual: '', nueva: '', confirmar: '' });
			setListo(true);
		} catch (error) {
			if (error.status === 401) return;
			const { errors: fields, message: texto } = erroresCambioPassword(error);
			setErrors(fields);
			setMessage(texto);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="portal-stack">
			<section className="card perfil">
				<Avatar name={user?.nombre} src={user?.foto_url} size={64} />
				<div>
					<p className="perfil__nombre">{user?.nombre}</p>
					<p className="muted">Número de alumno {user?.numero}{user?.grupo ? ` · Grupo ${user.grupo}` : ''}</p>
				</div>
			</section>

			<section className="card" aria-labelledby="cambiar-title">
				<h2 className="card__title" id="cambiar-title">Cambiar contraseña</h2>
				<form className="form" onSubmit={submit} noValidate>
					<input type="text" autoComplete="username" value={user?.numero || ''} readOnly hidden />
					<PasswordField label="Contraseña actual" autoComplete="current-password" value={form.actual} error={errors.actual} onChange={set('actual')} />
					<PasswordField label="Contraseña nueva" autoComplete="new-password" maxLength={100} hint={PASSWORD_HINT_ALUMNO}
						value={form.nueva} error={errors.nueva} onChange={set('nueva')} />
					<PasswordField label="Repite la contraseña nueva" autoComplete="new-password" maxLength={100}
						value={form.confirmar} error={errors.confirmar} onChange={set('confirmar')} />
					{message && <p className="form__error" role="alert">{message}</p>}
					{listo && <p className="notice notice--success" role="status">{PASSWORD_CAMBIADA}</p>}
					<button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Guardando…' : 'Cambiar contraseña'}</button>
				</form>
			</section>

			<p className="muted perfil__ayuda">¿Olvidaste tu contraseña? Pídele a la dirección un código nuevo.</p>
			<button type="button" className="button button--secondary" onClick={() => onLogout()}><LogoutIcon />Cerrar sesión</button>
			<a className="enlace-aviso" href={AVISO_PRIVACIDAD_URL}>Aviso de privacidad</a>
		</div>
	);
}
