import { SelectField } from '../components/Field.jsx';
import { PlusIcon } from '../components/icons.jsx';
import { etiquetaGrupo, opcionesGrupo } from '../lib/grupos.js';
import { describeApiError } from '../lib/apiErrors.js';
import { toHash } from '../lib/route.js';
import { listaPendiente } from '../lib/useAsync.js';

// Grupo elegido del catálogo (nunca texto libre). grupos: estado de useAsync(listGrupos).
// actual: id del grupo que ya tiene (se conserva aunque esté desactivado).
// Sin grupos activos lleva a crear el primero.
export default function GrupoSelect({ value, onChange, grupos: { data, error, reload }, actual = null, error: fieldError, label = 'Grupo' }) {
	const opciones = opcionesGrupo(data, actual);
	if (data && !opciones.length) {
		return (
			<div className="notice notice--warning" role="status">
				<p>Primero crea un grupo: cada alumno pertenece a uno.</p>
				<a className="button button--secondary button--small" href={toHash('grupos', 'nuevo')}><PlusIcon />Crear grupo</a>
			</div>
		);
	}
	if (error && !data) {
		return (
			<p className="form__error" role="alert">
				No se pudo cargar la lista de grupos. {describeApiError(error)}{' '}
				<button type="button" className="button button--secondary button--small" onClick={reload}>Reintentar</button>
			</p>
		);
	}
	return (
		<div className="stack stack--tight">
			<SelectField label={label} value={value} error={fieldError} onChange={event => onChange(event.target.value)} disabled={!data}>
				<option value="">{data ? 'Elige el grupo' : listaPendiente(error)}</option>
				{opciones.map(grupo => (
					<option key={grupo.id} value={grupo.id}>{etiquetaGrupo(grupo)}</option>
				))}
			</SelectField>
			<a className="button button--plain button--small" href={toHash('grupos', 'nuevo')}>¿No está? Crear grupo</a>
		</div>
	);
}
