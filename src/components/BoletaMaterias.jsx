import { useId, useState } from 'react';
import { TextField } from './Field.jsx';
import { ChevronIcon } from './icons.jsx';
import { BUSCAR_DESDE, FILTROS_MATERIAS, filtrarMaterias, SUMA_APROBATORIA } from '../lib/calificaciones.js';
import { estadoMateria, nota } from '../lib/portal.js';

// Boleta al estilo de las apps de calificaciones: resumen arriba, filtro por estado y una tarjeta por materia.
// La usan el portal del alumno y la directora en Boletas (mismo diseño).
// data: { semestre, parciales: [{ numero, nombre, cerrado }], materias, resumen }.
// conAbiertos: la directora ve también lo capturado en parciales abiertos (marcados "abierto"); el alumno ve
// "En captura" y el backend ni siquiera le manda esos valores.
export default function BoletaMaterias({ data, conAbiertos = false, tituloSemestre = true, promedioLabel }) {
	const [filtro, setFiltro] = useState('todas');
	const [q, setQ] = useState('');
	const visibles = filtrarMaterias(data.materias, filtro, q);
	const hayNotas = data.materias.some(materia => materia.parciales.some(value => value !== null));
	const titleId = useId();

	return (
		<>
			<section className="card resumen" aria-labelledby={titleId}>
				<h2 className={tituloSemestre ? 'resumen__ciclo' : 'visually-hidden'} id={titleId}>{data.semestre.nombre}</h2>
				<div className="resumen__promedio">
					<span className="resumen__numero">{nota(data.resumen.promedio)}</span>
					<span className="resumen__label">{promedioLabel ?? (conAbiertos ? 'Promedio de lo capturado' : 'Promedio de los parciales cerrados')}</span>
				</div>
				<dl className="resumen__conteos">
					<div><dt>Aprobadas</dt><dd>{data.resumen.aprobadas}</dd></div>
					<div><dt>Reprobadas</dt><dd>{data.resumen.reprobadas}</dd></div>
					<div><dt>Pendientes</dt><dd>{data.resumen.pendientes}</dd></div>
				</dl>
			</section>

			{!data.materias.length ? (
				<section className="card portal-empty"><p className="portal-empty__title">No hay materias en este semestre.</p></section>
			) : (
				<>
					{!hayNotas && !conAbiertos && <p className="card muted">Todavía no hay parciales cerrados en este semestre. Las calificaciones aparecen cuando la dirección cierra cada parcial.</p>}
					<div className="segmented segmented--cuatro" role="radiogroup" aria-label="Mostrar materias">
						{FILTROS_MATERIAS.map(({ id, label }) => (
							<button key={id} type="button" role="radio" aria-checked={filtro === id} className="segmented__option" onClick={() => setFiltro(id)}>
								{label}
							</button>
						))}
					</div>
					{data.materias.length >= BUSCAR_DESDE && (
						<TextField label="Buscar materia" type="search" value={q} onChange={event => setQ(event.target.value)} autoComplete="off" />
					)}
					{visibles.length ? (
						<ul className="materias">
							{visibles.map(materia => <Materia key={materia.id} materia={materia} parciales={data.parciales} conAbiertos={conAbiertos} />)}
						</ul>
					) : (
						<p className="card muted" role="status">Ninguna materia coincide con el filtro.</p>
					)}
				</>
			)}
		</>
	);
}

function Materia({ materia, parciales, conAbiertos }) {
	const [abierta, setAbierta] = useState(false);
	const detalleId = useId();
	const estado = estadoMateria(materia.estado);
	const valorParcial = (parcial, i) => (parcial.cerrado || conAbiertos ? nota(materia.parciales[i]) : 'En captura');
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
						<span className="chip-nota__p">P{parcial.numero}{conAbiertos && !parcial.cerrado ? ' abierto' : ''}</span>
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
				<p className="muted">Se aprueba con una suma de {SUMA_APROBATORIA} o más en los 3 parciales, sin redondear.</p>
			</div>
		</li>
	);
}
