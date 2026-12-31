import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
	descargarCalificacionesCsv, descargarCalificacionesPdf, getCaptura, getReporteCalificaciones, guardarCalificaciones,
	listGrupos, listMaterias, listSemestres,
} from '../api/endpoints.js';
import { useConfirm } from '../components/Dialog.jsx';
import { SelectField } from '../components/Field.jsx';
import { DownloadIcon, PlusIcon } from '../components/icons.jsx';
import { describeApiError } from '../lib/apiErrors.js';
import {
	aplicarCambios, cellKey, estadoSemestre, formatCalificacion, rangoSemestre, gridChanges, gridErrors, gridFrom,
	MAX_LOTE, nombreReporteCalificaciones, resumenAlumno, semestrePorDefecto, SUMA_APROBATORIA,
} from '../lib/calificaciones.js';
import { etiquetaGrupo, nombreDe, opcionesGrupo } from '../lib/grupos.js';
import { toHash } from '../lib/route.js';
import { navigate, setLeaveGuard } from '../lib/useHashRoute.js';
import { useAsync } from '../lib/useAsync.js';
import { usePanel } from './context.js';
import PanelPage, { LoadError, Loading } from './PanelPage.jsx';
import { useBeforeUnload } from './useBeforeUnload.js';
import { useDownload } from './useDownload.js';
import Boletas from './calificaciones/Boletas.jsx';
import Materias from './calificaciones/Materias.jsx';
import NuevoSemestre from './calificaciones/NuevoSemestre.jsx';
import Semestres from './calificaciones/Semestres.jsx';

const TABS = [
	{ id: 'captura', label: 'Captura' },
	{ id: 'boletas', label: 'Boletas' },
	{ id: 'materias', label: 'Materias' },
	{ id: 'semestres', label: 'Semestres' },
];

const DESCARTAR = {
	title: '¿Descartar los cambios sin guardar?',
	message: 'Los cambios que hiciste y no guardaste se perderán.',
	confirmLabel: 'Descartar',
	danger: true,
};

// El semestre elegido arriba se conserva al ir y volver entre secciones.
const saved = { idSemestre: '', captura: { idPeriodo: '', idGrupo: '' } };

// Calificaciones por semestre: arriba el semestre (el actual por defecto) y abajo Captura, Boletas, Materias y Semestres.
export default function Calificaciones({ params }) {
	const nuevo = params[0] === 'nuevo-semestre';
	const tab = TABS.some(item => item.id === params[0]) ? params[0] : 'captura';
	const semestres = useAsync(listSemestres, []);
	const grupos = useAsync(listGrupos, []);
	const [idSemestre, setIdSemestre] = useState(saved.idSemestre);
	const lista = semestres.data || [];
	const semestre = lista.find(item => String(item.id) === String(idSemestre)) ?? semestrePorDefecto(lista);
	// Las materias llegan con el id de su semestre: hasta que coincide con el elegido no se muestra nada (si no, Captura
	// se montaba con la lista vacía de antes de conocer el semestre y se quedaba sin grupo).
	const materias = useAsync(() => (semestre ? listMaterias(semestre.id).then(lista => ({ id: semestre.id, lista })) : Promise.resolve(null)), [semestre?.id]);
	const materiasDelSemestre = semestre && materias.data?.id === semestre.id ? materias.data.lista : null;
	const confirm = useConfirm();
	// Captura y la cuadrícula avisan aquí si tienen cambios sin guardar, para preguntar antes de salir por
	// cualquier enlace (pestañas, "← Inicio", menú) o con el "atrás" del celular.
	const dirty = useRef(false);

	useEffect(() => {
		setLeaveGuard(target => {
			if (!dirty.current) return false;
			confirm(DESCARTAR).then(ok => {
				if (!ok) return;
				dirty.current = false;
				navigate(target);
			});
			return true;
		});
		return () => setLeaveGuard(null);
	}, [confirm]);

	const elegirSemestre = async id => {
		if (dirty.current && !(await confirm(DESCARTAR))) return;
		dirty.current = false;
		saved.idSemestre = id;
		setIdSemestre(id);
	};
	const onSemestres = useCallback(updater => (updater ? semestres.setData(updater) : semestres.reload()), [semestres]);

	const error = semestres.error || grupos.error || materias.error;
	const retry = () => [semestres, grupos, materias].filter(item => item.error).forEach(item => item.reload());
	const ready = semestres.data && grupos.data && (!lista.length || materiasDelSemestre);

	return (
		<PanelPage title="Calificaciones" wide>
			{error && <LoadError message={describeApiError(error)} onRetry={retry} />}
			{!ready && !error && <Loading />}
			{ready && (nuevo || !lista.length) && (
				nuevo ? (
					<NuevoSemestre semestres={lista} origen={semestre} materiasOrigen={materiasDelSemestre ?? []}
						onCancelar={() => navigate(toHash('calificaciones'))}
						onCreado={(creado, { copiado }) => {
							saved.idSemestre = String(creado.id);
							setIdSemestre(String(creado.id));
							semestres.reload();
							navigate(toHash('calificaciones', copiado ? 'captura' : 'materias'));
						}} />
				) : (
					<section className="card portal-empty">
						<p className="portal-empty__title">Empieza creando el semestre</p>
						<p className="muted">Cada semestre tiene sus 3 parciales y sus materias por grupo.</p>
						<a className="button button--primary" href={toHash('calificaciones', 'nuevo-semestre')}><PlusIcon />Nuevo semestre</a>
					</section>
				)
			)}
			{ready && !nuevo && semestre && (
				<>
					<SemestreBar semestre={semestre} semestres={lista} onElegir={elegirSemestre} />
					<nav className="segmented segmented--tabs" aria-label="Vista">
						{TABS.map(({ id, label }) => (
							<a key={id} href={toHash('calificaciones', id)} className="segmented__option" aria-current={tab === id ? 'page' : undefined}>{label}</a>
						))}
					</nav>
					{tab === 'captura' && <Captura key={semestre.id} semestre={semestre} materias={materiasDelSemestre} grupos={grupos.data} dirtyRef={dirty} />}
					{tab === 'boletas' && <Boletas semestre={semestre} grupos={grupos.data} alumnoId={params[1]} />}
					{tab === 'materias' && <Materias semestre={semestre} materias={materiasDelSemestre} grupos={grupos.data} onCambio={materias.reload} dirtyRef={dirty} />}
					{tab === 'semestres' && <Semestres semestres={lista} onSemestres={onSemestres} />}
				</>
			)}
		</PanelPage>
	);
}

// Arriba de todo: qué semestre se está viendo, con un selector para cambiarlo y el botón de "Nuevo semestre".
function SemestreBar({ semestre, semestres, onElegir }) {
	const estado = estadoSemestre(semestre.estado);
	return (
		<section className="card semestre-bar" aria-label="Semestre">
			<div className="semestre-bar__info">
				<p className="semestre-bar__nombre">{semestre.nombre}<span className={`badge badge--inline badge--${estado.tone}`}>{estado.label}</span></p>
				<p className="muted">{rangoSemestre(semestre)}</p>
			</div>
			<div className="semestre-bar__acciones">
				{semestres.length > 1 && (
					<SelectField label="Cambiar semestre" className="semestre-bar__select" value={semestre.id} onChange={event => onElegir(event.target.value)}>
						{semestres.map(item => <option key={item.id} value={item.id}>{item.nombre} ({estadoSemestre(item.estado).label.toLowerCase()})</option>)}
					</SelectField>
				)}
				<a className="button button--secondary" href={toHash('calificaciones', 'nuevo-semestre')}><PlusIcon />Nuevo semestre</a>
			</div>
		</section>
	);
}

// Pasos que guían a la primera captura: materias, asignación y captura.
function Pasos({ materias }) {
	const hayMaterias = materias.some(materia => Number(materia.activo));
	const hayAsignacion = materias.some(materia => Number(materia.activo) && materia.grupos.length);
	const pasos = [
		{ hecho: hayMaterias, texto: 'Primero agrega materias' },
		{ hecho: hayAsignacion, texto: 'Asígnalas a tus grupos' },
		{ hecho: false, texto: 'Captura calificaciones' },
	];
	return (
		<section className="card pasos" aria-label="Para empezar a capturar">
			<ol className="pasos__lista">
				{pasos.map((paso, i) => (
					<li key={paso.texto} data-hecho={paso.hecho || undefined}>
						<span className="wizard__num" aria-hidden="true">{paso.hecho ? '✓' : i + 1}</span>
						<span>{paso.texto}{paso.hecho ? <span className="visually-hidden"> (listo)</span> : ''}</span>
					</li>
				))}
			</ol>
			<a className="button button--primary" href={toHash('calificaciones', 'materias')}>Ir a Materias</a>
		</section>
	);
}

// Grupos con alguna materia activa asignada en el semestre: los únicos que se pueden capturar.
// Los desactivados también (al final), para consultar y descargar su historial.
const gruposConMaterias = (grupos, materias) => opcionesGrupo(grupos, null, { conInactivos: true })
	.filter(grupo => materias.some(materia => Number(materia.activo) && materia.grupos.some(item => item.id === grupo.id)));

// Lo elegido (o lo guardado) si sigue existiendo; si no, el primer parcial abierto y el primer grupo.
const seleccionInicial = (semestre, grupos, actual = saved.captura) => {
	const periodo = semestre.periodos.find(p => String(p.id) === String(actual.idPeriodo))
		?? semestre.periodos.find(p => Number(p.abierto)) ?? semestre.periodos[0];
	const idGrupo = grupos.some(grupo => String(grupo.id) === String(actual.idGrupo)) ? String(actual.idGrupo) : String(grupos[0]?.id ?? '');
	return { idPeriodo: periodo ? String(periodo.id) : '', idGrupo };
};

// ---------- Captura ----------
function Captura({ semestre, materias, grupos: catalogo, dirtyRef }) {
	const confirm = useConfirm();
	const grupos = gruposConMaterias(catalogo, materias);
	const [elegido, setSel] = useState(() => seleccionInicial(semestre, grupos));
	// Si lo elegido ya no está en la lista (p. ej. cambió la asignación), se usa el primero: nunca un grupo vacío.
	const sel = seleccionInicial(semestre, grupos, elegido);
	// Cuenta los guardados: vuelve a montar la tabla con lo guardado como nuevo punto de partida.
	const [guardados, setGuardados] = useState(0);
	const listo = Boolean(sel.idGrupo && sel.idPeriodo);
	const captura = useAsync(() => (listo ? getCaptura({ idGrupo: sel.idGrupo, idPeriodo: sel.idPeriodo }) : Promise.resolve(null)),
		[sel.idGrupo, sel.idPeriodo]);
	// Promedio y estado de cada alumno en el semestre (lo guardado); se vuelve a pedir después de guardar.
	const reporte = useAsync(() => (sel.idGrupo ? getReporteCalificaciones({ idGrupo: sel.idGrupo, idSemestre: semestre.id }) : Promise.resolve(null)),
		[sel.idGrupo, semestre.id, guardados]);

	useEffect(() => () => { dirtyRef.current = false; }, [dirtyRef]);

	// Sin grupos con materias en este semestre no hay nada que capturar: se guía paso a paso.
	if (!grupos.length) return <Pasos materias={materias} />;

	const change = async patch => {
		if (dirtyRef.current && !(await confirm(DESCARTAR))) return;
		dirtyRef.current = false;
		const next = { ...sel, ...patch };
		saved.captura = next;
		setSel(next);
	};

	return (
		<>
			<form className="card filters" onSubmit={event => event.preventDefault()} aria-label="Qué capturar">
				{/* El flujo es una secuencia: 1. parcial, 2. grupo y 3. la captura de abajo. */}
				<SelectField label="1. Parcial" value={sel.idPeriodo} onChange={event => change({ idPeriodo: event.target.value })}>
					{semestre.periodos.map(p => <option key={p.id} value={p.id}>{p.nombre}{Number(p.abierto) ? '' : ' (cerrado)'}</option>)}
				</SelectField>
				<SelectField label="2. Grupo" value={sel.idGrupo} onChange={event => change({ idGrupo: event.target.value })}>
					{grupos.map(grupo => <option key={grupo.id} value={grupo.id}>{etiquetaGrupo(grupo)}</option>)}
				</SelectField>
			</form>
			<Descargas idGrupo={sel.idGrupo} grupo={nombreDe(grupos, sel.idGrupo)} semestre={semestre} />
			{captura.error && <LoadError message={describeApiError(captura.error)} onRetry={captura.reload} />}
			{captura.loading && <Loading />}
			{/* Solo con los datos ya cargados de ESTA selección: si la tabla se montara con los del parcial
			    anterior, al llegar los nuevos quedarían como "cambios" y se guardarían en otro parcial. */}
			{reporte.error && (
				<p className="notice notice--warning" role="alert">
					No se pudo calcular el promedio ni el estado de cada alumno. {describeApiError(reporte.error)}{' '}
					<button type="button" className="button button--plain button--small" onClick={reporte.reload}>Reintentar</button>
				</p>
			)}
			{/* Con error tampoco: useAsync conserva los datos anteriores y la tabla de otro parcial quedaría editable. */}
			{captura.data && !captura.loading && !captura.error && (
				<Tabla key={`${captura.data.id_grupo}|${captura.data.periodo.id}|${guardados}`} captura={captura.data} resumen={reporte.data}
					onDirty={value => { dirtyRef.current = value; }}
					onSaved={aplicados => {
						// Sin volver a pedir la tabla: no parpadea ni pierde el desplazamiento en una tabla larga.
						captura.setData(current => ({ ...current, calificaciones: aplicarCambios(current.calificaciones, aplicados) }));
						setGuardados(n => n + 1);
					}} />
			)}
		</>
	);
}

// resumen: reporte del semestre (GET /calificaciones/reporte) para el promedio y el estado; puede faltar.
function Tabla({ captura, resumen, onDirty, onSaved }) {
	const { notify } = usePanel();
	const original = useMemo(() => gridFrom(captura), [captura]);
	const [draft, setDraft] = useState(original);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const tableRef = useRef(null);
	const titleId = useId();
	const ruleId = useId();
	const abierto = Boolean(Number(captura.periodo.abierto));
	const errores = gridErrors(draft);
	const cambios = gridChanges(original, draft);
	const conErrores = Object.keys(errores).length;
	const dirty = cambios.length > 0;
	const porAlumno = new Map((resumen?.alumnos || []).map(alumno => [alumno.id, resumenAlumno(alumno.materias)]));

	useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
	useBeforeUnload(dirty);

	const { alumnos, materias } = captura;
	if (!alumnos.length || !materias.length) {
		return (
			<p className="card muted">
				{!alumnos.length ? `No hay alumnos activos en el grupo ${captura.grado}.` : `El grupo ${captura.grado} no tiene materias activas.`}
			</p>
		);
	}

	// Enter baja a la misma materia del siguiente alumno; Mayús+Enter sube (como en una hoja de cálculo).
	const moveFocus = (event, row, col) => {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		const next = tableRef.current?.querySelector(`[data-row="${row + (event.shiftKey ? -1 : 1)}"][data-col="${col}"]`);
		next?.focus();
		next?.select();
	};

	const save = async () => {
		setError('');
		if (conErrores) { setError('Corrige las celdas marcadas en rojo antes de guardar.'); return; }
		if (cambios.length > MAX_LOTE) { setError(`Son ${cambios.length} cambios; guarda como máximo ${MAX_LOTE} a la vez.`); return; }
		setBusy(true);
		try {
			const { cambios: guardados } = await guardarCalificaciones(captura.periodo.id, cambios);
			onDirty(false);
			notify(guardados === 1 ? 'Se guardó 1 cambio.' : `Se guardaron ${guardados} cambios.`);
			onSaved(cambios);
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
			setBusy(false);
		}
	};

	return (
		<section className="stack" aria-labelledby={titleId}>
			<div className="list-toolbar">
				<h2 className="section-title" id={titleId}>
					3. Captura: {captura.grado}, {captura.periodo.nombre}
					<span className={`badge badge--inline ${abierto ? 'badge--ok' : ''}`}>{abierto ? 'Abierto' : 'Cerrado'}</span>
					{dirty && <span className="badge badge--inline">Sin guardar</span>}
				</h2>
				<p className="muted" id={ruleId}>De 0 a 10 con un decimal. Deja la celda vacía para quitar una calificación. El promedio y el estado usan lo ya guardado de los 3 parciales.</p>
			</div>
			{!abierto && (
				<p className="notice notice--warning">
					Este parcial está cerrado: solo se puede consultar. Para corregirlo, reábrelo en <a href={toHash('calificaciones', 'semestres')}>Semestres</a>.
				</p>
			)}
			<div className="grade-table" role="region" aria-labelledby={titleId} tabIndex={0} ref={tableRef}>
				<table>
					<thead>
						<tr>
							<th scope="col" className="grade-table__name">Alumno</th>
							{materias.map(materia => <th key={materia.id} scope="col">{materia.nombre}</th>)}
							<th scope="col" className="grade-table__summary">Promedio del semestre</th>
							<th scope="col" className="grade-table__summary">Estado</th>
						</tr>
					</thead>
					<tbody>
						{alumnos.map((alumno, row) => (
							<tr key={alumno.id}>
								<th scope="row" className="grade-table__name">{alumno.nombre}</th>
								{materias.map((materia, col) => {
									const key = cellKey(alumno.id, materia.id);
									const invalid = Boolean(errores[key]);
									const changed = !invalid && cambios.some(c => cellKey(c.id_alumno, c.id_materia) === key);
									return (
										<td key={materia.id}>
											<input
												className={`grade-cell ${invalid ? 'is-invalid' : ''} ${changed ? 'is-changed' : ''}`}
												value={draft[key]}
												onChange={event => setDraft(current => ({ ...current, [key]: event.target.value }))}
												onKeyDown={event => moveFocus(event, row, col)}
												onFocus={event => event.target.select()}
												readOnly={!abierto || busy}
												inputMode="decimal"
												autoComplete="off"
												maxLength={4}
												data-row={row}
												data-col={col}
												aria-label={`${materia.nombre}, ${alumno.nombre}`}
												aria-invalid={invalid || undefined}
												aria-describedby={ruleId}
												title={errores[key] || undefined}
											/>
										</td>
									);
								})}
								<ResumenCeldas resumen={porAlumno.get(alumno.id)} />
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{abierto && (
				<div className="save-bar">
					<p className="save-bar__status" role="status">
						{conErrores ? `${conErrores} ${conErrores === 1 ? 'celda no es válida' : 'celdas no son válidas'}`
							: dirty ? `${cambios.length} ${cambios.length === 1 ? 'cambio sin guardar' : 'cambios sin guardar'}` : 'Todo guardado'}
					</p>
					<button type="button" className="button button--primary save-bar__button" disabled={busy || !dirty || conErrores > 0} onClick={save}>
						{busy ? 'Guardando…' : 'Guardar cambios'}
					</button>
				</div>
			)}
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}

const TONO_ESTADO = { Aprobado: 'ok', Reprobado: 'danger', Pendiente: 'muted' };

// Promedio y estado del alumno en el semestre, con lo guardado (los cambios sin guardar no cuentan).
function ResumenCeldas({ resumen }) {
	if (!resumen) return <><td className="grade-table__summary">—</td><td className="grade-table__summary">—</td></>;
	return (
		<>
			<td className="grade-table__summary">{resumen.promedio === null ? '—' : formatCalificacion(resumen.promedio)}</td>
			<td className="grade-table__summary"><span className={`badge badge--${TONO_ESTADO[resumen.estado]}`}>{resumen.estado}</span></td>
		</>
	);
}

const FORMATOS = {
	pdf: { label: 'Descargar PDF', busy: 'Preparando PDF…', fetch: descargarCalificacionesPdf },
	csv: { label: 'Descargar Excel', busy: 'Preparando Excel…', fetch: descargarCalificacionesCsv },
};

// Reporte del grupo en todo el semestre (los 3 parciales y la suma), como en Asistencias.
function Descargas({ idGrupo, grupo, semestre }) {
	const { download, busy, error } = useDownload();
	const [formato, setFormato] = useState(null);
	const start = key => {
		setFormato(key);
		download(() => FORMATOS[key].fetch({ idGrupo, idSemestre: semestre.id }), nombreReporteCalificaciones({ grado: grupo, semestre: semestre.nombre }, key));
	};
	return (
		<div className="report-downloads">
			<p className="muted">Reporte de {grupo} en {semestre.nombre}: los 3 parciales y la suma (aprueba con {SUMA_APROBATORIA} o más).</p>
			<div className="report-downloads__buttons">
				{Object.entries(FORMATOS).map(([key, item]) => (
					<button key={key} type="button" className="button button--secondary" disabled={busy || !idGrupo} onClick={() => start(key)}>
						<DownloadIcon />{busy && formato === key ? item.busy : item.label}
					</button>
				))}
			</div>
			{error && <p className="form__error" role="alert">No se pudo descargar el reporte. {error}</p>}
		</div>
	);
}

