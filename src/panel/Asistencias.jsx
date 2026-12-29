import { useEffect, useState } from 'react';
import { descargarReporteCsv, descargarReportePdf, getHistorial, getReporte, getResumenDia, listAllAlumnos, listGrupos } from '../api/endpoints.js';
import { DownloadIcon } from '../components/icons.jsx';
import { SelectField, TextField } from '../components/Field.jsx';
import { etiquetaGrupo, nombreDe, opcionesGrupo } from '../lib/grupos.js';
import { describeApiError } from '../lib/apiErrors.js';
import {
	byGrupo, esRangoPorDefecto, filtrarHistorial, filtrarReporte, groupByDay, nombreReporte, parseFechas, porcentaje, rangoPorDefecto,
	resumenReporte, sortReporte, TIPOS, totalesHistorial, validateRango,
} from '../lib/asistencias.js';
import { formatDateTime, formatLongDate } from '../lib/format.js';
import { useHoy } from '../lib/useHoy.js';
import { describeRegistro, describeRegistroLinea } from '../lib/messages.js';
import { toHash } from '../lib/route.js';
import { listaPendiente, useAsync } from '../lib/useAsync.js';
import PanelPage, { LoadError, Loading } from './PanelPage.jsx';
import { useDownload } from './useDownload.js';

const TABS = [
	{ id: 'reporte', label: 'Retardos y faltas' },
	{ id: 'historial', label: 'Historial' },
];

export default function Asistencias({ params }) {
	const tab = params[0] === 'historial' ? 'historial' : 'reporte';
	const alumnos = useAsync(listAllAlumnos, []);
	// El catálogo de grupos solo es para el filtro: si no carga, el filtro queda sin opciones.
	const { data: grupos } = useAsync(listGrupos, []);
	const hoy = useHoy();
	return (
		<PanelPage title="Asistencias" wide>
			<ResumenDia hoy={hoy} />
			<nav className="segmented segmented--tabs" aria-label="Vista">
				{TABS.map(({ id, label }) => (
					<a key={id} href={toHash('asistencias', id)} className="segmented__option" aria-current={tab === id ? 'page' : undefined}>{label}</a>
				))}
			</nav>
			{alumnos.error && <LoadError message={describeApiError(alumnos.error)} onRetry={alumnos.reload} />}
			{tab === 'reporte' ? <Reporte alumnos={alumnos} grupos={grupos} hoy={hoy} /> : <Historial alumnos={alumnos} grupos={grupos} hoy={hoy} />}
		</PanelPage>
	);
}

// Resumen del día arriba de las pestañas: se actualiza al cambiar el día y con "Actualizar".
function ResumenDia({ hoy }) {
	const { data, error, loading, reload } = useAsync(() => getResumenDia(hoy), [hoy]);
	if (error) return <LoadError message={`No se pudo cargar el resumen de hoy. ${describeApiError(error)}`} onRetry={reload} />;
	if (!data) return loading ? <Loading label="Cargando el resumen de hoy…" /> : null;
	return (
		<section className="card day-summary" aria-labelledby="resumen-dia">
			<div className="day-summary__head">
				<h2 className="card__title" id="resumen-dia">Resumen de hoy <span className="muted day-summary__date">{formatLongDate(data.fecha)}</span></h2>
				<button type="button" className="button button--plain button--small" onClick={reload} disabled={loading}>{loading ? 'Actualizando…' : 'Actualizar'}</button>
			</div>
			{data.sin_clases ? (
				<p className="notice">Hoy no hay clases: {data.sin_clases}.</p>
			) : (
				<div className="stats stats--compact">
					<Stat label="Presentes" value={data.presentes} detail={`de ${plural(data.inscritos, 'alumno', 'alumnos')}`} />
					<Stat label="Retardos" value={data.retardos} tone="yellow" />
					<Stat label="Salidas anticipadas" value={data.anticipadas} tone="blue" />
					<Stat label="Sin entrada" value={data.sin_entrada} tone="orange" />
				</div>
			)}
		</section>
	);
}

// Los filtros de cada vista sobreviven al ir y volver entre secciones. null = el rango de "hoy".
const saved = { reporte: null, historial: null };
const vacios = { alumnoId: '', grupo: '', tipo: '' };
const inicial = (vista, hoy) => saved[vista] ?? { ...vacios, ...rangoPorDefecto(vista, hoy) };

// Filtros aplicados de una vista. Mientras el rango sea el de "hoy", avanza solo si cambia el día.
// "Consultar" siempre vuelve a pedir los datos aunque los filtros no cambien (vez).
const useFiltros = (vista, hoy) => {
	const [filters, setFilters] = useState(() => inicial(vista, hoy));
	const [vez, setVez] = useState(0);
	const [diaAnterior, setDiaAnterior] = useState(hoy);
	useEffect(() => {
		if (hoy === diaAnterior) return;
		if (esRangoPorDefecto(filters, vista, diaAnterior)) {
			saved[vista] = null;
			setFilters({ ...filters, ...rangoPorDefecto(vista, hoy) });
		}
		setDiaAnterior(hoy);
	}, [hoy, diaAnterior, filters, vista]);
	const apply = next => {
		saved[vista] = esRangoPorDefecto(next, vista, hoy) ? null : next;
		setFilters(next);
		setVez(n => n + 1);
	};
	return { filters, apply, vez };
};

// alumnos: el estado de useAsync de la lista (data y error). vista: 'reporte' o 'historial' (tipos).
function Filtros({ value, onApply, alumnos: { data: alumnos, error: alumnosError }, grupos, maxDays, busy, vista }) {
	const [draft, setDraft] = useState(value);
	// Si el rango avanza solo (cambió el día), el formulario lo refleja.
	useEffect(() => setDraft(value), [value]);
	const [errors, setErrors] = useState({});
	const set = key => event => setDraft({ ...draft, [key]: event.target.value });
	const opciones = (alumnos || []).filter(alumno => !draft.grupo || String(alumno.id_grupo) === String(draft.grupo));

	const submit = event => {
		event.preventDefault();
		const local = validateRango(draft, { maxDays });
		setErrors(local);
		if (!Object.keys(local).length) onApply(draft);
	};

	return (
		<form className="card filters" onSubmit={submit} noValidate role="search">
			<TextField label="Desde" type="date" value={draft.desde} max={draft.hasta || undefined} error={errors.desde} onChange={set('desde')} />
			<TextField label="Hasta" type="date" value={draft.hasta} min={draft.desde || undefined} error={errors.hasta} onChange={set('hasta')} />
			<SelectField label="Grupo" value={draft.grupo} onChange={event => setDraft({ ...draft, grupo: event.target.value, alumnoId: '' })}>
				<option value="">Todos</option>
				{opcionesGrupo(grupos, draft.grupo, { conInactivos: true }).map(grupo => <option key={grupo.id} value={grupo.id}>{etiquetaGrupo(grupo)}</option>)}
			</SelectField>
			<SelectField label="Alumno" value={draft.alumnoId} onChange={set('alumnoId')} disabled={!alumnos}>
				<option value="">{alumnos ? 'Todos' : listaPendiente(alumnosError)}</option>
				{opciones.map(alumno => <option key={alumno.id} value={alumno.id}>{alumno.nombre}{alumno.grado ? ` (${alumno.grado})` : ''}{Number(alumno.activo) === 0 ? ' · baja' : ''}</option>)}
			</SelectField>
			<SelectField label="Tipo" value={draft.tipo ?? ''} onChange={set('tipo')}>
				<option value="">Todos</option>
				{TIPOS[vista].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
			</SelectField>
			<button type="submit" className="button button--primary filters__submit" disabled={busy}>{busy ? 'Consultando…' : 'Consultar'}</button>
		</form>
	);
}

// ---------- Reporte ----------
function Reporte({ alumnos, grupos, hoy }) {
	const { filters, apply, vez } = useFiltros('reporte', hoy);
	const [sort, setSort] = useState('faltas');
	const { data, error, loading, reload } = useAsync(
		() => getReporte({ desde: filters.desde, hasta: filters.hasta, alumnoId: filters.alumnoId }),
		[filters.desde, filters.hasta, filters.alumnoId, vez],
	);
	const rows = sortReporte(filtrarReporte(byGrupo(data?.alumnos, filters.grupo), filters.tipo), sort);
	const total = resumenReporte(rows);

	return (
		<>
			<Filtros value={filters} onApply={apply} alumnos={alumnos} grupos={grupos} maxDays={366} busy={loading} vista="reporte" />
			<p className="muted">Cuenta solo días con clases, desde el alta de cada alumno y hasta su baja. Las descargas usan las fechas, el grupo y el alumno elegidos.</p>
			<Descargas filters={filters} grupos={grupos} />
			{error && <LoadError message={describeApiError(error)} onRetry={reload} />}
			{loading && !data && <Loading />}
			{data && (
				<>
					<section className="stats" aria-label="Resumen">
						<Stat label="Asistencia" value={total.porcentaje === null ? '—' : `${total.porcentaje} %`} />
						<Stat label="Faltas" value={total.faltas} detail={`${total.conFaltas} ${total.conFaltas === 1 ? 'alumno' : 'alumnos'}`} tone="orange" />
						<Stat label="Retardos" value={total.retardos} tone="yellow" />
						<Stat label="Salidas anticipadas" value={total.salidas_anticipadas} tone="blue" />
					</section>
					<div className="list-toolbar">
						<p className="muted" aria-live="polite">
							{formatLongDate(data.desde)} al {formatLongDate(data.hasta)} · {rows.length} {rows.length === 1 ? 'alumno' : 'alumnos'}
						</p>
						<SelectField label="Ordenar por" value={sort} onChange={event => setSort(event.target.value)} className="list-toolbar__sort">
							<option value="faltas">Más faltas</option>
							<option value="retardos">Más retardos</option>
							<option value="nombre">Nombre</option>
							<option value="grado">Grupo</option>
						</SelectField>
					</div>
					{rows.length ? (
						<ul className="card list">
							{rows.map(alumno => <ReporteRow key={alumno.id} alumno={alumno} />)}
						</ul>
					) : <p className="card muted">No hay alumnos con esos filtros.</p>}
				</>
			)}
		</>
	);
}

// Descarga el reporte con los filtros que se están viendo (los ya aplicados con "Consultar").
const FORMATOS = {
	pdf: { label: 'Descargar PDF', busy: 'Preparando PDF…', fetch: descargarReportePdf },
	csv: { label: 'Descargar Excel', busy: 'Preparando Excel…', fetch: descargarReporteCsv },
};

// grupos: catálogo, para nombrar el archivo de respaldo ("reporte-asistencia-1A-…").
export function Descargas({ filters, grupos }) {
	const { download, busy, error } = useDownload();
	const [formato, setFormato] = useState(null);
	const query = { desde: filters.desde, hasta: filters.hasta, alumnoId: filters.alumnoId, idGrupo: filters.grupo };
	const start = key => {
		setFormato(key);
		download(() => FORMATOS[key].fetch(query), nombreReporte({ ...query, grado: nombreDe(grupos, filters.grupo) }, key));
	};
	return (
		<div className="report-downloads">
			<div className="report-downloads__buttons">
				{Object.entries(FORMATOS).map(([key, item]) => (
					<button key={key} type="button" className="button button--secondary" disabled={busy} onClick={() => start(key)}>
						<DownloadIcon />{busy && formato === key ? item.busy : item.label}
					</button>
				))}
			</div>
			{error && <p className="form__error" role="alert">No se pudo descargar el reporte. {error}</p>}
		</div>
	);
}

function Stat({ label, value, detail, tone }) {
	return (
		<div className={`stat ${tone ? `stat--${tone}` : ''}`}>
			<span className="stat__label">{label}</span>
			<span className="stat__value">{value}</span>
			{detail && <span className="stat__detail">{detail}</span>}
		</div>
	);
}

const plural = (count, one, many) => `${Number(count) || 0} ${Number(count) === 1 ? one : many}`;

function ReporteRow({ alumno }) {
	const [open, setOpen] = useState(false);
	const fechas = parseFechas(alumno.fechas_falta);
	const pct = porcentaje(alumno.asistencias, alumno.dias_clase);
	const id = `faltas-${alumno.id}`;
	return (
		<li className="report-row">
			<div className="report-row__head">
				<span className="row__text">
					<a className="row__title row__link" href={toHash('alumnos', alumno.id)}>{alumno.nombre}</a>
					<span className="row__meta">
						{Number(alumno.activo) === 0 && <span className="badge">Baja{alumno.baja_en ? ` el ${formatDateTime(alumno.baja_en)}` : ''}</span>}
						{alumno.grado ? `Grupo ${alumno.grado} · ` : ''}{plural(alumno.asistencias, 'asistencia', 'asistencias')} de {plural(alumno.dias_clase, 'día', 'días')}
						{pct !== null && ` (${pct} %)`}
					</span>
				</span>
			</div>
			<ul className="pills" aria-label="Detalle">
				<li className={`pill ${Number(alumno.faltas) ? 'pill--orange' : ''}`}>{plural(alumno.faltas, 'falta', 'faltas')}</li>
				<li className={`pill ${Number(alumno.retardos) ? 'pill--yellow' : ''}`}>{plural(alumno.retardos, 'retardo', 'retardos')}</li>
				<li className={`pill ${Number(alumno.salidas_anticipadas) ? 'pill--blue' : ''}`}>{plural(alumno.salidas_anticipadas, 'salida anticipada', 'salidas anticipadas')}</li>
			</ul>
			{fechas.length > 0 && (
				<>
					<button type="button" className="button button--plain button--small report-row__toggle" aria-expanded={open} aria-controls={id}
						onClick={() => setOpen(value => !value)}>
						{open ? 'Ocultar fechas de falta' : 'Ver fechas de falta'}
					</button>
					{open && (
						<ul className="report-row__dates" id={id}>
							{fechas.map(fecha => <li key={fecha}>{formatLongDate(fecha)}</li>)}
						</ul>
					)}
				</>
			)}
		</li>
	);
}

// ---------- Historial ----------
const PAGE = 150;

function Historial({ alumnos, grupos, hoy }) {
	const { filters, apply: aplicar, vez } = useFiltros('historial', hoy);
	const [shown, setShown] = useState(PAGE);
	const { data, error, loading, reload } = useAsync(
		() => getHistorial({ desde: filters.desde, hasta: filters.hasta, alumnoId: filters.alumnoId }),
		[filters.desde, filters.hasta, filters.alumnoId, vez],
	);
	const apply = next => { aplicar(next); setShown(PAGE); };
	const rows = filtrarHistorial(byGrupo(data, filters.grupo), filters.tipo);
	const totales = totalesHistorial(rows);
	const days = groupByDay(rows.slice(0, shown));

	return (
		<>
			<Filtros value={filters} onApply={apply} alumnos={alumnos} grupos={grupos} busy={loading} vista="historial" />
			{error && <LoadError message={describeApiError(error)} onRetry={reload} />}
			{loading && !data && <Loading />}
			{data && (
				<>
					<p className="muted" aria-live="polite">
						{plural(totales.entradas, 'entrada', 'entradas')} ({plural(totales.retardos, 'retardo', 'retardos')})
						{' · '}{plural(totales.salidas, 'salida', 'salidas')} ({plural(totales.anticipadas, 'anticipada', 'anticipadas')})
						{' · '}{rows.length} {rows.length === 1 ? 'registro' : 'registros'}
						{filters.desde || filters.hasta ? ` del ${filters.desde ? formatDateTime(filters.desde) : 'inicio'} al ${filters.hasta ? formatDateTime(filters.hasta) : 'hoy'}` : ''}
					</p>
					{days.length ? days.map(day => (
						<section key={day.fecha} className="card" aria-labelledby={`dia-${day.fecha}`}>
							<h2 className="card__title day-title" id={`dia-${day.fecha}`}>
								<span>{formatLongDate(day.fecha)}</span>
								<span className="muted">
									{plural(day.entradas, 'entrada', 'entradas')}{day.retardos ? ` (${plural(day.retardos, 'retardo', 'retardos')})` : ''}
									{' · '}{plural(day.salidas, 'salida', 'salidas')}{day.anticipadas ? ` (${plural(day.anticipadas, 'anticipada', 'anticipadas')})` : ''}
								</span>
							</h2>
							<ul className="list list--plain">
								{day.items.map(item => (
									<li key={item.id} className="row row--static history-row">
										<span className="row__text">
											<span className="row__title">{item.alumno}{Number(item.activo) === 0 && <span className="badge badge--inline">Baja</span>}</span>
											<span className="row__meta">
												<span className={`dot dot--${describeRegistro(item).tone}`} aria-hidden="true" />
												<span>{describeRegistroLinea(item)}{item.grado ? ` · Grupo ${item.grado}` : ''}</span>
											</span>
										</span>
									</li>
								))}
							</ul>
						</section>
					)) : <p className="card muted">No hay registros con esos filtros.</p>}
					{rows.length > shown && (
						<button type="button" className="button button--secondary" onClick={() => setShown(count => count + PAGE)}>
							Mostrar más ({rows.length - shown} restantes)
						</button>
					)}
				</>
			)}
		</>
	);
}
