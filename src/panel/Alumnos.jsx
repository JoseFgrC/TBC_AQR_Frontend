import { useState } from 'react';
import {
	asignarTutor, createAlumno, descargarCredencialPdf, getAlumno, listAccesos, listAllAlumnos, listGrupos, listPadres, quitarTutor, updateAlumno, uploadFotoAlumno,
} from '../api/endpoints.js';
import Avatar from '../components/Avatar.jsx';
import { useConfirm } from '../components/Dialog.jsx';
import { SelectField, Switch, TextField } from '../components/Field.jsx';
import { CameraIcon, DownloadIcon, PlusIcon } from '../components/icons.jsx';
import { alumnoChanges, BLOQUE, estadoBaja, filterAlumnos, isActive, MOTIVOS_BAJA, sortAlumnos } from '../lib/alumnos.js';
import { describeApiError, fieldErrors } from '../lib/apiErrors.js';
import { toHash } from '../lib/route.js';
import { listaPendiente, useAsync } from '../lib/useAsync.js';
import { validateAlumno, validatePhoto, validateTutorAsignado } from '../lib/validators.js';
import { AlumnoFilters, AlumnoRows } from './AlumnoList.jsx';
import { HojasAccesoDialog, PortalCard } from './AccesoPortal.jsx';
import { usePanel } from './context.js';
import GrupoSelect from './GrupoSelect.jsx';
import PanelPage, { LoadError, Loading } from './PanelPage.jsx';
import { useDownload } from './useDownload.js';

const PARENTESCOS = ['mamá', 'papá', 'abuela', 'abuelo', 'tía', 'tío', 'hermana', 'hermano', 'tutor legal'];

// Los filtros sobreviven al ir y volver del detalle de un alumno.
let savedFilters = { search: '', grupo: '', estado: 'activos', orden: 'nombre' };

export default function Alumnos({ params }) {
	const [first] = params;
	if (first === 'nuevo') return <NuevoAlumno />;
	// key: al pasar de un alumno a otro, los formularios empiezan de cero (no heredan datos del anterior).
	if (/^\d+$/.test(first || '')) return <AlumnoDetalle key={first} id={first} />;
	return <ListaAlumnos />;
}

function ListaAlumnos() {
	const { data, error, loading, reload } = useAsync(listAllAlumnos, []);
	const grupos = useAsync(listGrupos, []);
	// Estado de la cuenta del portal de cada alumno (si falla, la lista se ve igual, sin ese dato).
	const accesos = useAsync(listAccesos, []);
	const porAlumno = new Map((accesos.data || []).map(acceso => [acceso.id_alumno, acceso]));
	const [hojas, setHojas] = useState(false);
	const [filters, setFilters] = useState(savedFilters);
	// Por bloques de 50: con cientos de alumnos la página sigue ligera; cambiar un filtro vuelve al primero.
	const [visibles, setVisibles] = useState(BLOQUE);
	const update = next => { savedFilters = next; setFilters(next); setVisibles(BLOQUE); };
	const alumnos = sortAlumnos(filterAlumnos(data, filters), filters.orden);
	const total = (data || []).length;

	return (
		<PanelPage
			title="Alumnos"
			wide
			actions={(
				<>
					<button type="button" className="button button--secondary button--small" onClick={() => setHojas(true)}>Hojas de acceso</button>
					<a className="button button--primary button--small" href={toHash('alumnos', 'nuevo')}><PlusIcon />Nuevo alumno</a>
				</>
			)}
		>
			{hojas && <HojasAccesoDialog grupos={grupos.data} onClose={() => { setHojas(false); accesos.reload(); }} />}
			<AlumnoFilters filters={filters} onChange={update} grupos={grupos.data} sinGrupo={(data || []).some(alumno => alumno.id_grupo == null)} showOrden />
			{error && <LoadError message={describeApiError(error)} onRetry={reload} />}
			{loading && !data && <Loading />}
			{data && (
				<>
					<p className="muted" aria-live="polite">
						{alumnos.length === total ? `${total} ${total === 1 ? 'alumno' : 'alumnos'}` : `${alumnos.length} de ${total} alumnos`}
						{alumnos.length > visibles && ` · mostrando ${visibles}`}
					</p>
					<AlumnoRows alumnos={alumnos.slice(0, visibles)} detalle accesos={porAlumno}
						empty={data.length ? 'No hay alumnos con esos filtros. Prueba con otro grupo o estado.' : (grupos.data && !grupos.data.length
							? <>Primero crea un grupo en <a href={toHash('grupos', 'nuevo')}>Grupos</a>; después da de alta a sus alumnos.</>
							: <>Aún no hay alumnos. <a href={toHash('alumnos', 'nuevo')}>Agrega el primero</a> y después imprime su credencial.</>
						)} />
					{alumnos.length > visibles && (
						<button type="button" className="button button--secondary list-more" onClick={() => setVisibles(n => n + BLOQUE)}>
							Mostrar {Math.min(BLOQUE, alumnos.length - visibles)} más
						</button>
					)}
				</>
			)}
		</PanelPage>
	);
}

function NuevoAlumno() {
	const { go } = usePanel();
	const grupos = useAsync(listGrupos, []);
	const [form, setForm] = useState({ nombre: '', idGrupo: '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);

	const submit = async event => {
		event.preventDefault();
		const local = validateAlumno(form);
		setErrors(local);
		setMessage('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const created = await createAlumno({ nombre: form.nombre.trim(), idGrupo: form.idGrupo });
			go(toHash('alumnos', created.id), 'Alumno creado; ya puedes agregar su foto y sus tutores.');
		} catch (error) {
			if (error.status === 401) return;
			setErrors(fieldErrors(error));
			setMessage(describeApiError(error));
			setBusy(false);
		}
	};

	return (
		<PanelPage title="Nuevo alumno" back={toHash('alumnos')} backLabel="Alumnos">
			<form className="card form" onSubmit={submit} noValidate>
				<TextField label="Nombre completo" value={form.nombre} maxLength={150} autoComplete="off" required
					error={errors.nombre} onChange={event => setForm({ ...form, nombre: event.target.value })} />
				<GrupoSelect value={form.idGrupo} grupos={grupos} error={errors.idGrupo || errors.id_grupo} onChange={idGrupo => setForm({ ...form, idGrupo })} />
				{message && <p className="form__error" role="alert">{message}</p>}
				<button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Creando…' : 'Crear'}</button>
			</form>
		</PanelPage>
	);
}

function AlumnoDetalle({ id }) {
	const { data: alumno, error, loading, reload, setData } = useAsync(() => getAlumno(id), [id]);

	if (!alumno) {
		return (
			<PanelPage title="Alumno" back={toHash('alumnos')} backLabel="Alumnos">
				{error ? <LoadError message={describeApiError(error)} onRetry={error.status === 404 ? null : reload} /> : loading && <Loading />}
			</PanelPage>
		);
	}

	return (
		<PanelPage title={alumno.nombre} eyebrow={alumno.grado ? `Alumno · grupo ${alumno.grado}` : 'Alumno sin grupo'} back={toHash('alumnos')} backLabel="Alumnos" wide>
			<div className="columns">
				<div className="stack">
					<DatosCard alumno={alumno} onSaved={setData} />
					<EstadoCard alumno={alumno} onSaved={setData} />
				</div>
				<div className="stack">
					<TutoresCard alumno={alumno} onSaved={setData} />
					<CredencialCard alumno={alumno} />
					<PortalCard key={`${alumno.id}-${alumno.activo}`} alumno={alumno} />
				</div>
			</div>
		</PanelPage>
	);
}

function DatosCard({ alumno, onSaved }) {
	const { notify } = usePanel();
	const grupos = useAsync(listGrupos, []);
	const [form, setForm] = useState({ nombre: alumno.nombre, idGrupo: alumno.id_grupo ? String(alumno.id_grupo) : '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);
	const changes = alumnoChanges(alumno, form);
	const dirty = Object.keys(changes).length > 0;

	const submit = async event => {
		event.preventDefault();
		const local = validateAlumno(form);
		setErrors(local);
		setMessage('');
		if (Object.keys(local).length || !dirty) return;
		setBusy(true);
		try {
			const updated = await updateAlumno(alumno.id, changes);
			onSaved(updated);
			setForm({ nombre: updated.nombre, idGrupo: updated.id_grupo ? String(updated.id_grupo) : '' });
			notify('Cambios guardados.');
		} catch (error) {
			if (error.status === 401) return;
			setErrors(fieldErrors(error));
			setMessage(describeApiError(error));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby="datos-title">
			<h2 className="card__title" id="datos-title">Datos</h2>
			<FotoUploader alumno={alumno} onSaved={onSaved} />
			<form className="form" onSubmit={submit} noValidate>
				<TextField label="Nombre completo" value={form.nombre} maxLength={150} autoComplete="off" required
					error={errors.nombre} onChange={event => setForm({ ...form, nombre: event.target.value })} />
				<GrupoSelect value={form.idGrupo} grupos={grupos} actual={alumno.id_grupo} error={errors.idGrupo || errors.id_grupo}
					onChange={idGrupo => setForm({ ...form, idGrupo })} />
				{message && <p className="form__error" role="alert">{message}</p>}
				<button type="submit" className="button button--primary" disabled={busy || !dirty}>{busy ? 'Guardando…' : 'Guardar'}</button>
			</form>
		</section>
	);
}

function FotoUploader({ alumno, onSaved }) {
	const { notify } = usePanel();
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);

	const pick = async event => {
		const file = event.target.files?.[0];
		event.target.value = ''; // permite volver a elegir el mismo archivo
		if (!file) return;
		const problem = validatePhoto(file);
		setError(problem || '');
		if (problem) return;
		setBusy(true);
		try {
			onSaved(await uploadFotoAlumno(alumno.id, file));
			notify('Foto actualizada. Saldrá en la próxima credencial que imprimas.');
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="photo">
			<Avatar name={alumno.nombre} src={alumno.foto_url} size={88} key={alumno.foto_url || 'sin-foto'} />
			<div className="photo__actions">
				<label className={`button button--secondary button--small file-button ${busy ? 'is-busy' : ''}`}>
					<CameraIcon />
					{busy ? 'Subiendo…' : alumno.foto_url ? 'Cambiar foto' : 'Subir foto'}
					<input type="file" accept="image/jpeg,image/png" onChange={pick} disabled={busy} aria-describedby="foto-hint" />
				</label>
				<p className="field__hint" id="foto-hint">JPG o PNG, máximo 5 MB.</p>
				{error && <p className="form__error" role="alert">{error}</p>}
			</div>
		</div>
	);
}

function EstadoCard({ alumno, onSaved }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const active = isActive(alumno);

	const change = async next => {
		const confirmado = await confirm(next ? {
			title: `¿Reactivar a ${alumno.nombre}?`,
			message: 'Su credencial vuelve a registrar asistencia y aparece otra vez en Credenciales y en los reportes.',
			confirmLabel: 'Reactivar',
		} : {
			title: `¿Dar de baja a ${alumno.nombre}?`,
			message: 'Su credencial deja de funcionar, sale de Credenciales y pierde el acceso al portal. Como dice el aviso de privacidad, a los 30 días se borran su foto, su acceso al portal y el vínculo de Telegram de sus tutores, y al año su asistencia y calificaciones. Antes de eso puedes reactivarlo.',
			opciones: { label: 'Motivo', items: MOTIVOS_BAJA },
			confirmLabel: 'Dar de baja',
			danger: true,
		});
		if (!confirmado) return;
		setBusy(true);
		setError('');
		try {
			if (next) {
				onSaved(await updateAlumno(alumno.id, { activo: true }));
				notify('Alumno activado. Su credencial vuelve a funcionar.');
			} else {
				onSaved(await updateAlumno(alumno.id, { activo: false, motivo_baja: confirmado.value }));
				notify(confirmado.value === 'egreso' ? 'Alumno marcado como egresado.' : 'Alumno dado de baja.');
			}
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby="estado-title">
			<h2 className="card__title" id="estado-title">Estado</h2>
			<Switch
				label={active ? 'Activo' : estadoBaja(alumno)}
				description={active ? 'Puede registrar entradas y salidas.' : 'Su credencial no registra asistencia.'}
				checked={active}
				disabled={busy}
				onChange={change}
			/>
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}

const telegramLabel = tutor => {
	if (!Number(tutor.telegram_vinculado)) return 'Sin Telegram vinculado';
	return Number(tutor.notificaciones_activas) ? 'Recibe avisos por Telegram' : 'Avisos pausados';
};

function TutoresCard({ alumno, onSaved }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const padres = useAsync(listPadres, []);
	const [form, setForm] = useState({ padre: '', parentesco: '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);

	const assigned = new Set(alumno.tutores.map(tutor => tutor.id));
	const available = (padres.data || []).filter(padre => !assigned.has(padre.id));

	const assign = async event => {
		event.preventDefault();
		const local = validateTutorAsignado(form);
		setErrors(local);
		setMessage('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			onSaved(await asignarTutor(alumno.id, { id_padre: form.padre, parentesco: form.parentesco.trim() }));
			setForm({ padre: '', parentesco: '' });
			notify('Tutor asignado.');
		} catch (error) {
			if (error.status === 401) return;
			setErrors(fieldErrors(error, { id_padre: 'padre' }));
			setMessage(describeApiError(error));
		} finally {
			setBusy(false);
		}
	};

	const remove = async tutor => {
		if (!(await confirm({
			title: `¿Quitar a ${tutor.nombre}?`,
			message: `Dejará de recibir avisos de ${alumno.nombre}; puedes volver a asignarlo cuando quieras.`,
			confirmLabel: 'Quitar tutor',
			danger: true,
		}))) return;
		setMessage('');
		try {
			onSaved(await quitarTutor(alumno.id, tutor.id));
			notify('Tutor quitado.');
		} catch (error) {
			if (error.status !== 401) setMessage(describeApiError(error));
		}
	};

	return (
		<section className="card" aria-labelledby="tutores-title">
			<h2 className="card__title" id="tutores-title">Tutores</h2>
			{alumno.tutores.length ? (
				<ul className="list list--plain">
					{alumno.tutores.map(tutor => (
						<li key={tutor.id} className="row row--static">
							<span className="row__text">
								<a className="row__title row__link" href={toHash('tutores', tutor.id)}>{tutor.nombre}{tutor.parentesco ? ` (${tutor.parentesco})` : ''}</a>
								<span className="row__meta">{telegramLabel(tutor)}{tutor.telefono ? ` · ${tutor.telefono}` : ''}</span>
							</span>
							<button type="button" className="button button--plain button--small" onClick={() => remove(tutor)}
								aria-label={`Quitar a ${tutor.nombre}`}>Quitar</button>
						</li>
					))}
				</ul>
			) : (
				<p className="muted">Nadie recibe avisos de este alumno.</p>
			)}

			<form className="form form--inline-title" onSubmit={assign} noValidate>
				<h3 className="subtitle">Asignar tutor</h3>
				{padres.error && (
					<p className="form__error" role="alert">
						{describeApiError(padres.error)}{' '}
						<button type="button" className="button button--secondary button--small" onClick={padres.reload}>Reintentar</button>
					</p>
				)}
				{padres.data && !padres.data.length ? (
					<>
						<p className="muted">Aún no hay tutores registrados.</p>
						<a className="button button--secondary button--small" href={toHash('tutores', 'nuevo')}><PlusIcon />Nuevo tutor</a>
					</>
				) : (
					<>
						<SelectField label="Tutor" value={form.padre} error={errors.padre} disabled={!padres.data}
							onChange={event => setForm({ ...form, padre: event.target.value })}>
							<option value="">{padres.data ? (available.length ? 'Elige un tutor' : 'Todos los tutores ya están asignados') : listaPendiente(padres.error)}</option>
							{available.map(padre => <option key={padre.id} value={padre.id}>{padre.nombre}{padre.telefono ? ` · ${padre.telefono}` : ''}</option>)}
						</SelectField>
						<TextField label="Parentesco (opcional)" value={form.parentesco} maxLength={30} list="parentescos" autoComplete="off"
							error={errors.parentesco} onChange={event => setForm({ ...form, parentesco: event.target.value })} />
						<datalist id="parentescos">{PARENTESCOS.map(item => <option key={item} value={item} />)}</datalist>
						<button type="submit" className="button button--secondary" disabled={busy || !available.length}>{busy ? 'Asignando…' : 'Asignar'}</button>
					</>
				)}
				{message && <p className="form__error" role="alert">{message}</p>}
			</form>
		</section>
	);
}

function CredencialCard({ alumno }) {
	const { download, busy, error } = useDownload();
	return (
		<section className="card" aria-labelledby="credencial-title">
			<h2 className="card__title" id="credencial-title">Credencial</h2>
			<div className="button-row">
				<a className="button button--secondary button--small" href={toHash('credenciales', alumno.id)}>Ver QR e historial</a>
				<button type="button" className="button button--secondary button--small" disabled={busy}
					onClick={() => download(() => descargarCredencialPdf(alumno.id), `credencial-${alumno.id}.pdf`)}>
					<DownloadIcon />{busy ? 'Preparando…' : 'Descargar PDF'}
				</button>
			</div>
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}
