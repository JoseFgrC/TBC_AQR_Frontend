import { useEffect, useRef, useState } from 'react';
import { activarCuentaAlumno } from '../api/endpoints.js';
import { session } from '../api/client.js';
import { PasswordField, TextField } from '../components/Field.jsx';
import { fieldErrors } from '../lib/apiErrors.js';
import { normalizeCodigo, normalizeNumero, PASSWORD_HINT_ALUMNO, validateActivacion } from '../lib/portal.js';
import { ALGO_SALIO_MAL, SIN_CONEXION } from '../lib/textos.js';
import { useTituloPestana } from '../lib/titulo.js';
import { guardarModo } from './Login.jsx';

const describeError = error => {
	if (error.kind === 'network') return SIN_CONEXION;
	if (error.status === 429) return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
	if (error.status === 400) {
		if (error.details?.length) return '';
		// En producción el backend no manda el detalle de validación: lo único que puede fallar así es la contraseña.
		if (/validación/i.test(error.message)) return 'Elige otra contraseña: una frase de 12 caracteres o más que no sea muy común.';
		return error.message || 'Revisa tu número y tu código.';
	}
	if (error.status >= 500) return ALGO_SALIO_MAL;
	return error.message || 'Revisa tu número y tu código.';
};

// Activar la cuenta del portal con el número de alumno y el código de la hoja de acceso.
// onDone: ya hay sesión guardada; App abre el portal.
export default function Activar({ onDone }) {
	const [form, setForm] = useState({ numero: '', codigo: '', password: '', confirmar: '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const formRef = useRef(null);
	useTituloPestana('Activar mi cuenta');
	useEffect(() => {
		if (attempt) formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
	}, [attempt]);

	const set = (key, normalize = value => value) => event => setForm({ ...form, [key]: normalize(event.target.value) });

	const submit = async event => {
		event.preventDefault();
		const local = validateActivacion(form);
		setErrors(local);
		setMessage('');
		setAttempt(n => n + 1);
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const data = await activarCuentaAlumno({ numero: normalizeNumero(form.numero), codigo: form.codigo, password: form.password });
			session.save(data.accessToken, { ...data.alumno, tipo: 'alumno' });
			guardarModo('alumno');
			onDone();
		} catch (error) {
			setErrors(fieldErrors(error));
			setMessage(describeError(error));
			setBusy(false);
		}
	};

	return (
		<main className="login recuperar">
			<a className="button button--plain recuperar__back" href="#/">‹ Iniciar sesión</a>
			<h1 className="title">Activar mi cuenta</h1>
			<p className="login__lead">Usa el número y el código de la hoja que te dio la dirección. El código sirve una sola vez.</p>
			<form ref={formRef} className="card form" onSubmit={submit} noValidate>
				<TextField label="Número de alumno" inputMode="numeric" pattern="[0-9]*" maxLength={6} autoComplete="username"
					placeholder="6 dígitos" value={form.numero} error={errors.numero} onChange={set('numero', normalizeNumero)} />
				<TextField label="Código de activación" className="activar__codigo" autoComplete="one-time-code" autoCapitalize="characters"
					spellCheck="false" maxLength={9} placeholder="ABCD-2345" value={form.codigo} error={errors.codigo} onChange={set('codigo', normalizeCodigo)} />
				<PasswordField label="Crea tu contraseña" autoComplete="new-password" maxLength={100} hint={PASSWORD_HINT_ALUMNO}
					value={form.password} error={errors.password} onChange={set('password')} />
				<PasswordField label="Repite tu contraseña" autoComplete="new-password" maxLength={100}
					value={form.confirmar} error={errors.confirmar} onChange={set('confirmar')} />
				{message && <p className="form__error" role="alert">{message}</p>}
				<button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Activando…' : 'Activar y entrar'}</button>
			</form>
			<p className="login__help">¿Perdiste tu hoja o venció el código? Pídele a la dirección uno nuevo.</p>
		</main>
	);
}
