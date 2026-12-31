import { useEffect, useId, useMemo, useState } from 'react';
import { createMaterias, deleteMateria, guardarAsignaciones, updateMateria } from '../../api/endpoints.js';
import { useConfirm } from '../../components/Dialog.jsx';
import { Switch, TextField } from '../../components/Field.jsx';
import { describeApiError } from '../../lib/apiErrors.js';
import {
	alternarTodos, asignacionesDe, asignacionesParaGuardar, cambiosAsignacion, claveAsignacion, MAX_MATERIAS_LOTE,
	materiasVisibles, normalizarTexto, parsearMateriasLote, validateMateria,
} from '../../lib/calificaciones.js';
import { isActivo, opcionesGrupo } from '../../lib/grupos.js';
import { toHash } from '../../lib/route.js';
import { usePanel } from '../context.js';
import { useBeforeUnload } from '../useBeforeUnload.js';

// Materias: catálogo único (se reutiliza entre semestres) y, por semestre, a qué grupos se imparte cada una.
export default function Materias({ semestre, materias, grupos, onCambio, dirtyRef }) {
	const activas = materiasVisibles(materias);
	return (
		<div className="stack">
			<AgregarMaterias materias={materias} onAgregadas={onCambio} />
			{activas.length > 0 && grupos.length > 0 && (
				<Asignacion key={semestre.id}
					semestre={semestre} materias={materias} grupos={grupos} onGuardado={onCambio} dirtyRef={dirtyRef} />
			)}
			{activas.length > 0 && !grupos.length && (
				<p className="card muted">Aún no hay grupos para asignar materias. <a href={toHash('grupos', 'nuevo')}>Crea el primero en Grupos</a>.</p>
			)}
			{materias.length > 0 && <Catalogo materias={materias} onCambio={onCambio} />}
		</div>
	);
}

const ETIQUETA_LOTE = {
	nueva: { label: 'Nueva', tone: 'ok' },
	existente: { label: 'Ya existe', tone: 'muted' },
	repetida: { label: 'Repetida', tone: 'muted' },
	vacia: { label: 'Renglón vacío', tone: 'muted' },
	larga: { label: 'Más de 100 caracteres', tone: 'danger' },
};

// Pegar una materia por renglón, con vista previa antes de guardar.
function AgregarMaterias({ materias, onAgregadas }) {
	const { notify } = usePanel();
	const [texto, setTexto] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const titleId = useId();
	const hintId = useId();
	const filas = parsearMateriasLote(texto, materias);
	const nuevas = filas.filter(fila => fila.estado === 'nueva');
	const largas = filas.some(fila => fila.estado === 'larga');
	let textoBoton = 'Agregar materias';
	if (busy) textoBoton = 'Agregando…';
	else if (nuevas.length) textoBoton = `Agregar ${nuevas.length} ${nuevas.length === 1 ? 'materia' : 'materias'}`;

	const guardar = async () => {
		setError('');
		if (largas) { setError('Acorta las materias marcadas: máximo 100 caracteres.'); return; }
		if (nuevas.length > MAX_MATERIAS_LOTE) { setError(`Agrega como máximo ${MAX_MATERIAS_LOTE} materias a la vez.`); return; }
		setBusy(true);
		try {
			const { creadas, existentes = [] } = await createMaterias(nuevas.map(fila => fila.nombre));
			// El servidor compara sin mayúsculas ni acentos: puede que algunas (o todas) ya existieran.
			if (!creadas.length) notify(nuevas.length === 1 ? 'Esa materia ya existía: no se agregó nada.' : 'Todas esas materias ya existían: no se agregó nada.');
			else {
				const agregadas = creadas.length === 1 ? `Materia "${creadas[0].nombre}" agregada.` : `Se agregaron ${creadas.length} materias.`;
				notify(existentes.length ? `${agregadas} Ya existía${existentes.length === 1 ? '' : 'n'}: ${existentes.map(m => m.nombre).join(', ')}.` : agregadas);
			}
			setTexto('');
			onAgregadas();
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card" aria-labelledby={titleId}>
			<h2 className="card__title" id={titleId}>{materias.length ? 'Agregar materias' : 'Primero agrega materias'}</h2>
			<div className="form">
				<div className="field">
					<label className="field__label" htmlFor={`${titleId}-t`}>Una materia por renglón</label>
					<textarea id={`${titleId}-t`} className="textarea" rows={4} value={texto} onChange={event => setTexto(event.target.value)}
						placeholder={'Matemáticas I\nQuímica I\nInglés I'} aria-describedby={hintId} spellCheck="true" />
					<p className="field__hint" id={hintId}>Puedes pegarlas de una lista o de Excel. Las que ya existen no se duplican.</p>
				</div>
				{filas.length > 0 && (
					<ul className="lote" aria-label="Vista previa">
						{filas.map((fila, i) => {
							const etiqueta = ETIQUETA_LOTE[fila.estado];
							return (
								<li key={i} className="lote__fila" data-estado={fila.estado}>
									<span className="lote__nombre">{fila.nombre || '—'}</span>
									<span className={`badge badge--${etiqueta.tone}`}>{etiqueta.label}</span>
								</li>
							);
						})}
					</ul>
				)}
				<button type="button" className="button button--primary" disabled={busy || !nuevas.length} onClick={guardar}>
					{textoBoton}
				</button>
				{error && <p className="form__error" role="alert">{error}</p>}
			</div>
		</section>
	);
}

// Cuadrícula materias x grupos del semestre. En escritorio, tabla; en celular, un grupo a la vez.
function Asignacion({ semestre, materias, grupos: catalogo, onGuardado, dirtyRef }) {
	const { notify } = usePanel();
	const original = useMemo(() => asignacionesDe(materias), [materias]);
	const [draft, setDraft] = useState(original);
	// Al recargar las materias (agregar, editar, guardar): sin cambios pendientes, se toma lo del servidor; con cambios,
	// se conservan (no se pierde lo marcado por agregar una materia).
	const [base, setBase] = useState(original);
	if (base !== original) {
		setBase(original);
		if (!cambiosAsignacion(base, draft)) setDraft(original);
	}
	const [q, setQ] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const titleId = useId();
	// Columnas: grupos activos y los desactivados que ya tienen algo asignado en este semestre.
	const grupos = opcionesGrupo(catalogo).concat(catalogo.filter(grupo => !isActivo(grupo) && materias.some(m => m.grupos.some(g => g.id === grupo.id))));
	const [grupoMovil, setGrupoMovil] = useState(grupos[0]?.id);
	const buscado = normalizarTexto(q);
	const filas = materiasVisibles(materias).filter(materia => !buscado || normalizarTexto(materia.nombre).includes(buscado));
	const cambios = cambiosAsignacion(original, draft);
	const sinAsignar = draft.size === 0;

	useEffect(() => { dirtyRef.current = cambios > 0; }, [cambios, dirtyRef]);
	useEffect(() => () => { dirtyRef.current = false; }, [dirtyRef]);
	useBeforeUnload(cambios > 0);

	const toggle = key => setDraft(current => {
		const next = new Set(current);
		if (next.has(key)) next.delete(key); else next.add(key);
		return next;
	});
	const todosFila = materia => setDraft(current => alternarTodos(current, grupos.map(g => claveAsignacion(materia.id, g.id))));
	const todosColumna = grupo => setDraft(current => alternarTodos(current, filas.map(m => claveAsignacion(m.id, grupo.id))));

	const guardar = async () => {
		setBusy(true);
		setError('');
		try {
			await guardarAsignaciones(semestre.id, asignacionesParaGuardar(draft));
			dirtyRef.current = false;
			notify(`Materias asignadas en ${semestre.nombre}.`);
			onGuardado();
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card stack" aria-labelledby={titleId}>
			<div>
				<h2 className="card__title" id={titleId}>{sinAsignar && !cambios ? 'Asígnalas a tus grupos' : 'Materias por grupo'}</h2>
				<p className="muted">En {semestre.nombre}. Marca qué materias lleva cada grupo; solo esas aparecen al capturar.</p>
			</div>
			<TextField label="Buscar materia" type="search" value={q} onChange={event => setQ(event.target.value)} autoComplete="off" />

			<div className="asignar asignar--tabla grade-table" role="region" aria-labelledby={titleId} tabIndex={0}>
				<table>
					<thead>
						<tr>
							<th scope="col" className="grade-table__name">Materia</th>
							{grupos.map(grupo => (
								<th key={grupo.id} scope="col">
									<span className="asignar__grupo">{grupo.nombre}</span>
									<button type="button" className="button button--plain button--small" onClick={() => todosColumna(grupo)}
										aria-label={`Todas las materias en ${grupo.nombre}`}>Todas</button>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{filas.map(materia => (
							<tr key={materia.id}>
								<th scope="row" className="grade-table__name">
									<span className="asignar__materia">
										<span>{materia.nombre}</span>
										<button type="button" className="button button--plain button--small" onClick={() => todosFila(materia)}
											aria-label={`${materia.nombre} en todos los grupos`}>Todos</button>
									</span>
								</th>
								{grupos.map(grupo => {
									const key = claveAsignacion(materia.id, grupo.id);
									return (
										<td key={grupo.id} className="asignar__celda">
											{/* Toda la celda (44 x 44) es el área táctil; la casilla visible es el span. */}
											<label className="asignar__toque" data-cambio={draft.has(key) !== original.has(key) || undefined}>
												<input type="checkbox" checked={draft.has(key)} onChange={() => toggle(key)} aria-label={`${materia.nombre} en ${grupo.nombre}`} />
												<span className="asignar__caja" aria-hidden="true" />
											</label>
										</td>
									);
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>

			<div className="asignar asignar--movil">
				<div className="segmented segmented--compact" role="radiogroup" aria-label="Grupo">
					{grupos.map(grupo => (
						<button key={grupo.id} type="button" role="radio" aria-checked={grupo.id === grupoMovil} className="segmented__option" onClick={() => setGrupoMovil(grupo.id)}>
							{grupo.nombre}
						</button>
					))}
				</div>
				{grupos.filter(grupo => grupo.id === grupoMovil).map(grupo => (
					<fieldset key={grupo.id} className="asignar__lista">
						<legend className="visually-hidden">Materias de {grupo.nombre}</legend>
						<button type="button" className="button button--plain button--small" onClick={() => todosColumna(grupo)}>Marcar o quitar todas</button>
						{filas.map(materia => {
							const key = claveAsignacion(materia.id, grupo.id);
							return (
								<label key={materia.id} className="check check--fila">
									<input type="checkbox" checked={draft.has(key)} onChange={() => toggle(key)} />
									<span>{materia.nombre}</span>
								</label>
							);
						})}
					</fieldset>
				))}
			</div>

			{!filas.length && <p className="muted" role="status">Ninguna materia coincide con la búsqueda.</p>}
			<div className="save-bar">
				<p className="save-bar__status" role="status">{cambios ? `${cambios} ${cambios === 1 ? 'cambio sin guardar' : 'cambios sin guardar'}` : 'Todo guardado'}</p>
				{cambios > 0 && <button type="button" className="button button--plain" disabled={busy} onClick={() => setDraft(original)}>Descartar</button>}
				<button type="button" className="button button--primary save-bar__button" disabled={busy || !cambios} onClick={guardar}>
					{busy ? 'Guardando…' : 'Guardar asignación'}
				</button>
			</div>
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}

// Catálogo: renombrar, desactivar, borrar (solo sin calificaciones) y ver dónde se usó.
function Catalogo({ materias, onCambio }) {
	const [conInactivas, setConInactivas] = useState(false);
	const visibles = materiasVisibles(materias, conInactivas);
	const inactivas = materias.length - materiasVisibles(materias).length;
	return (
		<section className="card" aria-labelledby="catalogo-title">
			<h2 className="card__title" id="catalogo-title">Todas las materias</h2>
			<p className="muted card__lead">Se usan en cualquier semestre. Una materia con calificaciones no se borra: desactívala.</p>
			{inactivas > 0 && (
				<label className="check">
					<input type="checkbox" checked={conInactivas} onChange={event => setConInactivas(event.target.checked)} />
					<span>Mostrar inactivas ({inactivas})</span>
				</label>
			)}
			{visibles.length ? (
				<ul className="list list--plain">
					{visibles.map(materia => <MateriaRow key={materia.id} materia={materia} onCambio={onCambio} />)}
				</ul>
			) : <p className="muted">Todas las materias están inactivas.</p>}
		</section>
	);
}

function MateriaRow({ materia, onCambio }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const activa = Boolean(Number(materia.activo));
	const [editando, setEditando] = useState(false);
	const [form, setForm] = useState({ nombre: materia.nombre, activo: activa });
	const [errors, setErrors] = useState({});
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const formId = useId();

	const guardar = async event => {
		event.preventDefault();
		const local = validateMateria(form);
		setErrors(local);
		setError('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			const updated = await updateMateria(materia.id, { nombre: form.nombre.trim(), activo: form.activo });
			notify(`Materia "${updated.nombre}" guardada.`);
			setEditando(false);
			onCambio();
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	const borrar = async () => {
		const ok = await confirm({ title: `¿Borrar ${materia.nombre}?`, message: 'Se quita del catálogo y de todos los semestres. No tiene calificaciones.', confirmLabel: 'Borrar', danger: true });
		if (!ok) return;
		try {
			await deleteMateria(materia.id);
			notify(`Materia "${materia.nombre}" borrada.`);
			onCambio();
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		}
	};

	return (
		<li className="materia-row">
			<div className="materia-row__head">
				<span className="row__text">
					<span className="row__title">{materia.nombre}{!activa && <span className="badge">Inactiva</span>}</span>
					<span className="row__meta">
						{materia.usos.length ? materia.usos.map(uso => `${uso.semestre}: ${uso.grupos}`).join('; ') : 'Todavía no se asigna a ningún grupo'}
					</span>
				</span>
				<button type="button" className="button button--plain" aria-expanded={editando} aria-controls={formId}
					aria-label={`${editando ? 'Cerrar' : 'Editar'} ${materia.nombre}`} onClick={() => setEditando(v => !v)}>
					{editando ? 'Cerrar' : 'Editar'}
				</button>
			</div>
			{editando && (
				<form id={formId} className="form" onSubmit={guardar} noValidate>
					<TextField label="Nombre" value={form.nombre} maxLength={100} error={errors.nombre} onChange={event => setForm({ ...form, nombre: event.target.value })} />
					<Switch label="Materia activa" checked={form.activo} onChange={activo => setForm({ ...form, activo })}
						description={form.activo ? 'Aparece en la asignación y en la captura' : 'No aparece al capturar; sus calificaciones se conservan'} />
					<div className="row-actions">
						<button type="submit" className="button button--secondary button--small" disabled={busy}>{busy ? 'Guardando…' : 'Guardar materia'}</button>
						{!materia.con_calificaciones && <button type="button" className="button button--plain button--small button--danger" onClick={borrar}>Borrar materia</button>}
					</div>
					{error && <p className="form__error" role="alert">{error}</p>}
				</form>
			)}
		</li>
	);
}
