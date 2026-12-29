import { useEffect, useState } from 'react';
import { getEscuela, guardarEscuela, quitarLogoEscuela, subirLogoEscuela } from '../api/endpoints.js';
import { useConfirm } from '../components/Dialog.jsx';
import EscuelaLogo from '../components/EscuelaLogo.jsx';
import { SelectField, TextField } from '../components/Field.jsx';
import { CameraIcon } from '../components/icons.jsx';
import { describeApiError, fieldErrors } from '../lib/apiErrors.js';
import { fijarEscuela } from '../lib/escuela.js';
import { cambiosEscuela, formEscuela, TURNOS, validateEscuela } from '../lib/escuelaForm.js';
import { useAsync } from '../lib/useAsync.js';
import { validatePhoto } from '../lib/validators.js';
import { usePanel } from './context.js';
import PanelPage, { LoadError, Loading } from './PanelPage.jsx';

// Datos de la escuela (solo directora): lo que muestran la pestaña, el login, los PDF, las credenciales,
// los correos y los avisos de Telegram. Se guardan en la BD.
export default function Escuela() {
	const { data, error, loading, reload, setData } = useAsync(getEscuela, []);
	// Lo guardado se ve en esta página y en el resto de la app (pestaña, login, menú).
	const onSaved = guardada => {
		setData(guardada);
		fijarEscuela(guardada);
	};
	return (
		<PanelPage title="Datos de la escuela" back="#/cuentas" backLabel="Cuentas">
			{error && !data && <LoadError message={describeApiError(error)} onRetry={reload} />}
			{loading && !data && <Loading />}
			{data && (
				<div className="stack">
					<LogoCard escuela={data} onSaved={onSaved} />
					<DatosCard escuela={data} onSaved={onSaved} />
				</div>
			)}
		</PanelPage>
	);
}

function DatosCard({ escuela, onSaved }) {
	const { notify } = usePanel();
	const [form, setForm] = useState(() => formEscuela(escuela));
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);
	const dirty = cambiosEscuela(escuela, form);
	// Solo si cambian los datos guardados (no al subir o quitar el logo): así no se pierde lo que se está escribiendo.
	const guardados = JSON.stringify(formEscuela(escuela));
	useEffect(() => { setForm(JSON.parse(guardados)); }, [guardados]);
	const set = key => event => setForm({ ...form, [key]: key === 'cct' ? event.target.value.toUpperCase() : event.target.value });

	const submit = async event => {
		event.preventDefault();
		const local = validateEscuela(form);
		setErrors(local);
		setMessage('');
		if (Object.keys(local).length || !dirty) return;
		setBusy(true);
		try {
			onSaved(await guardarEscuela(form));
			notify('Datos de la escuela guardados. Ya se ven en la pestaña, el login, los PDF y los avisos.');
		} catch (err) {
			if (err.status === 401) return;
			setErrors(fieldErrors(err));
			setMessage(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby="escuela-datos">
			<h2 className="card__title" id="escuela-datos">Datos</h2>
			<form className="form" onSubmit={submit} noValidate>
				<TextField label="Nombre completo" value={form.nombre} maxLength={150} autoComplete="organization" error={errors.nombre}
					hint="Sale en el login, los PDF, las credenciales, los correos y los avisos de Telegram." onChange={set('nombre')} />
				<TextField label="Nombre corto" value={form.nombre_corto} maxLength={40} autoComplete="off" error={errors.nombre_corto}
					hint="Para la pestaña del navegador y la credencial del celular (máximo 40)." onChange={set('nombre_corto')} />
				<TextField label="Clave de centro de trabajo (CCT)" value={form.cct} maxLength={10} autoComplete="off" spellCheck="false"
					autoCapitalize="characters" placeholder="06ETK0001Q" error={errors.cct} hint="Opcional. 10 caracteres." onChange={set('cct')} />
				<TextField label="Dirección" value={form.direccion} maxLength={255} autoComplete="street-address" error={errors.direccion} onChange={set('direccion')} />
				<SelectField label="Turno" value={form.turno} error={errors.turno} onChange={set('turno')}>
					<option value="">Sin indicar</option>
					{TURNOS.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
				</SelectField>
				{message && <p className="form__error" role="alert">{message}</p>}
				<button type="submit" className="button button--primary" disabled={busy || !dirty}>{busy ? 'Guardando…' : 'Guardar'}</button>
			</form>
		</section>
	);
}

function LogoCard({ escuela, onSaved }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	let textoBoton = escuela.logo_url ? 'Cambiar logo' : 'Subir logo';
	if (busy) textoBoton = 'Subiendo…';

	const ejecutar = async (tarea, aviso) => {
		setBusy(true);
		setError('');
		try {
			onSaved(await tarea());
			notify(aviso);
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	const pick = event => {
		const file = event.target.files?.[0];
		event.target.value = '';
		if (!file) return;
		const problem = validatePhoto(file);
		setError(problem || '');
		if (!problem) ejecutar(() => subirLogoEscuela(file), 'Logo actualizado.');
	};

	const quitar = async () => {
		if (!(await confirm({ title: '¿Quitar el logo?', message: 'Se usará el emblema que trae la app.', confirmLabel: 'Quitar logo', danger: true }))) return;
		ejecutar(quitarLogoEscuela, 'Logo quitado.');
	};

	return (
		<section className="card escuela-logo" aria-labelledby="escuela-logo">
			<h2 className="card__title" id="escuela-logo">Logo</h2>
			<div className="photo">
				<span className="escuela-logo__preview"><EscuelaLogo alt={`Logo de ${escuela.nombre}`} /></span>
				<div className="photo__actions">
					<label className={`button button--secondary button--small file-button ${busy ? 'is-busy' : ''}`}>
						<CameraIcon />{textoBoton}
						<input type="file" accept="image/jpeg,image/png" onChange={pick} disabled={busy} aria-describedby="logo-hint" />
					</label>
					{escuela.logo_url && <button type="button" className="button button--plain button--small" onClick={quitar} disabled={busy}>Quitar logo</button>}
					<p className="field__hint" id="logo-hint">JPG o PNG, máximo 5 MB. Se ve en el login, el menú y la credencial del celular.</p>
					{error && <p className="form__error" role="alert">{error}</p>}
				</div>
			</div>
		</section>
	);
}
