import { useState } from 'react';
import { session } from '../api/client.js';
import { cambiarPassword } from '../api/endpoints.js';
import { PasswordField } from '../components/Field.jsx';
import { erroresCambioPassword, validateCambioPassword } from '../lib/cuentas.js';
import { PASSWORD_HINT } from '../lib/textos.js';
import { useTituloPestana } from '../lib/titulo.js';

// La directora restableció la contraseña con una temporal: antes de usar el panel o el escáner hay
// que crear una propia (el backend responde 403 a todo lo demás mientras tanto).
export default function CambiarTemporal({ user, onDone, onLogout }) {
	const [form, setForm] = useState({ actual: '', nueva: '', confirmar: '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);
	useTituloPestana('Crea tu contraseña');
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
			session.save(data.accessToken, data.user);
			onDone();
		} catch (error) {
			if (error.status === 401) return;
			const resultado = erroresCambioPassword(error);
			setErrors(resultado.errors);
			setMessage(resultado.message);
			setBusy(false);
		}
	};

	return (
		<main className="login recuperar">
			<h1 className="title">Crea tu contraseña</h1>
			<p className="login__lead">Entraste con una contraseña temporal. Crea una propia para continuar; la temporal deja de servir.</p>
			<form className="card form" onSubmit={submit} noValidate>
				<input type="text" autoComplete="username" value={user?.email || ''} readOnly hidden />
				<PasswordField label="Contraseña temporal" autoComplete="current-password" value={form.actual} error={errors.actual} onChange={set('actual')} />
				<PasswordField label="Contraseña nueva" autoComplete="new-password" maxLength={100} hint={PASSWORD_HINT} value={form.nueva} error={errors.nueva} onChange={set('nueva')} />
				<PasswordField label="Repite la contraseña nueva" autoComplete="new-password" maxLength={100} value={form.confirmar} error={errors.confirmar} onChange={set('confirmar')} />
				{message && <p className="form__error" role="alert">{message}</p>}
				<button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar y continuar'}</button>
			</form>
			<button type="button" className="button button--plain login__link" onClick={() => onLogout()}>Cerrar sesión</button>
		</main>
	);
}
