import { useState } from 'react';
import { session } from '../api/client.js';
import { actualizarPerfil, cambiarPassword } from '../api/endpoints.js';
import { PasswordField, TextField } from './Field.jsx';
import { describeApiError, fieldErrors } from '../lib/apiErrors.js';
import { erroresCambioPassword, validateCambioPassword } from '../lib/cuentas.js';
import { PASSWORD_CAMBIADA, PASSWORD_HINT } from '../lib/textos.js';

// "Mi perfil" del personal (directora y escáner): nombre editable y cambiar contraseña. Nada más:
// Telegram y cerrar las sesiones de otras cuentas siguen en Cuentas.
// onSaved(texto): la sesión guardada ya tiene el token nuevo; quien llama refresca el usuario y avisa.
export default function PerfilPersonal({ user, onSaved }) {
	return (
		<div className="stack perfil-personal">
			<NombreCard user={user} onSaved={onSaved} />
			<PasswordCard user={user} onSaved={onSaved} />
		</div>
	);
}

function NombreCard({ user, onSaved }) {
	const [nombre, setNombre] = useState(user?.nombre ?? '');
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const limpio = nombre.trim();
	const dirty = limpio !== (user?.nombre ?? '');

	const submit = async event => {
		event.preventDefault();
		setError('');
		if (!limpio) { setError('Escribe tu nombre.'); return; }
		if (!dirty) return;
		setBusy(true);
		try {
			const data = await actualizarPerfil(limpio);
			session.save(data.accessToken, data.user);
			setNombre(data.user.nombre);
			onSaved('Nombre actualizado.');
		} catch (err) {
			if (err.status !== 401) setError(fieldErrors(err).nombre || describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby="perfil-nombre-title">
			<h2 className="card__title" id="perfil-nombre-title">Nombre</h2>
			<form className="form" onSubmit={submit} noValidate>
				<TextField label="Tu nombre" value={nombre} maxLength={100} autoComplete="name" error={error} onChange={event => setNombre(event.target.value)} />
				<p className="muted">Correo: {user?.email}</p>
				<button type="submit" className="button button--primary" disabled={busy || !dirty}>{busy ? 'Guardando…' : 'Guardar nombre'}</button>
			</form>
		</section>
	);
}

function PasswordCard({ user, onSaved }) {
	const [form, setForm] = useState({ actual: '', nueva: '', confirmar: '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);
	const set = key => event => setForm({ ...form, [key]: event.target.value });

	const submit = async event => {
		event.preventDefault();
		const local = validateCambioPassword(form);
		setErrors(local);
		setMessage('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const data = await cambiarPassword(form.actual, form.nueva);
			// El token anterior deja de servir: se guarda el nuevo para seguir con la sesión.
			session.save(data.accessToken, data.user);
			setForm({ actual: '', nueva: '', confirmar: '' });
			onSaved(PASSWORD_CAMBIADA);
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
		<section className="card" aria-labelledby="perfil-password-title">
			<h2 className="card__title" id="perfil-password-title">Cambiar contraseña</h2>
			<form className="form" onSubmit={submit} noValidate>
				<input type="text" autoComplete="username" value={user?.email || ''} readOnly hidden />
				<PasswordField label="Contraseña actual" value={form.actual} autoComplete="current-password" error={errors.actual} onChange={set('actual')} />
				<PasswordField label="Contraseña nueva" value={form.nueva} maxLength={100} autoComplete="new-password" hint={PASSWORD_HINT}
					error={errors.nueva} onChange={set('nueva')} />
				<PasswordField label="Repite la contraseña nueva" value={form.confirmar} maxLength={100} autoComplete="new-password"
					error={errors.confirmar} onChange={set('confirmar')} />
				{message && <p className="form__error" role="alert">{message}</p>}
				<button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Guardando…' : 'Cambiar contraseña'}</button>
			</form>
		</section>
	);
}
