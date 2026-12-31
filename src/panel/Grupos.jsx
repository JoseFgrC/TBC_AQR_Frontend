import { useState } from 'react';
import { createGrupo, getGrupo, listGrupos, moverAlumnos, promoverGrupo, setEstadoGrupo, updateGrupo } from '../api/endpoints.js';
import Avatar from '../components/Avatar.jsx';
import { useConfirm } from '../components/Dialog.jsx';
import { SelectField, Switch } from '../components/Field.jsx';
import { ChevronIcon, PlusIcon } from '../components/icons.jsx';
import { describeApiError, fieldErrors } from '../lib/apiErrors.js';
import { avisoMovidos, filtrarGrupos, GRADOS, isActivo, opcionesGrupo, validateGrupo } from '../lib/grupos.js';
import { toHash } from '../lib/route.js';
import { useAsync } from '../lib/useAsync.js';
import { usePanel } from './context.js';
import PanelPage, { LoadError, Loading } from './PanelPage.jsx';

// Catálogo de grupos: primer paso del panel (Grupos → Alumnos → Tutores → Credenciales).
// No se borran: se desactivan (la BD impide borrar uno con alumnos o materias).
export default function Grupos({ params }) {
	const [first] = params;
	if (first === 'nuevo') return <NuevoGrupo />;
	if (/^\d+$/.test(first || '')) return <GrupoDetalle key={first} id={first} />;
	return <ListaGrupos />;
}

let savedEstado = 'activos';

const alumnosLabel = total => `${total} ${total === 1 ? 'alumno' : 'alumnos'}`;

function ListaGrupos() {
	const { data, error, loading, reload } = useAsync(listGrupos, []);
	const [estado, setEstado] = useState(savedEstado);
	const grupos = filtrarGrupos(data, { estado });

	return (
		<PanelPage title="Grupos" wide
			actions={<a className="button button--primary button--small" href={toHash('grupos', 'nuevo')}><PlusIcon />Nuevo grupo</a>}>
			<div className="card filters" role="search">
				<SelectField label="Estado" value={estado} onChange={event => { savedEstado = event.target.value; setEstado(savedEstado); }}>
					<option value="activos">Activos</option>
					<option value="inactivos">Desactivados</option>
					<option value="todos">Todos</option>
				</SelectField>
			</div>
			{error && <LoadError message={describeApiError(error)} onRetry={reload} />}
			{loading && !data && <Loading />}
			{data && (data.length ? (
				<>
					<p className="muted" aria-live="polite">{grupos.length} {grupos.length === 1 ? 'grupo' : 'grupos'}</p>
					{grupos.length ? (
						<ul className="card list">
							{grupos.map(grupo => (
								<li key={grupo.id}>
									<a className="row" href={toHash('grupos', grupo.id)}>
										<span className="row__text">
											<span className="row__title">Grupo {grupo.nombre}</span>
											<span className="row__meta">
												<span>{alumnosLabel(grupo.total_alumnos)} · {grupo.materias ? `Materias: ${grupo.materias}` : 'Sin materias'}</span>
												{!isActivo(grupo) && <span className="badge">Desactivado</span>}
											</span>
										</span>
										<span className="row__chevron"><ChevronIcon /></span>
									</a>
								</li>
							))}
						</ul>
					) : <p className="card muted">No hay grupos con ese estado.</p>}
				</>
			) : (
				<div className="card empty">
					<p className="card__title">Aún no hay grupos</p>
					<p className="muted">Crea el primero (por ejemplo, 1°A). Después podrás dar de alta a sus alumnos y asignarle materias.</p>
					<a className="button button--primary" href={toHash('grupos', 'nuevo')}><PlusIcon />Crear grupo</a>
				</div>
			))}
		</PanelPage>
	);
}

// Un grupo por grado (1° a 6°): se elige, no se escribe. Al cambiarlo se borra el error anterior.
function GrupoFields({ form, setForm, errors }) {
	return (
		<SelectField label="Grado" value={form.grado} error={errors.grado} onChange={event => setForm({ ...form, grado: event.target.value })}>
			<option value="">Elige el grado</option>
			{GRADOS.map(grado => <option key={grado} value={grado}>{grado}°</option>)}
		</SelectField>
	);
}

function NuevoGrupo() {
	const { go } = usePanel();
	const { data: grupos } = useAsync(listGrupos, []);
	const [form, setForm] = useState({ grado: '' });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);

	const submit = async event => {
		event.preventDefault();
		const local = validateGrupo(form, grupos);
		setErrors(local);
		setMessage('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const created = await createGrupo(form);
			go(toHash('grupos', created.id), `Grupo ${created.nombre} creado; ya puedes darle alumnos y materias.`);
		} catch (error) {
			if (error.status === 401) return;
			setErrors(fieldErrors(error));
			setMessage(describeApiError(error));
			setBusy(false);
		}
	};

	return (
		<PanelPage title="Nuevo grupo" back={toHash('grupos')} backLabel="Grupos">
			<form className="card form" onSubmit={submit} noValidate>
				<GrupoFields form={form} setForm={next => { setForm(next); setErrors({}); }} errors={errors} />
				{message && <p className="form__error" role="alert">{message}</p>}
				<button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Creando…' : 'Crear grupo'}</button>
			</form>
		</PanelPage>
	);
}

const loadDetalle = async id => {
	const [grupo, grupos] = await Promise.all([getGrupo(id), listGrupos()]);
	return { grupo, grupos };
};

function GrupoDetalle({ id }) {
	const { data, error, loading, reload, setData } = useAsync(() => loadDetalle(id), [id]);
	const back = toHash('grupos');
	if (!data) {
		return (
			<PanelPage title="Grupo" back={back} backLabel="Grupos">
				{error ? <LoadError message={describeApiError(error)} onRetry={error.status === 404 ? null : reload} /> : loading && <Loading />}
			</PanelPage>
		);
	}
	const { grupo, grupos } = data;
	const actualizar = cambios => setData(current => ({ ...current, grupo: { ...current.grupo, ...cambios } }));

	return (
		<PanelPage title={`Grupo ${grupo.nombre}`} eyebrow={isActivo(grupo) ? 'Grupo' : 'Grupo desactivado'} back={back} backLabel="Grupos" wide>
			<div className="columns">
				<div className="stack">
					<DatosGrupo grupo={grupo} grupos={grupos} onSaved={actualizar} />
					<EstadoGrupo grupo={grupo} onSaved={actualizar} />
					<section className="card" aria-labelledby="materias-grupo">
						<h2 className="card__title" id="materias-grupo">Materias</h2>
						{grupo.materias.length
							? <p>{grupo.materias.map(materia => materia.nombre).join(', ')}</p>
							: <p className="muted">Sin materias. Asígnalas en <a href={toHash('calificaciones', 'materias')}>Calificaciones › Materias y ciclos</a>.</p>}
					</section>
				</div>
				<AlumnosGrupo grupo={grupo} grupos={grupos} onMoved={reload} />
			</div>
		</PanelPage>
	);
}

function DatosGrupo({ grupo, grupos, onSaved }) {
	const { notify } = usePanel();
	const [form, setForm] = useState({ grado: String(grupo.grado) });
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);
	const cambio = String(form.grado) !== String(grupo.grado);

	const submit = async event => {
		event.preventDefault();
		const local = validateGrupo(form, grupos, grupo.id);
		setErrors(local);
		setMessage('');
		if (Object.keys(local).length || !cambio) return;
		setBusy(true);
		try {
			const updated = await updateGrupo(grupo.id, form);
			onSaved(updated);
			notify(`El grupo ahora se llama ${updated.nombre}; sus alumnos y materias se actualizaron.`);
		} catch (error) {
			if (error.status !== 401) { setErrors(fieldErrors(error)); setMessage(describeApiError(error)); }
		} finally {
			setBusy(false);
		}
	};

	return (
		<form className="card form" onSubmit={submit} noValidate aria-labelledby="datos-grupo">
			<h2 className="card__title" id="datos-grupo">Nombre</h2>
			<GrupoFields form={form} setForm={next => { setForm(next); setErrors({}); }} errors={errors} />
			{message && <p className="form__error" role="alert">{message}</p>}
			<button type="submit" className="button button--secondary" disabled={busy || !cambio}>{busy ? 'Guardando…' : 'Guardar nombre'}</button>
		</form>
	);
}

function EstadoGrupo({ grupo, onSaved }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const activo = isActivo(grupo);
	const conAlumnos = grupo.alumnos.filter(alumno => Number(alumno.activo)).length;

	const change = async next => {
		const ok = await confirm(next ? {
			title: `¿Reactivar el grupo ${grupo.nombre}?`,
			message: 'Vuelve a aparecer en las listas para elegir grupo.',
			confirmLabel: 'Reactivar',
		} : {
			title: `¿Desactivar el grupo ${grupo.nombre}?`,
			message: `Ya no aparecerá para elegir en Alumnos ni en Materias. ${conAlumnos ? `Sus ${alumnosLabel(conAlumnos)} siguen en el grupo: muévelos antes si cambian de grupo.` : ''} Su historial se conserva.`,
			confirmLabel: 'Desactivar',
			danger: true,
		});
		if (!ok) return;
		setBusy(true);
		setError('');
		try {
			const updated = await setEstadoGrupo(grupo.id, next);
			onSaved({ activo: updated.activo });
			notify(next ? `Grupo ${grupo.nombre} reactivado.` : `Grupo ${grupo.nombre} desactivado.`);
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby="estado-grupo">
			<h2 className="card__title" id="estado-grupo">Estado</h2>
			<Switch label={activo ? 'Activo' : 'Desactivado'} checked={activo} disabled={busy} onChange={change}
				description={activo ? 'Aparece al elegir grupo.' : 'No aparece al elegir grupo; su historial se conserva.'} />
			<p className="field__hint">Los grupos no se borran: se desactivan para conservar asistencias y calificaciones.</p>
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}

// Alumnos del grupo: elegir uno o varios y moverlos, o promover a todos (cambio de ciclo).
function AlumnosGrupo({ grupo, grupos, onMoved }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const [elegidos, setElegidos] = useState([]);
	const [destino, setDestino] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const activos = grupo.alumnos.filter(alumno => Number(alumno.activo));
	const destinos = opcionesGrupo(grupos).filter(item => item.id !== grupo.id);
	const nombreDestino = destinos.find(item => String(item.id) === destino)?.nombre;
	const toggle = id => setElegidos(current => (current.includes(id) ? current.filter(x => x !== id) : [...current, id]));

	const run = async (todos) => {
		const cuantos = todos ? activos.length : elegidos.length;
		const ok = await confirm({
			title: todos ? `¿Promover el grupo ${grupo.nombre} a ${nombreDestino}?` : `¿Mover ${alumnosLabel(cuantos)} a ${nombreDestino}?`,
			message: todos
				? `Los ${alumnosLabel(cuantos)} activos de ${grupo.nombre} pasarán a ${nombreDestino}. Sus asistencias y calificaciones se conservan, y las boletas y reportes de cada semestre los siguen mostrando en el grupo que tenían en ese semestre. Quien ya tenga calificaciones en el semestre actual las sigue capturando en ${grupo.nombre} este semestre.`
				: `Pasarán a ${nombreDestino}. Es una corrección: también cambia su grupo en el semestre actual (en Captura, Boletas y el portal). Sus calificaciones se conservan.`,
			confirmLabel: todos ? 'Promover' : 'Mover',
		});
		if (!ok) return;
		setBusy(true);
		setError('');
		try {
			const resultado = todos ? await promoverGrupo(grupo.id, destino) : await moverAlumnos(elegidos, destino);
			setElegidos([]);
			notify(avisoMovidos(resultado, nombreDestino, grupo.nombre));
			onMoved();
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="stack" aria-labelledby="alumnos-grupo">
			<h2 className="section-title" id="alumnos-grupo">Alumnos ({activos.length})</h2>
			{activos.length ? (
				<>
					<ul className="card list">
						{activos.map(alumno => (
							<li key={alumno.id} className="row row--static">
								<label className="check check--row">
									<input type="checkbox" checked={elegidos.includes(alumno.id)} onChange={() => toggle(alumno.id)} />
									<Avatar name={alumno.nombre} src={alumno.foto_url} size={36} />
									<span>{alumno.nombre}</span>
								</label>
								<a className="button button--plain button--small" href={toHash('alumnos', alumno.id)}>Ver</a>
							</li>
						))}
					</ul>
					<div className="card form">
						<SelectField label="Grupo destino" value={destino} onChange={event => setDestino(event.target.value)}
							hint={destinos.length ? undefined : 'Crea otro grupo para poder mover alumnos.'}>
							<option value="">Elige el grupo</option>
							{destinos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
						</SelectField>
						<div className="page__actions">
							<button type="button" className="button button--primary" disabled={busy || !destino || !elegidos.length} onClick={() => run(false)}>
								{elegidos.length ? `Mover ${alumnosLabel(elegidos.length)}` : 'Elige alumnos para mover'}
							</button>
							<button type="button" className="button button--secondary" disabled={busy || !destino} onClick={() => run(true)}>
								Promover todo el grupo
							</button>
						</div>
						{error && <p className="form__error" role="alert">{error}</p>}
					</div>
				</>
			) : (
				<div className="card empty">
					<p className="muted">Este grupo no tiene alumnos activos.</p>
					{isActivo(grupo) && <a className="button button--secondary" href={toHash('alumnos', 'nuevo')}><PlusIcon />Nuevo alumno</a>}
				</div>
			)}
		</section>
	);
}
