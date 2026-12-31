import { useId, useState } from 'react';
import { createSemestre } from '../../api/endpoints.js';
import { Switch, TextField } from '../../components/Field.jsx';
import { describeApiError, fieldErrors } from '../../lib/apiErrors.js';
import { nombreSemestre, sugerirSemestre, validateSemestre } from '../../lib/calificaciones.js';
import { formatLongDate } from '../../lib/format.js';
import { toHash } from '../../lib/route.js';
import { usePanel } from '../context.js';

const PASOS = ['Nombre y fechas', 'Materias', 'Revisar y crear'];

// Asistente "Nuevo semestre": 3 pasos con todo ya sugerido y una vista previa antes de guardar.
// origen: el semestre que se ve en la barra (del que se copian las materias); materiasOrigen: sus materias con grupos.
export default function NuevoSemestre({ semestres, origen, materiasOrigen, onCreado, onCancelar }) {
	const { notify } = usePanel();
	const actual = semestres.find(item => item.estado === 'actual');
	const [paso, setPaso] = useState(0);
	const [form, setForm] = useState(() => ({ ...sugerirSemestre(semestres), copiar: Boolean(origen), actual: true }));
	const [errors, setErrors] = useState({});
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const titleId = useId();
	const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

	const asignadas = (materiasOrigen || []).filter(materia => Number(materia.activo) && materia.grupos.length);
	const totalAsignaciones = asignadas.reduce((total, materia) => total + materia.grupos.length, 0);

	const siguiente = () => {
		if (paso === 0) {
			const local = validateSemestre(form);
			setErrors(local);
			if (Object.keys(local).length) return;
		}
		setPaso(p => Math.min(p + 1, PASOS.length - 1));
	};

	const crear = async () => {
		setBusy(true);
		setError('');
		try {
			const creado = await createSemestre({
				nombre: form.nombre.trim(), fecha_inicio: form.fecha_inicio, fecha_fin: form.fecha_fin,
				copiar_de: form.copiar && origen ? origen.id : null, actual: form.actual,
			});
			notify(`Semestre "${creado.nombre}" creado${form.actual ? ' y marcado como actual' : ''}.`);
			onCreado(creado, { copiado: form.copiar && asignadas.length > 0 });
		} catch (err) {
			if (err.status === 401) return;
			const porCampo = fieldErrors(err);
			setErrors(porCampo);
			setError(describeApiError(err));
			if (err.status === 409 || porCampo.nombre) setPaso(0);
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="card wizard" aria-labelledby={titleId}>
			<div className="wizard__head">
				<h2 className="card__title" id={titleId}>Nuevo semestre</h2>
				<ol className="wizard__pasos" aria-label="Pasos">
					{PASOS.map((nombre, i) => (
						<li key={nombre} aria-current={i === paso ? 'step' : undefined} data-hecho={i < paso || undefined}>
							<span className="wizard__num" aria-hidden="true">{i + 1}</span><span>{nombre}</span>
						</li>
					))}
				</ol>
			</div>

			{paso === 0 && (
				<div className="form">
					<p className="muted">Te sugerimos el semestre que sigue. Cámbialo si tu escuela usa otras fechas.</p>
					<TextField label="Nombre" value={form.nombre} maxLength={60} error={errors.nombre} onChange={set('nombre')} />
					<div className="wizard__fechas">
						<TextField label="Inicio" type="date" value={form.fecha_inicio} error={errors.fecha_inicio} onChange={set('fecha_inicio')} />
						<TextField label="Fin" type="date" value={form.fecha_fin} error={errors.fecha_fin} onChange={set('fecha_fin')} />
					</div>
					{form.fecha_inicio && form.fecha_fin && form.fecha_fin > form.fecha_inicio && form.nombre !== nombreSemestre(form.fecha_inicio, form.fecha_fin) && (
						<button type="button" className="button button--plain button--small wizard__sugerencia"
							onClick={() => setForm(current => ({ ...current, nombre: nombreSemestre(current.fecha_inicio, current.fecha_fin) }))}>
							Usar el nombre “{nombreSemestre(form.fecha_inicio, form.fecha_fin)}”
						</button>
					)}
				</div>
			)}

			{paso === 1 && (
				<div className="form">
					<fieldset className="opciones">
						<legend className="field__label">¿Con qué materias empieza?</legend>
						<label className="opcion">
							<input type="radio" name="copiar" checked={form.copiar} disabled={!origen} onChange={() => setForm(f => ({ ...f, copiar: true }))} />
							<span>
								<span className="opcion__titulo">Copiar las materias de {origen ? origen.nombre : 'el semestre anterior'}</span>
								<span className="opcion__detalle">
									{origen ? `${asignadas.length} ${asignadas.length === 1 ? 'materia' : 'materias'} con su asignación a grupos (${totalAsignaciones} en total). Las calificaciones no se copian.`
										: 'No hay un semestre anterior.'}
								</span>
							</span>
						</label>
						<label className="opcion">
							<input type="radio" name="copiar" checked={!form.copiar} onChange={() => setForm(f => ({ ...f, copiar: false }))} />
							<span>
								<span className="opcion__titulo">Empezar sin materias</span>
								<span className="opcion__detalle">Las asignas después en la pestaña Materias.</span>
							</span>
						</label>
					</fieldset>
					<div className="notice wizard__aviso">
						<p>¿Tus alumnos cambian de grado este semestre? Antes de capturar, usa <strong>Promover grupo</strong> en Grupos.</p>
						<a className="button button--plain button--small" href={toHash('grupos')}>Ir a Grupos</a>
					</div>
				</div>
			)}

			{paso === 2 && (
				<div className="form">
					<dl className="wizard__resumen">
						<div><dt>Nombre</dt><dd>{form.nombre.trim()}</dd></div>
						<div><dt>Fechas</dt><dd>{formatLongDate(form.fecha_inicio)} al {formatLongDate(form.fecha_fin)}</dd></div>
						<div><dt>Parciales</dt><dd>Parcial 1, 2 y 3, abiertos para capturar</dd></div>
						<div><dt>Materias</dt><dd>{form.copiar && origen ? `Copia de ${origen.nombre} (${asignadas.length})` : 'Sin materias por ahora'}</dd></div>
					</dl>
					<Switch label="Marcarlo como semestre actual" checked={form.actual} onChange={actual => setForm(f => ({ ...f, actual }))}
						description={form.actual
							? (actual ? `${actual.nombre} pasará a Terminado; sus calificaciones se conservan y se siguen viendo.` : 'Se abrirá por defecto en Captura, Boletas y el portal.')
							: 'Quedará como Próximo hasta que lo marques como actual.'} />
				</div>
			)}

			{error && <p className="form__error" role="alert">{error}</p>}
			<div className="wizard__acciones">
				<button type="button" className="button button--plain" onClick={paso ? () => setPaso(p => p - 1) : onCancelar} disabled={busy}>
					{paso ? 'Atrás' : 'Cancelar'}
				</button>
				{paso < PASOS.length - 1
					? <button type="button" className="button button--primary" onClick={siguiente}>Siguiente</button>
					: <button type="button" className="button button--primary" onClick={crear} disabled={busy}>{busy ? 'Creando…' : 'Crear semestre'}</button>}
			</div>
		</section>
	);
}
