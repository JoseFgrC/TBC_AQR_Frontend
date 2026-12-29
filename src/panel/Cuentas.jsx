import { useEffect, useRef, useState } from 'react';
import { safeImageDataUrl } from '../api/client.js';
import {
	cerrarSesionesUsuario, crearEnlaceMiTelegram, generarPasswordTemporal, renombrarUsuario, desvincularMiTelegram, getMiTelegram, listUsuarios, registrarEscaner, setEstadoUsuario,
} from '../api/endpoints.js';
import Avatar from '../components/Avatar.jsx';
import { Dialog, useConfirm } from '../components/Dialog.jsx';
import { PasswordField, Switch, TextField } from '../components/Field.jsx';
import { ChevronIcon, PlusIcon } from '../components/icons.jsx';
import { describeApiError, fieldErrors } from '../lib/apiErrors.js';
import { isActiva, validateCuenta } from '../lib/cuentas.js';
import { copyText } from '../lib/clipboard.js';
import { formatDateTime, hhmm } from '../lib/format.js';
import { isTelegramLink } from '../lib/recuperacion.js';
import { toHash } from '../lib/route.js';
import { useAsync } from '../lib/useAsync.js';
import { nombreEscuela, useEscuela } from '../lib/escuela.js';
import { usePanel } from './context.js';
import PanelPage, { LoadError, Loading } from './PanelPage.jsx';
import { NO_SE_PUDO_COPIAR, PASSWORD_HINT } from '../lib/textos.js';

export default function Cuentas({ params }) {
	const [first] = params;
	if (first === 'nueva') return <NuevaCuenta />;
	if (/^\d+$/.test(first || '')) return <CuentaDetalle key={first} id={Number(first)} />;
	return <ListaCuentas />;
}

function ListaCuentas() {
	const { user } = usePanel();
	const escuela = useEscuela();
	const { data, error, loading, reload } = useAsync(listUsuarios, []);
	const escaneres = (data || []).filter(cuenta => cuenta.rol === 'escaner');

	// Como Ajustes del iPhone: tú arriba y luego secciones agrupadas.
	return (
		<PanelPage title="Cuentas">
			<div className="stack ajustes">
				<a className="card ajustes__yo" href={toHash('perfil')}>
					<Avatar name={user?.nombre} size={64} />
					<span className="ajustes__yo-texto">
						<span className="ajustes__yo-nombre">{user?.nombre}</span>
						<span className="ajustes__yo-correo">{user?.email}</span>
						<span className="ajustes__yo-link">Mi perfil</span>
					</span>
					<span className="row__chevron"><ChevronIcon /></span>
				</a>

				<section aria-labelledby="escuela-title">
					<h2 className="ajustes__titulo" id="escuela-title">Escuela</h2>
					<ul className="card list">
						<li>
							<a className="row" href={toHash('escuela')}>
								<span className="row__text">
									<span className="row__title">Datos de la escuela</span>
									<span className="row__meta">{nombreEscuela(escuela)}</span>
								</span>
								<span className="row__chevron"><ChevronIcon /></span>
							</a>
						</li>
					</ul>
				</section>

				<section aria-labelledby="seguridad-title">
					<h2 className="ajustes__titulo" id="seguridad-title">Seguridad</h2>
					<MiTelegram />
				</section>

				<section aria-labelledby="personal-title">
					<div className="ajustes__encabezado">
						<h2 className="ajustes__titulo" id="personal-title">Personal de entrada</h2>
						<a className="button button--plain button--small" href={toHash('cuentas', 'nueva')}><PlusIcon />Nueva cuenta</a>
					</div>
					<p className="muted ajustes__nota">Solo pueden escanear y ver el horario del día.</p>
					{error && <LoadError message={describeApiError(error)} onRetry={reload} />}
					{loading && !data && <Loading />}
					{data && (escaneres.length ? (
						<ul className="card list">
							{escaneres.map(cuenta => (
								<li key={cuenta.id}>
									<a className="row" href={toHash('cuentas', cuenta.id)}>
										<Avatar name={cuenta.nombre} size={40} />
										<span className="row__text">
											<span className="row__title">{cuenta.nombre}</span>
											<span className="row__meta">
												<span>{cuenta.ultimo_acceso ? `Último acceso: ${formatDateTime(cuenta.ultimo_acceso)}` : 'Nunca ha entrado'}</span>
												<span className={`badge ${isActiva(cuenta) ? 'badge--ok' : ''}`}>{isActiva(cuenta) ? 'Activa' : 'Desactivada'}</span>
												{Number(cuenta.debe_cambiar_password) === 1 && <span className="badge badge--warning">Contraseña temporal</span>}
											</span>
										</span>
										<span className="row__chevron"><ChevronIcon /></span>
									</a>
								</li>
							))}
						</ul>
					) : <p className="card muted">Aún no hay cuentas de personal de entrada. <a href={toHash('cuentas', 'nueva')}>Crea la primera</a>.</p>)}
				</section>
			</div>
		</PanelPage>
	);
}

function NuevaCuenta() {
	const { go } = usePanel();
	const [form, setForm] = useState({ nombre: '', email: '', password: '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);
	const set = key => event => setForm({ ...form, [key]: event.target.value });

	const submit = async event => {
		event.preventDefault();
		const local = validateCuenta(form);
		setErrors(local);
		setMessage('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const created = await registrarEscaner({ nombre: form.nombre.trim(), email: form.email.trim(), password: form.password });
			go(toHash('cuentas', created.id), `Cuenta creada; comparte con la persona el correo ${form.email.trim()} y la contraseña.`);
		} catch (error) {
			if (error.status === 401) return;
			const fields = fieldErrors(error);
			if (error.status === 409) fields.email = 'Ya existe una cuenta con ese correo.';
			setErrors(fields);
			setMessage(describeApiError(error));
			setBusy(false);
		}
	};

	return (
		<PanelPage title="Nueva cuenta de escáner" back={toHash('cuentas')} backLabel="Cuentas">
			<form className="card form" onSubmit={submit} noValidate>
				<TextField label="Nombre" value={form.nombre} maxLength={100} autoComplete="off" error={errors.nombre}
					placeholder="Portero turno vespertino" onChange={set('nombre')} />
				<TextField label="Correo" type="email" inputMode="email" autoCapitalize="none" spellCheck="false" value={form.email} maxLength={150}
					autoComplete="off" error={errors.email} onChange={set('email')} />
				<PasswordField label="Contraseña" value={form.password} maxLength={100} autoComplete="new-password"
					hint={PASSWORD_HINT} error={errors.password} onChange={set('password')} />
				{message && <p className="form__error" role="alert">{message}</p>}
				<button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Creando…' : 'Crear'}</button>
			</form>
		</PanelPage>
	);
}

const POLL_MS = 4000;
const LINK_MINUTES = 15;
const LINKED_MESSAGE = 'Listo, tu Telegram quedó vinculado.';

// Telegram de la directora: donde le llegan los códigos para recuperar su contraseña desde el login.
function MiTelegram() {
	const { notify, user } = usePanel();
	const confirm = useConfirm();
	const { data, error, loading, reload, setData } = useAsync(getMiTelegram, []);
	const [enlace, setEnlace] = useState(null);
	const [copied, setCopied] = useState(false);
	const [busy, setBusy] = useState('');
	const [actionError, setActionError] = useState('');
	// Para generar el enlace se confirma la contraseña (una sesión robada no basta para vincular otro Telegram).
	const [asking, setAsking] = useState(false);
	const [password, setPassword] = useState('');
	const [passwordError, setPasswordError] = useState('');
	const notifyRef = useRef(notify);
	notifyRef.current = notify;
	const linked = Boolean(data?.vinculado);
	const url = isTelegramLink(enlace?.url) ? enlace.url : null;
	const qr = safeImageDataUrl(enlace?.qrDataUrl);

	const linkedNow = current => {
		setData(current);
		setEnlace(null);
		notifyRef.current(LINKED_MESSAGE);
	};

	// Mientras el enlace está a la vista se revisa cada pocos segundos si ya tocó "Iniciar" en Telegram.
	useEffect(() => {
		if (!url || linked) return undefined;
		const until = Date.now() + LINK_MINUTES * 60_000;
		const timer = setInterval(async () => {
			if (Date.now() > until) { clearInterval(timer); return; }
			if (document.visibilityState !== 'visible') return;
			try {
				const current = await getMiTelegram();
				if (current?.vinculado) linkedNow(current);
			} catch { /* se reintenta en la siguiente vuelta; un 401 ya lo maneja App */ }
		}, POLL_MS);
		return () => clearInterval(timer);
	}, [url, linked]);

	const run = async (kind, action) => {
		setBusy(kind);
		setActionError('');
		try {
			await action();
		} catch (err) {
			if (err.status !== 401) setActionError(describeApiError(err));
		} finally {
			setBusy('');
		}
	};

	const generate = event => {
		event.preventDefault();
		if (!password) { setPasswordError('Escribe tu contraseña.'); return; }
		setPasswordError('');
		run('enlace', async () => {
			try {
				const created = await crearEnlaceMiTelegram(password);
				setCopied(false);
				setPassword('');
				setAsking(false);
				setEnlace(created);
			} catch (err) {
				if (/contraseña actual no es correcta/i.test(err.message || '')) { setPasswordError('La contraseña no es correcta.'); return; }
				throw err;
			}
		});
	};

	// Generar otro reemplaza el código en el backend: el anterior deja de servir.
	const regenerate = async () => {
		if (!(await confirm({
			title: '¿Generar otro enlace?',
			message: 'El enlace anterior dejará de funcionar. Te pediremos tu contraseña otra vez.',
			confirmLabel: 'Generar otro',
		}))) return;
		setEnlace(null);
		setAsking(true);
	};

	const copy = async () => {
		const ok = await copyText(url);
		setCopied(ok);
		if (!ok) setActionError(NO_SE_PUDO_COPIAR);
	};

	const unlink = async () => {
		if (!(await confirm({
			title: '¿Desvincular tu Telegram?',
			message: 'Ya no podrás recuperar tu contraseña con Telegram hasta que lo vuelvas a vincular.',
			confirmLabel: 'Desvincular',
			danger: true,
		}))) return;
		run('desvincular', async () => {
			await desvincularMiTelegram();
			setData({ vinculado: false, vinculado_en: null });
			notify('Telegram desvinculado.');
		});
	};

	let body;
	if (!data) {
		body = error ? <LoadError message={describeApiError(error)} onRetry={reload} /> : loading && <Loading />;
	} else if (linked) {
		body = (
			<>
				<p><span className="dot dot--green" aria-hidden="true" /> Vinculado{data.vinculado_en ? ` desde el ${formatDateTime(data.vinculado_en)}` : ''}.</p>
				<p className="muted">Si olvidas tu contraseña, el bot te mandará un código.</p>
				<div className="button-row">
					<button type="button" className="button button--danger-outline button--small" disabled={busy === 'desvincular'} onClick={unlink}>
						{busy === 'desvincular' ? 'Desvinculando…' : 'Desvincular'}
					</button>
				</div>
			</>
		);
	} else {
		body = (
			<>
				<p className="muted">Vincúlalo para recuperar tu contraseña si la olvidas.</p>
				{url ? (
					<div className="link-box">
						<p>Ábrelo en tu celular o escanea el QR, y toca <strong>Iniciar</strong> en Telegram.</p>
						{qr && <img className="qr-card__image" src={qr} alt="Código QR del enlace para vincular tu Telegram" width="200" height="200" />}
						<div className="button-row">
							<a className="button button--primary button--small" href={url} target="_blank" rel="noopener noreferrer">Abrir Telegram</a>
							<button type="button" className="button button--secondary button--small" onClick={copy}>{copied ? 'Copiado ✓' : 'Copiar enlace'}</button>
							<button type="button" className="button button--secondary button--small" onClick={regenerate} disabled={busy === 'enlace'}>Generar otro</button>
						</div>
						<p className="field__hint">
							Sirve una sola vez y vence {enlace.expira ? `a las ${hhmm(enlace.expira)}` : `en ${LINK_MINUTES} minutos`}.
						</p>
						<p className="muted" role="status">Esperando a que toques "Iniciar" en Telegram…</p>
					</div>
				) : asking ? (
					<form className="form" onSubmit={generate} noValidate>
						<input type="email" autoComplete="username" value={user?.email || ''} readOnly hidden />
						<PasswordField label="Confirma tu contraseña" value={password} maxLength={100} autoComplete="current-password"
							error={passwordError} onChange={event => setPassword(event.target.value)} />
						<div className="button-row">
							<button type="submit" className="button button--primary button--small" disabled={busy === 'enlace'}>
								{busy === 'enlace' ? 'Generando…' : 'Generar enlace'}
							</button>
							<button type="button" className="button button--secondary button--small" onClick={() => { setAsking(false); setPassword(''); setPasswordError(''); }}>Cancelar</button>
						</div>
					</form>
				) : (
					<div className="button-row">
						<button type="button" className="button button--primary button--small" onClick={() => setAsking(true)}>Vincular</button>
					</div>
				)}
			</>
		);
	}

	return (
		<section className="card form" aria-labelledby="mi-telegram-title">
			<h2 className="card__title" id="mi-telegram-title">Telegram</h2>
			{body}
			{actionError && <p className="form__error" role="alert">{actionError}</p>}
		</section>
	);
}

// No hay GET de una sola cuenta: se busca en la lista.
const loadCuenta = async id => {
	const cuenta = (await listUsuarios()).find(item => item.id === id);
	if (!cuenta) throw Object.assign(new Error('Cuenta no encontrada'), { kind: 'http', status: 404, message: 'Cuenta no encontrada' });
	return cuenta;
};

function CuentaDetalle({ id }) {
	const { user } = usePanel();
	const { data: cuenta, error, loading, reload, setData } = useAsync(() => loadCuenta(id), [id]);
	const back = toHash('cuentas');

	if (!cuenta) {
		return (
			<PanelPage title="Cuenta" back={back} backLabel="Cuentas">
				{error ? <LoadError message={describeApiError(error)} onRetry={error.status === 404 ? null : reload} /> : loading && <Loading />}
			</PanelPage>
		);
	}
	if (cuenta.id === user?.id || cuenta.rol === 'directora') {
		return (
			<PanelPage title={cuenta.nombre} back={back} backLabel="Cuentas">
				<p className="card muted">Las cuentas de directora no se editan desde el panel.</p>
			</PanelPage>
		);
	}

	return (
		<PanelPage title={cuenta.nombre} eyebrow="Personal de entrada" back={back} backLabel="Cuentas" wide>
			<div className="columns">
				<div className="stack">
					<section className="card" aria-labelledby="datos-cuenta">
						<h2 className="card__title" id="datos-cuenta">Datos</h2>
						<dl className="facts">
							<div><dt>Correo</dt><dd>{cuenta.email}</dd></div>
							<div><dt>Rol</dt><dd>Personal de entrada (escáner)</dd></div>
							<div><dt>Creada</dt><dd>{formatDateTime(cuenta.creado_en)}</dd></div>
							<div><dt>Último acceso</dt><dd>{cuenta.ultimo_acceso ? formatDateTime(cuenta.ultimo_acceso) : 'Nunca ha entrado'}</dd></div>
							<div><dt>Contraseña cambiada</dt><dd>{cuenta.password_cambiado_en ? formatDateTime(cuenta.password_cambiado_en) : 'Nunca'}</dd></div>
						</dl>
					</section>
					<EstadoCuenta cuenta={cuenta} onSaved={activo => setData(current => ({ ...current, activo }))} />
					<SesionesCard cuenta={cuenta} />
				</div>
				<div className="stack">
					<NombreCuenta cuenta={cuenta} onSaved={nombre => setData(current => ({ ...current, nombre }))} />
					<RestablecerCard cuenta={cuenta} onSaved={() => setData(current => ({ ...current, debe_cambiar_password: 1 }))} />
				</div>
			</div>
		</PanelPage>
	);
}

function EstadoCuenta({ cuenta, onSaved }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const active = isActiva(cuenta);

	const change = async next => {
		if (!next && !(await confirm({
			title: `¿Desactivar la cuenta de ${cuenta.nombre}?`,
			message: 'Su sesión se cierra al momento y ya no podrá entrar al escáner. Puedes volver a activarla cuando quieras.',
			confirmLabel: 'Desactivar',
			danger: true,
		}))) return;
		setBusy(true);
		setError('');
		try {
			await setEstadoUsuario(cuenta.id, next);
			onSaved(next);
			notify(next ? 'Cuenta activada. Ya puede iniciar sesión.' : 'Cuenta desactivada.');
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby="estado-cuenta">
			<h2 className="card__title" id="estado-cuenta">Estado</h2>
			<Switch label={active ? 'Activa' : 'Desactivada'} checked={active} disabled={busy} onChange={change}
				description={active ? 'Puede iniciar sesión y escanear.' : 'No puede iniciar sesión.'} />
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}

// Celular perdido o alguien más conoce la contraseña: cierra la sesión en todos sus dispositivos.
function SesionesCard({ cuenta }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');

	const cerrar = async () => {
		if (!(await confirm({
			title: `¿Cerrar todas las sesiones de ${cuenta.nombre}?`,
			message: 'Se cierra en todos los celulares donde esté abierta. Para volver a escanear tendrá que iniciar sesión otra vez.',
			confirmLabel: 'Cerrar sesiones',
			danger: true,
		}))) return;
		setBusy(true);
		setError('');
		try {
			await cerrarSesionesUsuario(cuenta.id);
			notify('Listo: se cerraron todas sus sesiones.');
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby="sesiones-cuenta">
			<h2 className="card__title" id="sesiones-cuenta">Sesiones</h2>
			<p className="muted card__lead">Úsalo si se perdió un celular o si alguien más conoce la contraseña.</p>
			<button type="button" className="button button--danger-outline" onClick={cerrar} disabled={busy}>
				{busy ? 'Cerrando…' : 'Cerrar todas las sesiones'}
			</button>
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}

function NombreCuenta({ cuenta, onSaved }) {
	const { notify } = usePanel();
	const [nombre, setNombre] = useState(cuenta.nombre);
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const dirty = nombre.trim() !== cuenta.nombre;

	const submit = async event => {
		event.preventDefault();
		if (!nombre.trim()) { setError('Escribe el nombre de la persona o del puesto.'); return; }
		setError('');
		if (!dirty) return;
		setBusy(true);
		try {
			const actualizada = await renombrarUsuario(cuenta.id, nombre.trim());
			onSaved(actualizada.nombre);
			setNombre(actualizada.nombre);
			notify('Nombre actualizado.');
		} catch (err) {
			if (err.status !== 401) setError(fieldErrors(err).nombre || describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby="nombre-cuenta">
			<h2 className="card__title" id="nombre-cuenta">Nombre</h2>
			<form className="form" onSubmit={submit} noValidate>
				<TextField label="Nombre de la persona o del puesto" value={nombre} maxLength={100} autoComplete="off" error={error} onChange={event => setNombre(event.target.value)} />
				<button type="submit" className="button button--secondary" disabled={busy || !dirty}>{busy ? 'Guardando…' : 'Guardar nombre'}</button>
			</form>
		</section>
	);
}

// La directora no inventa ni conoce la contraseña: el servidor genera una temporal que se ve una sola
// vez; al entrar, la persona debe crear la suya.
function RestablecerCard({ cuenta, onSaved }) {
	const confirm = useConfirm();
	const [temporal, setTemporal] = useState('');
	const [copiada, setCopiada] = useState(false);
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);

	const generar = async () => {
		if (!(await confirm({
			title: `¿Restablecer la contraseña de ${cuenta.nombre}?`,
			message: 'Se genera una contraseña temporal que verás una sola vez. Sus sesiones se cierran y, al entrar, tendrá que crear una nueva.',
			confirmLabel: 'Generar contraseña temporal',
		}))) return;
		setBusy(true);
		setMessage('');
		try {
			const { password_temporal: nueva } = await generarPasswordTemporal(cuenta.id);
			setCopiada(false);
			setTemporal(nueva);
			onSaved();
		} catch (err) {
			if (err.status !== 401) setMessage(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	const copiar = async () => {
		const ok = await copyText(temporal);
		setCopiada(ok);
		if (!ok) setMessage(NO_SE_PUDO_COPIAR);
	};

	return (
		<section className="card" aria-labelledby="restablecer-title">
			<h2 className="card__title" id="restablecer-title">Contraseña</h2>
			<p className="muted card__lead">Si la olvidó, genera una temporal y compártela en persona. Al entrar tendrá que crear la suya.</p>
			{Number(cuenta.debe_cambiar_password) === 1 && !temporal && <p className="notice notice--warning">Tiene una contraseña temporal sin cambiar.</p>}
			<button type="button" className="button button--secondary" onClick={generar} disabled={busy}>{busy ? 'Generando…' : 'Generar contraseña temporal'}</button>
			{message && <p className="form__error" role="alert">{message}</p>}
			{temporal && (
				<Dialog title="Contraseña temporal" onClose={() => setTemporal('')}>
					<div className="dialog__body">
						<p className="dialog__message">Compártela con {cuenta.nombre}. Solo se muestra esta vez.</p>
						<dl className="codigo"><div><dt>Correo</dt><dd className="codigo__correo">{cuenta.email}</dd></div><div><dt>Contraseña temporal</dt><dd className="codigo__valor">{temporal}</dd></div></dl>
						<div className="dialog__actions">
							<button type="button" className="button button--secondary" onClick={copiar}>{copiada ? 'Copiada ✓' : 'Copiar'}</button>
							<button type="button" className="button button--primary" onClick={() => setTemporal('')} autoFocus>Listo</button>
						</div>
					</div>
				</Dialog>
			)}
		</section>
	);
}
