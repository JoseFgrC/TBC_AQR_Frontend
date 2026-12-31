import { useId, useState } from 'react';
import { setPeriodoAbierto, updateSemestre } from '../../api/endpoints.js';
import { useConfirm } from '../../components/Dialog.jsx';
import { SelectField, Switch, TextField } from '../../components/Field.jsx';
import { PlusIcon } from '../../components/icons.jsx';
import { describeApiError, fieldErrors } from '../../lib/apiErrors.js';
import { estadoSemestre, rangoSemestre, validateSemestre } from '../../lib/calificaciones.js';
import { toHash } from '../../lib/route.js';
import { usePanel } from '../context.js';

// Semestres: abrir o cerrar parciales, editar nombre y fechas, y elegir cuál es el actual.
export default function Semestres({ semestres, onSemestres }) {
	// Tras abrir o cerrar un parcial se actualiza la lista en memoria (sin volver a pedirla al servidor).
	const actualizarPeriodo = (idSemestre, idPeriodo, abierto) => onSemestres(list => list.map(item => (item.id !== idSemestre ? item : {
		...item, periodos: item.periodos.map(p => (p.id === idPeriodo ? { ...p, abierto } : p)),
	})));
	return (
		<div className="stack">
			<div className="list-toolbar">
				<p className="muted">Un parcial cerrado ya no se puede editar y el alumno ya ve sus calificaciones. Solo un semestre puede ser el actual.</p>
				<a className="button button--secondary button--small" href={toHash('calificaciones', 'nuevo-semestre')}><PlusIcon />Nuevo semestre</a>
			</div>
			{semestres.map(semestre => (
				<SemestreCard key={semestre.id} semestre={semestre}
					onGuardado={() => onSemestres()} onPeriodo={(idPeriodo, abierto) => actualizarPeriodo(semestre.id, idPeriodo, abierto)} />
			))}
		</div>
	);
}

function SemestreCard({ semestre, onGuardado, onPeriodo }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const [editando, setEditando] = useState(false);
	const [error, setError] = useState('');
	const titleId = useId();
	const estado = estadoSemestre(semestre.estado);

	const marcarActual = async () => {
		const ok = await confirm({
			title: `¿Marcar ${semestre.nombre} como semestre actual?`,
			message: `El semestre actual de ahora pasará a Terminado. Sus calificaciones se conservan. Captura, Boletas y el portal abrirán este por defecto.${semestre.estado === 'terminado'
				? ' Este semestre ya había terminado: los alumnos activos que no estaban inscritos en él quedarán inscritos con su grupo de hoy, y los que no tienen calificaciones ahí pasarán a su grupo de hoy.'
				: ''}`,
			confirmLabel: 'Marcar como actual',
		});
		if (!ok) return;
		setError('');
		try {
			await updateSemestre(semestre.id, { estado: 'actual' });
			notify(`${semestre.nombre} es ahora el semestre actual.`);
			onGuardado();
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		}
	};

	const toggle = async (periodo, abierto) => {
		setError('');
		try {
			const updated = await setPeriodoAbierto(periodo.id, abierto);
			onPeriodo(periodo.id, updated.abierto);
			notify(`${periodo.nombre} de ${semestre.nombre} ${abierto ? 'abierto: se puede capturar.' : 'cerrado: ya no se puede editar.'}`);
		} catch (err) {
			if (err.status !== 401) setError(describeApiError(err));
		}
	};

	return (
		<section className="card semestre-card" aria-labelledby={titleId}>
			<div className="semestre-card__head">
				<div>
					<h2 className="card__title" id={titleId}>{semestre.nombre}<span className={`badge badge--inline badge--${estado.tone}`}>{estado.label}</span></h2>
					<p className="muted">{rangoSemestre(semestre)}</p>
				</div>
				<div className="semestre-card__acciones">
					{semestre.estado !== 'actual' && <button type="button" className="button button--secondary button--small" onClick={marcarActual}>Marcar como actual</button>}
					<button type="button" className="button button--plain button--small" aria-expanded={editando} onClick={() => setEditando(v => !v)}>
						{editando ? 'Cerrar' : 'Editar'}
					</button>
				</div>
			</div>
			{editando && <EditarSemestre semestre={semestre} onGuardado={() => { setEditando(false); onGuardado(); }} />}
			<fieldset className="ciclo">
				<legend className="ciclo__title">Parciales</legend>
				{semestre.periodos.map(periodo => (
					<Switch key={periodo.id} label={periodo.nombre} checked={Boolean(Number(periodo.abierto))}
						description={Number(periodo.abierto) ? 'Abierto: se puede capturar' : 'Cerrado: solo consulta; el alumno ya lo ve'}
						onChange={value => toggle(periodo, value)} />
				))}
			</fieldset>
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}

function EditarSemestre({ semestre, onGuardado }) {
	const { notify } = usePanel();
	const [form, setForm] = useState({ nombre: semestre.nombre, fecha_inicio: semestre.fecha_inicio, fecha_fin: semestre.fecha_fin, estado: semestre.estado });
	const [errors, setErrors] = useState({});
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

	const submit = async event => {
		event.preventDefault();
		const local = validateSemestre(form);
		setErrors(local);
		setError('');
		if (Object.keys(local).length) return;
		setBusy(true);
		try {
			// El estado "actual" se elige con su propio botón (pide confirmación); aquí solo próximo o terminado.
			const cambios = { nombre: form.nombre.trim(), fecha_inicio: form.fecha_inicio, fecha_fin: form.fecha_fin };
			if (semestre.estado !== 'actual' && form.estado !== semestre.estado) cambios.estado = form.estado;
			await updateSemestre(semestre.id, cambios);
			notify(`Semestre "${cambios.nombre}" guardado.`);
			onGuardado();
		} catch (err) {
			if (err.status === 401) return;
			setErrors(fieldErrors(err));
			setError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<form className="form" onSubmit={submit} noValidate>
			<TextField label="Nombre" value={form.nombre} maxLength={60} error={errors.nombre} onChange={set('nombre')} />
			<div className="wizard__fechas">
				<TextField label="Inicio" type="date" value={form.fecha_inicio} error={errors.fecha_inicio} onChange={set('fecha_inicio')} />
				<TextField label="Fin" type="date" value={form.fecha_fin} error={errors.fecha_fin} onChange={set('fecha_fin')} />
			</div>
			{semestre.estado !== 'actual' && (
				<SelectField label="Estado" value={form.estado} onChange={set('estado')}>
					<option value="proximo">Próximo</option>
					<option value="terminado">Terminado</option>
				</SelectField>
			)}
			<button type="submit" className="button button--secondary button--small" disabled={busy}>{busy ? 'Guardando…' : 'Guardar semestre'}</button>
			{error && <p className="form__error" role="alert">{error}</p>}
		</form>
	);
}
