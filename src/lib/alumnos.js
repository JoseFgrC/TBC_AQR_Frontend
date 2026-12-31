import { compareGrado, normalize } from './format.js';

export const isActive = alumno => Boolean(Number(alumno?.activo));

// Algún tutor del alumno tiene Telegram vinculado (recibe o puede recibir avisos).
export const tieneTelegram = alumno => Number(alumno?.tutores_con_telegram) > 0;

// La lista se muestra por bloques: los primeros 50 y "Mostrar más".
export const BLOQUE = 50;

const porNombre = (a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es', { sensitivity: 'base' }) || a.id - b.id;

// orden: 'nombre' (A-Z) o 'grupo' (1°A, 1°B, 2°A…; sin grupo al final), y dentro por nombre.
export const sortAlumnos = (alumnos, orden = 'nombre') => {
	const grupo = alumno => String(alumno.grado ?? '').trim();
	const porGrupo = (a, b) => (!grupo(a) - !grupo(b)) || compareGrado(grupo(a), grupo(b)) || porNombre(a, b);
	return [...(alumnos || [])].sort(orden === 'grupo' ? porGrupo : porNombre);
};

// Igual que la búsqueda del backend (nombre, grupo y tutores) pero sin acentos; más grupo y estado.
// grupo: id del catálogo, 'sin' (sin grupo) o '' (todos).
export const filterAlumnos = (alumnos, { search = '', grupo = '', estado = 'activos' } = {}) => {
	const term = normalize(search.trim());
	return (alumnos || []).filter(alumno => {
		if (estado === 'activos' && !isActive(alumno)) return false;
		if (estado === 'inactivos' && isActive(alumno)) return false;
		if (grupo === 'sin' ? alumno.id_grupo != null : grupo && String(alumno.id_grupo) !== String(grupo)) return false;
		return !term || normalize(`${alumno.nombre} ${alumno.grado ?? ''} ${alumno.tutores ?? ''}`).includes(term);
	});
};

// Cambios de un formulario frente al alumno actual (PUT solo con lo que cambió). idGrupo: del catálogo.
export const alumnoChanges = (alumno, { nombre, idGrupo }) => {
	const changes = {};
	if (nombre.trim() !== alumno.nombre) changes.nombre = nombre.trim();
	if (idGrupo && String(idGrupo) !== String(alumno.id_grupo ?? '')) changes.id_grupo = Number(idGrupo);
	return changes;
};

// Motivo al dar de baja (2026-12-30). Los dos siguen los mismos plazos de conservación del aviso de privacidad.
export const MOTIVOS_BAJA = [
	{ value: 'baja', label: 'Se dio de baja' },
	{ value: 'egreso', label: 'Terminó el 6° semestre (egresó)' },
];
// Etiqueta del estado de un alumno inactivo: "Egresó" o "Dado de baja"; null si está activo.
export const estadoBaja = alumno => {
	if (isActive(alumno)) return null;
	return alumno?.motivo_baja === 'egreso' ? 'Egresó' : 'Dado de baja';
};
