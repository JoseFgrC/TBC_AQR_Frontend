import { useId, useState } from 'react';
import { login, loginAlumno } from '../api/endpoints.js';
import { session } from '../api/client.js';
import { unlockAudio } from '../lib/feedback.js';
import { ACTIVAR_HASH, normalizeNumero, OLVIDE_PASSWORD, validateLoginAlumno } from '../lib/portal.js';
import { RECOVER_HASH } from '../lib/recuperacion.js';
import { AVISO_PRIVACIDAD_URL } from '../lib/entry.js';
import EscuelaLogo from '../components/EscuelaLogo.jsx';
import { nombreEscuela, useEscuela } from '../lib/escuela.js';
import { useTituloPestana } from '../lib/titulo.js';
import { ALGO_SALIO_MAL, DEMASIADOS_INTENTOS, PASSWORD_CAMBIADA, SESION_TERMINO, SIN_CONEXION } from '../lib/textos.js';

const MODO_KEY = 'aqr.login.modo';
// Último formulario usado en este dispositivo (el celular del alumno abre en "Alumno"; la tableta de la
// entrada, en "Personal"). Sin nada guardado: "Personal", como antes.
export const modoGuardado = () => {
	try { return localStorage.getItem(MODO_KEY) === 'alumno' ? 'alumno' : 'personal'; } catch { return 'personal'; }
};
export const guardarModo = modo => { try { localStorage.setItem(MODO_KEY, modo); } catch { /* sin almacenamiento */ } };

const describeLoginError = (error, modo) => {
	if (error.kind === 'network') return SIN_CONEXION;
	if (error.status === 429) return DEMASIADOS_INTENTOS;
	if (error.status === 401 || error.status === 400) {
		return modo === 'alumno' ? 'Revisa tu número y tu contraseña e inténtalo de nuevo.' : 'Revisa tu correo y contraseña e inténtalo de nuevo.';
	}
	return ALGO_SALIO_MAL;
};

// Por qué "Entrar" está deshabilitado ('' si ya se puede entrar).
const faltaParaEntrar = (email, password) => {
	if (!email.trim() && !password) return 'Escribe tu correo y tu contraseña para entrar.';
	if (!email.trim()) return 'Escribe tu correo para entrar.';
	if (!password) return 'Escribe tu contraseña para entrar.';
	return '';
};

// recovered: { email } cuando viene de recuperar la contraseña. modoInicial: 'alumno' | 'personal'.
export default function Login({ onLoggedIn, expired, recovered, modoInicial = 'personal' }) {
	const [modo, setModo] = useState(recovered ? 'personal' : modoInicial);
	const [error, setError] = useState(expired ? SESION_TERMINO : '');
	const escuela = useEscuela();
	useTituloPestana('Iniciar sesión');

	const elegir = siguiente => {
		if (siguiente === modo) return;
		setModo(siguiente);
		setError('');
		guardarModo(siguiente);
	};

	return (
		<main className="login">
			<div className="login__brand">
				<EscuelaLogo alt={`Logo de ${nombreEscuela(escuela)}`} />
			</div>
			<h1 className="title">{modo === 'alumno' ? 'Portal del alumno' : 'Asistencia'}</h1>
			<p className="login__school">{nombreEscuela(escuela)}</p>

			<div className="segmented" role="tablist" aria-label="¿Quién entra?">
				{[['alumno', 'Alumno'], ['personal', 'Personal']].map(([id, label]) => (
					<button key={id} type="button" role="tab" id={`login-tab-${id}`} aria-controls="login-panel" aria-selected={modo === id}
						className="segmented__option" onClick={() => elegir(id)}>
						{label}
					</button>
				))}
			</div>

			{recovered && !error && modo === 'personal' && <p className="notice" role="status">{PASSWORD_CAMBIADA}</p>}

			<div id="login-panel" role="tabpanel" aria-labelledby={`login-tab-${modo}`} className="login__panel">
				{modo === 'alumno'
					? <FormAlumno key="alumno" error={error} setError={setError} onLoggedIn={onLoggedIn} />
					: <FormPersonal key="personal" error={error} setError={setError} onLoggedIn={onLoggedIn} recovered={recovered} />}
			</div>
			<a className="enlace-aviso" href={AVISO_PRIVACIDAD_URL}>Aviso de privacidad</a>
		</main>
	);
}

function FormPersonal({ error, setError, onLoggedIn, recovered }) {
	const [email, setEmail] = useState(recovered?.email ?? '');
	const [password, setPassword] = useState('');
	const [busy, setBusy] = useState(false);
	const falta = faltaParaEntrar(email, password);
	const faltaId = useId();

	const submit = async event => {
		event.preventDefault();
		unlockAudio();
		setBusy(true);
		setError('');
		try {
			const data = await login(email.trim(), password);
			session.save(data.accessToken, data.user);
			onLoggedIn();
		} catch (err) {
			setError(describeLoginError(err, 'personal'));
			setBusy(false);
		}
	};

	return (
		<>
			<form className="card form" onSubmit={submit} noValidate>
				<label className="field">
					<span className="field__label">Correo</span>
					<input type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck="false"
						value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@escuela.com" required />
				</label>
				<label className="field">
					<span className="field__label">Contraseña</span>
					<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}
						placeholder="Tu contraseña" required />
				</label>
				{error && <p className="form__error" role="alert">{error}</p>}
				{falta && <p id={faltaId} className="field__hint">{falta}</p>}
				<button type="submit" className="button button--primary" disabled={busy || Boolean(falta)} aria-describedby={falta ? faltaId : undefined}>
					{busy ? 'Entrando…' : 'Entrar'}
				</button>
			</form>
			<a className="button button--plain login__link" href={RECOVER_HASH}>¿Olvidaste tu contraseña?</a>
		</>
	);
}

function FormAlumno({ error, setError, onLoggedIn }) {
	const [numero, setNumero] = useState('');
	const [password, setPassword] = useState('');
	const [errors, setErrors] = useState({});
	const [busy, setBusy] = useState(false);

	const submit = async event => {
		event.preventDefault();
		const local = validateLoginAlumno({ numero, password });
		setErrors(local);
		setError('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const data = await loginAlumno(normalizeNumero(numero), password);
			session.save(data.accessToken, { ...data.alumno, tipo: 'alumno' });
			guardarModo('alumno');
			onLoggedIn();
		} catch (err) {
			setError(describeLoginError(err, 'alumno'));
			setBusy(false);
		}
	};

	return (
		<>
			<form className="card form" onSubmit={submit} noValidate>
				<label className="field">
					<span className="field__label">Número de alumno</span>
					<input inputMode="numeric" autoComplete="username" pattern="[0-9]*" maxLength={6} value={numero}
						onChange={e => setNumero(normalizeNumero(e.target.value))} placeholder="6 dígitos"
						aria-invalid={errors.numero ? true : undefined} aria-describedby={errors.numero ? 'login-numero-error' : undefined} />
					{errors.numero && <span className="field__error" id="login-numero-error">{errors.numero}</span>}
				</label>
				<label className="field">
					<span className="field__label">Contraseña</span>
					<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}
						placeholder="Tu contraseña" aria-invalid={errors.password ? true : undefined}
						aria-describedby={errors.password ? 'login-password-error' : undefined} />
					{errors.password && <span className="field__error" id="login-password-error">{errors.password}</span>}
				</label>
				{error && <p className="form__error" role="alert">{error}</p>}
				<button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
			</form>
			<a className="button button--secondary login__activar" href={ACTIVAR_HASH}>Activar mi cuenta</a>
			<p className="login__help">¿Olvidaste tu contraseña? {OLVIDE_PASSWORD}</p>
		</>
	);
}
