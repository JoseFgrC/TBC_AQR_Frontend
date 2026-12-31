import { useId, useState } from 'react';
import {
	descargarBoletaAlumno, descargarBoletasGrupo, descargarCalificacionesCsv, getBoleta, getHistorialCalificaciones, getReporteCalificaciones,
} from '../../api/endpoints.js';
import Avatar from '../../components/Avatar.jsx';
import BoletaMaterias from '../../components/BoletaMaterias.jsx';
import { SelectField, Switch, TextField } from '../../components/Field.jsx';
import { BackIcon, DownloadIcon } from '../../components/icons.jsx';
import { describeApiError } from '../../lib/apiErrors.js';
import { chipsAlumno, describeCambio, FILTROS_BOLETAS, filtrarBoletas, formatCalificacion, limpiarNombre, nombreReporteCalificaciones } from '../../lib/calificaciones.js';
import { formatDateTime } from '../../lib/format.js';
import { etiquetaGrupo, nombreDe, opcionesGrupo } from '../../lib/grupos.js';
import { toHash } from '../../lib/route.js';
import { useAsync } from '../../lib/useAsync.js';
import { LoadError, Loading } from '../PanelPage.jsx';
import { useDownload } from '../useDownload.js';

// Promedio con un decimal; "—" sin calificaciones.
const promedioTexto = value => (value === null ? '—' : formatCalificacion(value));

// La selección se conserva al ir y volver de una boleta.
const saved = { idGrupo: '', estado: 'todos', q: '', bajas: false };

// Boletas de un grupo en el semestre elegido arriba: resumen, filtros y tarjetas; al tocar una, su boleta.
export default function Boletas({ semestre, grupos: catalogo, alumnoId }) {
	const grupos = opcionesGrupo(catalogo, null, { conInactivos: true });
	const [sel, setSel] = useState(() => ({ ...saved, idGrupo: grupos.some(g => String(g.id) === String(saved.idGrupo)) ? saved.idGrupo : String(grupos[0]?.id ?? '') }));
	const update = patch => { const next = { ...sel, ...patch }; Object.assign(saved, next); setSel(next); };

	if (alumnoId) return <BoletaAlumno alumnoId={alumnoId} semestre={semestre} />;
	if (!grupos.length) return <p className="card muted">Aún no hay grupos. <a href={toHash('grupos', 'nuevo')}>Crea el primero en Grupos</a>.</p>;

	return (
		<>
			<div className="card filters" role="search">
				<SelectField label="Grupo" value={sel.idGrupo} onChange={event => update({ idGrupo: event.target.value })}>
					{grupos.map(grupo => <option key={grupo.id} value={grupo.id}>{etiquetaGrupo(grupo)}</option>)}
				</SelectField>
				<TextField label="Buscar alumno" type="search" value={sel.q} onChange={event => update({ q: event.target.value })} autoComplete="off" placeholder="Nombre" />
				<div className="filters__search">
					<Switch label="Incluir dados de baja" checked={sel.bajas} onChange={bajas => update({ bajas })} />
				</div>
			</div>
			<div className="segmented segmented--cuatro" role="radiogroup" aria-label="Mostrar alumnos">
				{FILTROS_BOLETAS.map(({ id, label }) => (
					<button key={id} type="button" role="radio" aria-checked={sel.estado === id} className="segmented__option" onClick={() => update({ estado: id })}>{label}</button>
				))}
			</div>
			<Grupo key={`${sel.idGrupo}|${semestre.id}|${sel.bajas}`} semestre={semestre} idGrupo={sel.idGrupo}
				grupo={nombreDe(grupos, sel.idGrupo)} estado={sel.estado} q={sel.q} bajas={sel.bajas} />
		</>
	);
}

function Grupo({ semestre, idGrupo, grupo, estado, q, bajas }) {
	const reporte = useAsync(() => getReporteCalificaciones({ idGrupo, idSemestre: semestre.id, bajas }), [idGrupo, semestre.id, bajas]);
	const { download, busy, error } = useDownload();
	const [formato, setFormato] = useState(null);
	const titleId = useId();

	if (reporte.error) return <LoadError message={describeApiError(reporte.error)} onRetry={reporte.reload} />;
	if (!reporte.data) return <Loading />;
	const { resumen, alumnos } = reporte.data;
	const visibles = filtrarBoletas(alumnos, estado, q);
	const filtros = { idGrupo, idSemestre: semestre.id, estado, q, bajas };
	const descargar = (key, fetch, extension, prefijo) => {
		setFormato(key);
		download(() => fetch(filtros), nombreReporteCalificaciones({ grado: grupo, semestre: semestre.nombre }, extension, prefijo));
	};

	return (
		<>
			<section className="card resumen-grupo" aria-labelledby={titleId}>
				<h2 className="card__title" id={titleId}>{grupo} en {semestre.nombre}</h2>
				<dl className="resumen-grupo__datos">
					<div><dt>Promedio del grupo</dt><dd>{promedioTexto(resumen.promedio)}</dd></div>
					<div><dt>Todo aprobado</dt><dd>{resumen.todo_aprobado}</dd></div>
					<div><dt>Con reprobadas</dt><dd>{resumen.con_reprobadas}</dd></div>
					<div><dt>Con pendientes</dt><dd>{resumen.con_pendientes}</dd></div>
				</dl>
				<div className="report-downloads__buttons">
					<button type="button" className="button button--secondary" disabled={busy || !visibles.length}
						onClick={() => descargar('pdf', descargarBoletasGrupo, 'pdf', 'boletas')}>
						<DownloadIcon />{busy && formato === 'pdf' ? 'Preparando PDF…' : 'Boletas del grupo (PDF)'}
					</button>
					<button type="button" className="button button--secondary" disabled={busy || !visibles.length}
						onClick={() => descargar('csv', descargarCalificacionesCsv, 'csv')}>
						<DownloadIcon />{busy && formato === 'csv' ? 'Preparando Excel…' : 'Excel'}
					</button>
				</div>
				<p className="muted">Las descargas incluyen solo a los {visibles.length} {visibles.length === 1 ? 'alumno que se muestra' : 'alumnos que se muestran'}.</p>
				{error && <p className="form__error" role="alert">No se pudo descargar. {error}</p>}
			</section>

			{!alumnos.length ? (
				<p className="card muted">No hay alumnos en {grupo}.</p>
			) : !visibles.length ? (
				<p className="card muted" role="status">Ningún alumno coincide con los filtros.</p>
			) : (
				<ul className="boletas" aria-label={`Alumnos de ${grupo}`}>
					{visibles.map(alumno => (
						<li key={alumno.id}>
							<a className="card boleta-card" href={toHash('calificaciones', 'boletas', alumno.id)}>
								<Avatar name={alumno.nombre} src={alumno.foto_url} size={48} />
								<span className="boleta-card__texto">
									<span className="boleta-card__nombre">{alumno.nombre}{alumno.baja && <span className="badge badge--inline">Baja</span>}</span>
									<span className="boleta-card__chips">
										{chipsAlumno(alumno).map(chip => <span key={chip.label} className={`estado estado--${chip.tone}`}>{chip.label}</span>)}
									</span>
								</span>
								<span className="boleta-card__promedio" aria-label={`Promedio ${alumno.promedio === null ? 'sin calificaciones' : formatCalificacion(alumno.promedio)}`}>
									{promedioTexto(alumno.promedio)}
								</span>
							</a>
						</li>
					))}
				</ul>
			)}
		</>
	);
}

// Boleta de un alumno con el mismo diseño del portal, su PDF y el historial de cambios.
function BoletaAlumno({ alumnoId, semestre }) {
	const boleta = useAsync(() => getBoleta(alumnoId, semestre.id), [alumnoId, semestre.id]);
	const historial = useAsync(() => getHistorialCalificaciones(alumnoId), [alumnoId]);
	const { download, busy, error } = useDownload();
	const titleId = useId();

	const volver = <a className="button button--plain back-link" href={toHash('calificaciones', 'boletas')}><BackIcon />Boletas</a>;
	if (boleta.error) return <>{volver}<LoadError message={describeApiError(boleta.error)} onRetry={boleta.reload} /></>;
	if (!boleta.data) return <>{volver}<Loading /></>;
	const { alumno } = boleta.data;

	return (
		<div className="stack boleta-alumno">
			{volver}
			<div className="boleta-alumno__head">
				<Avatar name={alumno.nombre} src={alumno.foto_url} size={64} />
				<div>
					<h2 className="section-title" id={titleId}>{alumno.nombre}{Number(alumno.activo) ? '' : <span className="badge badge--inline">Baja</span>}</h2>
					<p className="muted">{alumno.grado || 'Sin grupo'} en {semestre.nombre}</p>
				</div>
			</div>
			<BoletaMaterias data={boleta.data} conAbiertos tituloSemestre={false} />
			<button type="button" className="button button--secondary" disabled={busy}
				onClick={() => download(() => descargarBoletaAlumno(alumnoId, semestre.id), `boleta-${limpiarNombre(alumno.nombre)}-${limpiarNombre(semestre.nombre)}.pdf`)}>
				<DownloadIcon />{busy ? 'Preparando…' : 'Descargar su boleta (PDF)'}
			</button>
			{error && <p className="form__error" role="alert">{error}</p>}
			<section className="card" aria-labelledby={`${titleId}-h`}>
				<h2 className="card__title" id={`${titleId}-h`}>Historial de cambios</h2>
				{historial.error && <p className="form__error" role="alert">{describeApiError(historial.error)}</p>}
				{historial.data && (historial.data.cambios.length ? (
					<ul className="list list--plain">
						{historial.data.cambios.map(cambio => (
							<li key={cambio.id} className="row row--static">
								<span className="row__text">
									<span className="row__title">{cambio.materia}, {cambio.periodo}</span>
									<span className="row__meta">{describeCambio(cambio)} en {cambio.semestre}. {cambio.cambiado_por || 'Cuenta eliminada'}, {formatDateTime(cambio.cambiado_en)}</span>
								</span>
							</li>
						))}
					</ul>
				) : <p className="muted">Sin cambios registrados.</p>)}
			</section>
		</div>
	);
}
