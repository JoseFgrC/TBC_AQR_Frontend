import Avatar from '../components/Avatar.jsx';
import { ChevronIcon } from '../components/icons.jsx';
import { SelectField, TextField } from '../components/Field.jsx';
import { estadoBaja, isActive, tieneTelegram } from '../lib/alumnos.js';
import { etiquetaGrupo, opcionesGrupo } from '../lib/grupos.js';
import { toHash } from '../lib/route.js';
import { AccesoBadge } from './AccesoPortal.jsx';

// grupos: catálogo (GET /api/grupos); se ofrecen los activos y "Sin grupo" si algún alumno no tiene.
export function AlumnoFilters({ filters, onChange, grupos, sinGrupo = false, showEstado = true, showOrden = false }) {
	const set = key => event => onChange({ ...filters, [key]: event.target.value });
	return (
		<div className="card filters" role="search">
			<TextField label="Buscar" type="search" value={filters.search} onChange={set('search')}
				placeholder="Nombre, grupo o tutor" autoComplete="off" className="filters__search" />
			<SelectField label="Grupo" value={filters.grupo ?? ''} onChange={set('grupo')}>
				<option value="">Todos los grupos</option>
				{opcionesGrupo(grupos, filters.grupo, { conInactivos: true }).map(grupo => <option key={grupo.id} value={grupo.id}>{etiquetaGrupo(grupo)}</option>)}
				{sinGrupo && <option value="sin">Sin grupo</option>}
			</SelectField>
			{showEstado && (
				<SelectField label="Estado" value={filters.estado} onChange={set('estado')}>
					<option value="activos">Activos</option>
					<option value="inactivos">Dados de baja y egresados</option>
					<option value="todos">Todos</option>
				</SelectField>
			)}
			{showOrden && (
				<SelectField label="Ordenar por" value={filters.orden ?? 'nombre'} onChange={set('orden')}>
					<option value="nombre">Nombre</option>
					<option value="grupo">Grupo</option>
				</SelectField>
			)}
		</div>
	);
}

// Con detalle: los nombres de los tutores ("Mamá de Ana, Papá de Ana"); sin detalle, cuántos son.
const tutoresLabel = (alumno, detalle) => {
	const total = Number(alumno.total_tutores) || 0;
	if (!total) return 'Sin tutores';
	if (detalle && alumno.tutores) return alumno.tutores;
	return `${total} ${total === 1 ? 'tutor' : 'tutores'}`;
};

// detalle: nombres de los tutores y si alguno tiene Telegram (lista de Alumnos).
// accesos: Map id_alumno -> estado de su cuenta del portal (opcional).
export function AlumnoRows({ alumnos, section = 'alumnos', empty = 'No hay alumnos con esos filtros.', detalle = false, accesos = null }) {
	if (!alumnos.length) return <div className="card muted">{empty}</div>;
	return (
		<ul className="card list">
			{alumnos.map(alumno => (
				<li key={alumno.id}>
					<a className="row" href={toHash(section, alumno.id)}>
						<Avatar name={alumno.nombre} src={alumno.foto_url} size={44} />
						<span className="row__text">
							<span className="row__title">{alumno.nombre}</span>
							<span className="row__meta">
								{alumno.grado ? `Grupo ${alumno.grado}` : 'Sin grupo'} · {tutoresLabel(alumno, detalle)}
								{detalle && Number(alumno.total_tutores) > 0 && (
									<span className={`badge ${tieneTelegram(alumno) ? 'badge--ok' : 'badge--muted'}`}>
										{tieneTelegram(alumno) ? 'Telegram vinculado' : 'Sin Telegram'}
									</span>
								)}
								{!isActive(alumno) && <span className="badge">{estadoBaja(alumno)}</span>}
								{accesos && isActive(alumno) && <AccesoBadge acceso={accesos.get(alumno.id)} />}
							</span>
						</span>
						<span className="row__chevron"><ChevronIcon /></span>
					</a>
				</li>
			))}
		</ul>
	);
}
