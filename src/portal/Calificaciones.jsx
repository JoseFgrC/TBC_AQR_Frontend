import { useId, useState } from 'react';
import { descargarMiBoleta, getMisCalificaciones } from '../api/endpoints.js';
import { SelectField } from '../components/Field.jsx';
import { ChevronIcon, DownloadIcon } from '../components/icons.jsx';
import { describeApiError } from '../lib/apiErrors.js';
import { estadoMateria, nota } from '../lib/portal.js';
import { useAsync } from '../lib/useAsync.js';
import { useDownload } from '../panel/useDownload.js';

// Boleta del alumno al estilo de las apps de calificaciones: resumen arriba y una tarjeta por materia.
// Solo trae los parciales cerrados por la dirección; los abiertos se ven como "En captura".
export default function Calificaciones() {
	const [idCiclo, setIdCiclo] = useState(null);
	const { data, error, loading, reload } = useAsync(() => getMisCalificaciones(idCiclo ?? undefined), [idCiclo]);
	const { download, busy, error: downloadError } = useDownload();

	if (error && !data) {
		return (
			<section className="card portal-empty" role="alert">
				<p className="portal-empty__title">{describeApiError(error)}</p>
				<button type="button" className="button button--secondary" onClick={reload}>Reintentar</button>
			</section>
		);
	}
	if (!data) return <p className="muted" role="status">Cargando tus calificaciones…</p>;
	if (!data.ciclo) {
		return <section className="card portal-empty"><p className="portal-empty__title">Aún no hay calificaciones.</p><p className="muted">Cuando la dirección cierre el primer parcial, aquí las verás.</p></section>;
	}

	const actual = data.ciclo.id;
	const hayNotas = data.materias.some(materia => materia.parciales.some(value => value !== null));

	return (
		<div className="portal-stack" aria-busy={loading || undefined}>
			{data.ciclos.length > 1 && (data.ciclos.length <= 3 ? (
				<div className="segmented" role="radiogroup" aria-label="Ciclo">
					{data.ciclos.map(ciclo => (
						<button key={ciclo.id} type="button" role="radio" aria-checked={ciclo.id === actual}
							className="segmented__option" onClick={() => setIdCiclo(ciclo.id)}>
							{ciclo.nombre}
						</button>
					))}
				</div>
			) : (
				<SelectField label="Ciclo" value={actual} onChange={event => setIdCiclo(Number(event.target.value))}>
					{data.ciclos.map(ciclo => <option key={ciclo.id} value={ciclo.id}>{ciclo.nombre}</option>)}
				</SelectField>
			))}

			<section className="card resumen" aria-labelledby="resumen-title">
				{/* Con el selector de ciclo arriba el nombre ya se ve: el título queda solo para el lector de pantalla. */}
				<h2 className={data.ciclos.length > 1 ? 'visually-hidden' : 'resumen__ciclo'} id="resumen-title">{data.ciclo.nombre}</h2>
				<div className="resumen__promedio">
					<span className="resumen__numero">{nota(data.resumen.promedio)}</span>
					<span className="resumen__label">Promedio de los parciales cerrados</span>
				</div>
				<dl className="resumen__conteos">
					<div><dt>Aprobadas</dt><dd>{data.resumen.aprobadas}</dd></div>
					<div><dt>Reprobadas</dt><dd>{data.resumen.reprobadas}</dd></div>
					<div><dt>Pendientes</dt><dd>{data.resumen.pendientes}</dd></div>
				</dl>
			</section>

			{!data.materias.length ? (
				<section className="card portal-empty"><p className="portal-empty__title">Aún no tienes materias en este ciclo.</p></section>
			) : (
				<>
					{!hayNotas && <p className="card muted">Todavía no hay parciales cerrados en este ciclo. Las calificaciones aparecen cuando la dirección cierra cada parcial.</p>}
					<ul className="materias">
						{data.materias.map(materia => <Materia key={materia.id} materia={materia} parciales={data.parciales} />)}
					</ul>
				</>
			)}

			<button type="button" className="button button--secondary" disabled={busy}
				onClick={() => download(() => descargarMiBoleta(actual), 'boleta.pdf')}>
				<DownloadIcon />{busy ? 'Preparando…' : 'Descargar mi boleta (PDF)'}
			</button>
			{downloadError && <p className="form__error" role="alert">{downloadError}</p>}
		</div>
	);
}

function Materia({ materia, parciales }) {
	const [abierta, setAbierta] = useState(false);
	const detalleId = useId();
	const estado = estadoMateria(materia.estado);
	const valorParcial = (parcial, i) => (parcial.cerrado ? nota(materia.parciales[i]) : 'En captura');
	return (
		<li className="card materia">
			<button type="button" className="materia__head" aria-expanded={abierta} aria-controls={detalleId} onClick={() => setAbierta(value => !value)}>
				<span className="materia__nombre">{materia.nombre}</span>
				<span className={`estado estado--${estado.tone}`}><span aria-hidden="true">{estado.icon}</span>{estado.label}</span>
				<span className="materia__chevron" data-open={abierta || undefined}><ChevronIcon /></span>
			</button>
			<ul className="chips" aria-label="Parciales">
				{parciales.map((parcial, i) => (
					<li key={parcial.numero} className={`chip-nota${parcial.cerrado ? '' : ' chip-nota--captura'}`}>
						<span className="chip-nota__p">P{parcial.numero}</span>
						<span className="chip-nota__v">{valorParcial(parcial, i)}</span>
					</li>
				))}
				<li className="chip-nota chip-nota--suma">
					<span className="chip-nota__p">Suma</span>
					<span className="chip-nota__v">{nota(materia.suma)}</span>
				</li>
			</ul>
			<div id={detalleId} className="materia__detalle" hidden={!abierta}>
				<dl>
					{parciales.map((parcial, i) => (
						<div key={parcial.numero}><dt>{parcial.nombre}</dt><dd>{valorParcial(parcial, i)}</dd></div>
					))}
					<div><dt>Suma</dt><dd>{materia.suma === null ? '—' : `${nota(materia.suma)} de 30`}</dd></div>
				</dl>
				<p className="muted">Se aprueba con una suma de 24 o más en los 3 parciales, sin redondear.</p>
			</div>
		</li>
	);
}
