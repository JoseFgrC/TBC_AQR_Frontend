import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
	createCiclo, createMateria, descargarCalificacionesCsv, descargarCalificacionesPdf, getBoleta, getCaptura, getReporteCalificaciones, listGrupos,
	getHistorialCalificaciones, guardarCalificaciones, listAllAlumnos, listCiclos, listMaterias, setPeriodoAbierto, updateMateria,
} from '../api/endpoints.js';
import { useConfirm } from '../components/Dialog.jsx';
import { SelectField, Switch, TextField } from '../components/Field.jsx';
import { DownloadIcon, PlusIcon } from '../components/icons.jsx';
import { describeApiError, fieldErrors } from '../lib/apiErrors.js';
import {
	aplicarCambios, cellKey, describeCambio, describePeriodo, estadoMateria, formatCalificacion, gridChanges, gridErrors, gridFrom,
	alumnosParaBoleta, materiasVisibles, MAX_LOTE, nombreReporteCalificaciones, resumenAlumno, SUMA_APROBATORIA, validateCiclo, validateMateria,
} from '../lib/calificaciones.js';
import { formatDateTime } from '../lib/format.js';
import { etiquetaGrupo, isActivo, nombreDe, opcionesGrupo } from '../lib/grupos.js';
import { toHash } from '../lib/route.js';
import { navigate, setLeaveGuard } from '../lib/useHashRoute.js';
import { listaPendiente, useAsync } from '../lib/useAsync.js';
import { usePanel } from './context.js';
import PanelPage, { LoadError, Loading } from './PanelPage.jsx';
import { useDownload } from './useDownload.js';

const TABS = [
	{ id: 'captura', label: 'Captura' },
	{ id: 'boletas', label: 'Boletas' },
	{ id: 'materias', label: 'Materias y ciclos' },
];

const DESCARTAR = {
	title: '¿Descartar los cambios sin guardar?',
	message: 'Las calificaciones que escribiste y no guardaste se perderán.',
	confirmLabel: 'Descartar',
	danger: true,
};

export default function Calificaciones({ params }) {
	const tab = TABS.some(item => item.id === params[0]) ? params[0] : 'captura';
	const materias = useAsync(listMaterias, []);
	const ciclos = useAsync(listCiclos, []);
	const alumnos = useAsync(listAllAlumnos, []);
	const grupos = useAsync(listGrupos, []);
	const confirm = useConfirm();
	// La captura avisa aquí si tiene cambios sin guardar, para preguntar antes de salir por cualquier
	// enlace (pestañas, "← Inicio", menú) o con el "atrás" del celular.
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

	const error = materias.error || ciclos.error || alumnos.error || grupos.error;
	const retry = () => [materias, ciclos, alumnos, grupos].filter(item => item.error).forEach(item => item.reload());
	const ready = materias.data && ciclos.data && grupos.data;

	return (
		<PanelPage title="Calificaciones" wide>
			<nav className="segmented segmented--tabs" aria-label="Vista">
				{TABS.map(({ id, label }) => {
					const href = toHash('calificaciones', id);
					return (
						<a key={id} href={href} className="segmented__option" aria-current={tab === id ? 'page' : undefined}>{label}</a>
					);
				})}
			</nav>
			{error && <LoadError message={describeApiError(error)} onRetry={retry} />}
			{!ready && !error && <Loading />}
			{ready && tab === 'captura' && <Captura materias={materias.data} ciclos={ciclos.data} grupos={grupos.data} dirtyRef={dirty} />}
			{ready && tab === 'boletas' && <Boletas ciclos={ciclos.data} grupos={grupos.data} alumnos={alumnos.data} alumnosError={alumnos.error} />}
			{ready && tab === 'materias' && (
				<Administrar materias={materias.data} ciclos={ciclos.data} grupos={grupos.data}
					onMaterias={materias.setData} onCiclos={ciclos.setData} />
			)}
		</PanelPage>
	);
}

// La selección de cada pestaña se conserva al ir y volver entre secciones.
const saved = { captura: { idCiclo: '', idPeriodo: '', idGrupo: '' }, boletas: { idCiclo: '', idGrupo: '', alumnoId: '' } };

const cicloDe = (ciclos, idCiclo) => ciclos.find(ciclo => String(ciclo.id) === String(idCiclo));

// Grupos con alguna materia activa asignada: los únicos que se pueden capturar.
// Los desactivados también (al final), para consultar y descargar su historial.
const gruposConMaterias = (grupos, materias) => opcionesGrupo(grupos, null, { conInactivos: true })
	.filter(grupo => materias.some(materia => Number(materia.activo) && materia.grupos.some(item => item.id === grupo.id)));

// Si lo guardado ya no existe, el ciclo más reciente, su primer parcial abierto y el primer grupo.
const seleccionInicial = (ciclos, grupos) => {
	const ciclo = cicloDe(ciclos, saved.captura.idCiclo) ?? ciclos[0];
	const periodo = ciclo?.periodos.find(p => String(p.id) === String(saved.captura.idPeriodo))
		?? ciclo?.periodos.find(p => Number(p.abierto)) ?? ciclo?.periodos[0];
	const idGrupo = grupos.some(grupo => String(grupo.id) === String(saved.captura.idGrupo)) ? String(saved.captura.idGrupo) : String(grupos[0]?.id ?? '');
	return { idCiclo: ciclo ? String(ciclo.id) : '', idPeriodo: periodo ? String(periodo.id) : '', idGrupo };
};

// ---------- Captura ----------
function Captura({ materias, ciclos, grupos: catalogo, dirtyRef }) {
	const confirm = useConfirm();
	const grupos = gruposConMaterias(catalogo, materias);
	const [sel, setSel] = useState(() => seleccionInicial(ciclos, grupos));
	// Cuenta los guardados: vuelve a montar la tabla con lo guardado como nuevo punto de partida.
	const [guardados, setGuardados] = useState(0);
	const ciclo = cicloDe(ciclos, sel.idCiclo);
	const listo = Boolean(sel.idGrupo && sel.idPeriodo);
	const captura = useAsync(() => (listo ? getCaptura({ idGrupo: sel.idGrupo, idPeriodo: sel.idPeriodo }) : Promise.resolve(null)),
		[sel.idGrupo, sel.idPeriodo]);
	// Promedio y estado de cada alumno en el ciclo (lo guardado); se vuelve a pedir después de guardar.
	const reporte = useAsync(() => (sel.idGrupo && sel.idCiclo ? getReporteCalificaciones({ idGrupo: sel.idGrupo, idCiclo: sel.idCiclo }) : Promise.resolve(null)),
		[sel.idGrupo, sel.idCiclo, guardados]);

	useEffect(() => () => { dirtyRef.current = false; }, [dirtyRef]);

	// Sin ciclo o sin grupos con materias no hay nada que capturar (se configuran en Grupos y en Materias y ciclos).
	if (!ciclos.length || !grupos.length) return null;

	const change = async patch => {
		if (dirtyRef.current && !(await confirm(DESCARTAR))) return;
		dirtyRef.current = false;
		let next = { ...sel, ...patch };
		if (patch.idCiclo) {
			const nuevo = cicloDe(ciclos, patch.idCiclo);
			const periodo = nuevo?.periodos.find(p => Number(p.abierto)) ?? nuevo?.periodos[0];
			next = { ...next, idPeriodo: periodo ? String(periodo.id) : '' };
		}
		saved.captura = next;
		setSel(next);
	};

	return (
		<>
			<form className="card filters" onSubmit={event => event.preventDefault()} aria-label="Qué capturar">
				{/* El flujo es una secuencia: 1. ciclo, 2. parcial, 3. grupo y 4. la captura de abajo. */}
				<SelectField label="1. Ciclo" value={sel.idCiclo} onChange={event => change({ idCiclo: event.target.value })}>
					{ciclos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
				</SelectField>
				<SelectField label="2. Parcial" value={sel.idPeriodo} onChange={event => change({ idPeriodo: event.target.value })}>
					{(ciclo?.periodos || []).map(p => <option key={p.id} value={p.id}>{p.nombre}{Number(p.abierto) ? '' : ' (cerrado)'}</option>)}
				</SelectField>
				<SelectField label="3. Grupo" value={sel.idGrupo} onChange={event => change({ idGrupo: event.target.value })}>
					{grupos.map(grupo => <option key={grupo.id} value={grupo.id}>{etiquetaGrupo(grupo)}</option>)}
				</SelectField>
			</form>
			{ciclo && <Descargas idGrupo={sel.idGrupo} grupo={nombreDe(grupos, sel.idGrupo)} ciclo={ciclo} />}
			{captura.error && <LoadError message={describeApiError(captura.error)} onRetry={captura.reload} />}
			{captura.loading && <Loading />}
			{/* Solo con los datos ya cargados de ESTA selección: si la tabla se montara con los del parcial
			    anterior, al llegar los nuevos quedarían como "cambios" y se guardarían en otro parcial. */}
			{captura.data && !captura.loading && (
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

// resumen: reporte del ciclo (GET /calificaciones/reporte) para el promedio y el estado; puede faltar.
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

	// Recargar o cerrar la pestaña con cambios: el navegador pregunta.
	useEffect(() => {
		if (!dirty) return undefined;
		const warn = event => { event.preventDefault(); event.returnValue = ''; };
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	}, [dirty]);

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
					4. Captura: {captura.grado}, {captura.periodo.nombre}
					<span className={`badge badge--inline ${abierto ? 'badge--ok' : ''}`}>{abierto ? 'Abierto' : 'Cerrado'}</span>
					{dirty && <span className="badge badge--inline">Sin guardar</span>}
				</h2>
				<p className="muted" id={ruleId}>De 0 a 10 con un decimal. Deja la celda vacía para quitar una calificación. El promedio y el estado usan lo ya guardado de los 3 parciales.</p>
			</div>
			{!abierto && (
				<p className="notice notice--warning">
					Este parcial está cerrado: solo se puede consultar. Para corregirlo, reábrelo en <a href={toHash('calificaciones', 'materias')}>Materias y ciclos</a>.
				</p>
			)}
			<div className="grade-table" role="region" aria-labelledby={titleId} tabIndex={0} ref={tableRef}>
				<table>
					<thead>
						<tr>
							<th scope="col" className="grade-table__name">Alumno</th>
							{materias.map(materia => <th key={materia.id} scope="col">{materia.nombre}</th>)}
							<th scope="col" className="grade-table__summary">Promedio del ciclo</th>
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

// Promedio y estado del alumno en el ciclo, con lo guardado (los cambios sin guardar no cuentan).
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

// Reporte del grupo en todo el ciclo (los 3 parciales y la suma), como en Asistencias.
function Descargas({ idGrupo, grupo, ciclo }) {
	const { download, busy, error } = useDownload();
	const [formato, setFormato] = useState(null);
	const start = key => {
		setFormato(key);
		download(() => FORMATOS[key].fetch({ idGrupo, idCiclo: ciclo.id }), nombreReporteCalificaciones({ grado: grupo, ciclo: ciclo.nombre }, key));
	};
	return (
		<div className="report-downloads">
			<p className="muted">Reporte de {grupo} en {ciclo.nombre}: los 3 parciales y la suma (aprueba con {SUMA_APROBATORIA} o más).</p>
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

// ---------- Boletas ----------
const ESTADO_PILL = { Aprobada: 'pill--green', Reprobada: 'pill--danger', Pendiente: '' };

function Boletas({ ciclos, grupos: catalogo, alumnos, alumnosError }) {
	const grupos = opcionesGrupo(catalogo, null, { conInactivos: true });
	const [sel, setSel] = useState(() => ({
		...saved.boletas,
		idCiclo: cicloDe(ciclos, saved.boletas.idCiclo) ? saved.boletas.idCiclo : String(ciclos[0]?.id ?? ''),
	}));
	const opciones = alumnosParaBoleta(alumnos, sel.idGrupo);
	const update = patch => { const next = { ...sel, ...patch }; saved.boletas = next; setSel(next); };

	if (!ciclos.length) return <p className="card muted">Todavía no hay ciclos. Créalos en <a href={toHash('calificaciones', 'materias')}>Materias y ciclos</a>.</p>;

	return (
		<>
			<form className="card filters" onSubmit={event => event.preventDefault()} aria-label="Qué boleta ver">
				<SelectField label="Ciclo" value={sel.idCiclo} onChange={event => update({ idCiclo: event.target.value })}>
					{ciclos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
				</SelectField>
				<SelectField label="Grupo" value={sel.idGrupo} onChange={event => update({ idGrupo: event.target.value, alumnoId: '' })}>
					<option value="">Todos</option>
					{grupos.map(grupo => <option key={grupo.id} value={grupo.id}>{etiquetaGrupo(grupo)}</option>)}
				</SelectField>
				<SelectField label="Alumno" value={sel.alumnoId} onChange={event => update({ alumnoId: event.target.value })} disabled={!alumnos}>
					<option value="">{alumnos ? 'Elige un alumno' : listaPendiente(alumnosError)}</option>
					{opciones.map(alumno => <option key={alumno.id} value={alumno.id}>{alumno.nombre}{alumno.grado ? ` (${alumno.grado})` : ''}{alumno.baja ? ' · baja' : ''}</option>)}
				</SelectField>
			</form>
			{sel.alumnoId ? <Boleta key={`${sel.alumnoId}|${sel.idCiclo}`} alumnoId={sel.alumnoId} idCiclo={sel.idCiclo} />
				: <p className="card muted">Elige un alumno para ver su boleta y el historial de cambios.</p>}
		</>
	);
}

function Boleta({ alumnoId, idCiclo }) {
	const boleta = useAsync(() => getBoleta(alumnoId, idCiclo), [alumnoId, idCiclo]);
	const historial = useAsync(() => getHistorialCalificaciones(alumnoId), [alumnoId]);
	const titleId = useId();

	if (boleta.error) return <LoadError message={describeApiError(boleta.error)} onRetry={boleta.reload} />;
	if (!boleta.data) return <Loading />;
	const { alumno, ciclo, materias, resumen } = boleta.data;

	return (
		<div className="stack">
			<section className="card" aria-labelledby={titleId}>
				<h2 className="card__title" id={titleId}>{alumno.nombre}{alumno.grado ? ` · ${alumno.grado}` : ''} · {ciclo.nombre}</h2>
				<ul className="pills" aria-label="Resumen">
					<li className={`pill ${resumen.aprobadas ? 'pill--green' : ''}`}>{resumen.aprobadas} aprobadas</li>
					<li className={`pill ${resumen.reprobadas ? 'pill--danger' : ''}`}>{resumen.reprobadas} reprobadas</li>
					<li className="pill">{resumen.pendientes} pendientes</li>
				</ul>
				{materias.length ? (
					<div className="grade-table grade-table--report" role="region" aria-labelledby={titleId} tabIndex={0}>
						<table>
							<thead>
								<tr>
									<th scope="col" className="grade-table__name">Materia</th>
									<th scope="col">Parcial 1</th><th scope="col">Parcial 2</th><th scope="col">Parcial 3</th>
									<th scope="col">Suma</th><th scope="col">Estado</th>
								</tr>
							</thead>
							<tbody>
								{materias.map(materia => {
									const { estado } = estadoMateria(materia.parciales);
									return (
										<tr key={materia.id}>
											<th scope="row" className="grade-table__name">{materia.nombre}</th>
											{materia.parciales.map((valor, i) => <td key={i}>{formatCalificacion(valor) || '—'}</td>)}
											<td className="grade-table__sum">{materia.suma === null ? '—' : formatCalificacion(materia.suma)}</td>
											<td><span className={`pill ${ESTADO_PILL[estado]}`}>{estado}</span></td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				) : <p className="muted">Su grupo no tiene materias asignadas.</p>}
				<p className="muted">Cada materia se aprueba con una suma de {SUMA_APROBATORIA} o más en los 3 parciales.</p>
			</section>
			<section className="card" aria-labelledby={`${titleId}-h`}>
				<h2 className="card__title" id={`${titleId}-h`}>Historial de cambios</h2>
				{historial.error && <p className="form__error" role="alert">{describeApiError(historial.error)}</p>}
				{historial.data && (historial.data.cambios.length ? (
					<ul className="list list--plain">
						{historial.data.cambios.map(cambio => (
							<li key={cambio.id} className="row row--static">
								<span className="row__text">
									<span className="row__title">{cambio.materia} · {cambio.periodo}</span>
									<span className="row__meta">
										{describeCambio(cambio)} · {cambio.ciclo} · {cambio.cambiado_por || 'Cuenta eliminada'} · {formatDateTime(cambio.cambiado_en)}
									</span>
								</span>
							</li>
						))}
					</ul>
				) : <p className="muted">Sin cambios registrados.</p>)}
			</section>
		</div>
	);
}

// ---------- Materias y ciclos ----------
function Administrar({ materias, ciclos, grupos, onMaterias, onCiclos }) {
	const [conInactivas, setConInactivas] = useState(false);
	const visibles = materiasVisibles(materias, conInactivas);
	const inactivas = materias.length - materiasVisibles(materias).length;
	return (
		<div className="columns">
			<div className="stack">
				<CiclosCard ciclos={ciclos} onCiclos={onCiclos} />
			</div>
			<div className="stack">
				<section className="card" aria-labelledby="materias-title">
					<h2 className="card__title" id="materias-title">Materias</h2>
					<p className="muted card__lead">Cada materia se captura solo en los grupos marcados.</p>
					{inactivas > 0 && (
						<label className="check">
							<input type="checkbox" checked={conInactivas} onChange={event => setConInactivas(event.target.checked)} />
							<span>Mostrar inactivas ({inactivas})</span>
						</label>
					)}
					{visibles.length ? (
						<ul className="list list--plain">
							{visibles.map(materia => (
								<MateriaRow key={materia.id} materia={materia} grupos={grupos}
									onSaved={saved => onMaterias(list => list.map(item => (item.id === saved.id ? saved : item)))} />
							))}
						</ul>
					) : <p className="muted">{materias.length ? 'Todas las materias están inactivas.' : 'Todavía no hay materias: agrega la primera abajo y márcale sus grupos.'}</p>}
				</section>
				<section className="card" aria-labelledby="nueva-materia-title">
					<h2 className="card__title" id="nueva-materia-title">Agregar materia</h2>
					<MateriaForm key={materias.length} grupos={grupos} submitLabel="Agregar materia"
						onSubmit={async data => {
							const created = await createMateria(data);
							onMaterias(list => [...list, created].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
							return `Materia "${created.nombre}" agregada.`;
						}} />
				</section>
			</div>
		</div>
	);
}

function CiclosCard({ ciclos, onCiclos }) {
	const { notify } = usePanel();
	const [nombre, setNombre] = useState('');
	const [errors, setErrors] = useState({});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');

	const submit = async event => {
		event.preventDefault();
		const local = validateCiclo({ nombre });
		setErrors(local);
		setError('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const created = await createCiclo(nombre.trim());
			onCiclos(list => [created, ...list]);
			setNombre('');
			notify(`Ciclo "${created.nombre}" creado con sus 3 parciales abiertos.`);
		} catch (err) {
			if (err.status === 401) return;
			setErrors(fieldErrors(err));
			setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	const toggle = async (ciclo, periodo, abierto) => {
		setError('');
		try {
			const updated = await setPeriodoAbierto(periodo.id, abierto);
			onCiclos(list => list.map(item => (item.id !== ciclo.id ? item : {
				...item, periodos: item.periodos.map(p => (p.id === periodo.id ? { ...p, abierto: updated.abierto } : p)),
			})));
			notify(`${periodo.nombre} de ${ciclo.nombre} ${abierto ? 'abierto: se puede capturar.' : 'cerrado: ya no se puede editar.'}`);
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		}
	};

	return (
		<section className="card" aria-labelledby="ciclos-title">
			<h2 className="card__title" id="ciclos-title">Ciclos y parciales</h2>
			<p className="muted card__lead">Un parcial cerrado ya no se puede editar hasta que lo reabras.</p>
			{ciclos.map(ciclo => (
				<fieldset key={ciclo.id} className="ciclo">
					<legend className="ciclo__title">{ciclo.nombre}</legend>
					{ciclo.periodos.map(periodo => (
						<Switch key={periodo.id} label={periodo.nombre} checked={Boolean(Number(periodo.abierto))}
							description={Number(periodo.abierto) ? 'Abierto: se puede capturar' : 'Cerrado: solo consulta'}
							onChange={value => toggle(ciclo, periodo, value)} />
					))}
				</fieldset>
			))}
			{!ciclos.length && <p className="muted">Todavía no hay ciclos.</p>}
			<form className="form form--inline-title" onSubmit={submit} noValidate>
				<TextField label="Nuevo ciclo" value={nombre} maxLength={60} placeholder="Semestre 2026-B" error={errors.nombre}
					hint="Se crea con Parcial 1, 2 y 3." onChange={event => setNombre(event.target.value)} />
				<button type="submit" className="button button--secondary button--small" disabled={busy}><PlusIcon />{busy ? 'Creando…' : 'Crear ciclo'}</button>
				{error && !errors.nombre && <p className="form__error" role="alert">{error}</p>}
			</form>
		</section>
	);
}

function MateriaRow({ materia, grupos, onSaved }) {
	const [editing, setEditing] = useState(false);
	const activa = Boolean(Number(materia.activo));
	const formId = useId();
	return (
		<li className="materia-row">
			<div className="materia-row__head">
				<span className="row__text">
					<span className="row__title">{materia.nombre}{!activa && <span className="badge">Inactiva</span>}</span>
					<span className="row__meta">{materia.grupos.length ? `Grupos: ${materia.grupos.map(grupo => grupo.nombre).join(', ')}` : 'Sin grupos asignados'}</span>
				</span>
				<button type="button" className="button button--plain" aria-expanded={editing} aria-controls={formId}
					aria-label={`${editing ? 'Cerrar' : 'Editar'} ${materia.nombre}`} onClick={() => setEditing(v => !v)}>
					{editing ? 'Cerrar' : 'Editar'}
				</button>
			</div>
			{editing && (
				<div id={formId}>
					<MateriaForm materia={materia} grupos={grupos} submitLabel="Guardar materia"
						onSubmit={async data => {
							const updated = await updateMateria(materia.id, data);
							onSaved(updated);
							setEditing(false);
							return `Materia "${updated.nombre}" guardada.`;
						}} />
				</div>
			)}
		</li>
	);
}

function MateriaForm({ materia, grupos, submitLabel, onSubmit }) {
	const { notify } = usePanel();
	// form.grupos: ids del catálogo. Se ofrecen los grupos activos y los que la materia ya tiene.
	const [form, setForm] = useState({ nombre: materia?.nombre ?? '', grupos: (materia?.grupos ?? []).map(grupo => grupo.id), activo: materia ? Boolean(Number(materia.activo)) : true });
	const [errors, setErrors] = useState({});
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const legendId = useId();
	const opciones = opcionesGrupo(grupos).concat((grupos || []).filter(grupo => !isActivo(grupo) && form.grupos.includes(grupo.id)));

	const toggleGrupo = id => setForm(current => ({
		...current, grupos: current.grupos.includes(id) ? current.grupos.filter(g => g !== id) : [...current.grupos, id],
	}));

	const submit = async event => {
		event.preventDefault();
		const local = validateMateria(form);
		setErrors(local);
		setError('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const data = { nombre: form.nombre.trim(), grupos: form.grupos, ...(materia ? { activo: form.activo } : {}) };
			const message = await onSubmit(data);
			notify(message);
			if (!materia) setForm({ nombre: '', grupos: [], activo: true });
		} catch (err) {
			if (err.status === 401) return;
			setErrors(fieldErrors(err));
			setError(err.status === 409 ? 'Ya existe una materia con ese nombre.' : describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<form className="form" onSubmit={submit} noValidate>
			<TextField label="Nombre" value={form.nombre} maxLength={100} error={errors.nombre}
				onChange={event => setForm({ ...form, nombre: event.target.value })} />
			<fieldset className="check-list" aria-describedby={opciones.length ? undefined : legendId}>
				<legend className="field__label">Grupos</legend>
				{opciones.map(grupo => (
					<label key={grupo.id} className="check">
						<input type="checkbox" checked={form.grupos.includes(grupo.id)} onChange={() => toggleGrupo(grupo.id)} />
						<span>{grupo.nombre}</span>
					</label>
				))}
				{!opciones.length && <p className="field__hint" id={legendId}>Aún no hay grupos: <a href={toHash('grupos', 'nuevo')}>crea el primero en Grupos</a>.</p>}
			</fieldset>
			{materia && (
				<Switch label="Materia activa" checked={form.activo} onChange={activo => setForm({ ...form, activo })}
					description={form.activo ? 'Aparece en la captura de sus grupos' : 'No aparece en la captura; sus calificaciones se conservan'} />
			)}
			<button type="submit" className="button button--secondary button--small" disabled={busy}>{busy ? 'Guardando…' : submitLabel}</button>
			{error && <p className="form__error" role="alert">{error}</p>}
		</form>
	);
}
