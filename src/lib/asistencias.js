import { isDate } from './validators.js';
import { addDays, compareGrado } from './format.js';

const n = value => Number(value) || 0; // los SUM de MySQL pueden llegar como texto

// Mismas reglas que el backend (asistencias.service.js): desde <= hasta y máximo un año (366 días).
export const validateRango = ({ desde, hasta }, { maxDays = null } = {}) => {
	const errors = {};
	if (desde && !isDate(desde)) errors.desde = 'Elige una fecha válida.';
	if (hasta && !isDate(hasta)) errors.hasta = 'Elige una fecha válida.';
	if (!errors.desde && !errors.hasta && desde && hasta) {
		if (desde > hasta) errors.hasta = 'Debe ser igual o posterior a la fecha "Desde".';
		else if (maxDays && (Date.parse(hasta) - Date.parse(desde)) / 86_400_000 > maxDays) errors.hasta = 'El rango máximo es de un año.';
	}
	return errors;
};

// El backend no filtra por grupo en estas vistas: se filtra aquí con el id_grupo de cada fila.
export const byGrupo = (rows, idGrupo) => (idGrupo ? (rows || []).filter(row => String(row.id_grupo) === String(idGrupo)) : rows || []);

// Historial (más reciente primero) -> [{ fecha, entradas, salidas, retardos, anticipadas, items }]
// estado y hora_programada vienen de sp_historial_asistencias aunque el txt no los documente.
export const groupByDay = rows => {
	const days = [];
	for (const row of rows || []) {
		const fecha = String(row.fecha_hora || '').slice(0, 10);
		let day = days[days.length - 1];
		if (!day || day.fecha !== fecha) days.push(day = { fecha, entradas: 0, salidas: 0, retardos: 0, anticipadas: 0, items: [] });
		day.items.push(row);
		if (row.estado === 'retardo') day.retardos++;
		if (row.estado === 'anticipada') day.anticipadas++;
		if (row.tipo === 'entrada') day.entradas++;
		else if (row.tipo === 'salida') day.salidas++;
	}
	return days;
};

export const parseFechas = text => String(text || '').split(/[,\s]+/).filter(isDate);

export const porcentaje = (parte, total) => (n(total) ? Math.round((n(parte) / n(total)) * 100) : null);

export const resumenReporte = alumnos => {
	const total = { alumnos: 0, dias_clase: 0, asistencias: 0, retardos: 0, faltas: 0, salidas_anticipadas: 0, conFaltas: 0 };
	for (const alumno of alumnos || []) {
		total.alumnos++;
		for (const key of ['dias_clase', 'asistencias', 'retardos', 'faltas', 'salidas_anticipadas']) total[key] += n(alumno[key]);
		if (n(alumno.faltas)) total.conFaltas++;
	}
	return { ...total, porcentaje: porcentaje(total.asistencias, total.dias_clase) };
};

const SORTS = {
	faltas: (a, b) => n(b.faltas) - n(a.faltas) || n(b.retardos) - n(a.retardos),
	retardos: (a, b) => n(b.retardos) - n(a.retardos) || n(b.faltas) - n(a.faltas),
	nombre: () => 0,
	grado: (a, b) => compareGrado(a.grado, b.grado),
};

export const sortReporte = (alumnos, by = 'faltas') =>
	[...(alumnos || [])].sort((a, b) => (SORTS[by] || SORTS.faltas)(a, b) || String(a.nombre).localeCompare(String(b.nombre), 'es'));

// Nombre de respaldo del reporte descargable si la respuesta no trae Content-Disposition;
// mismo formato que el backend: reporte-asistencia-1A-2026-11-01-al-2026-11-30.pdf
export const nombreReporte = ({ desde, hasta, alumnoId, grado } = {}, extension = 'pdf') => {
	const etiqueta = grado ? grado.replace(/[°º]/g, '').trim().replace(/\s+/g, '-') : alumnoId ? `alumno-${alumnoId}` : 'todos';
	const periodo = desde && hasta ? `-${desde}-al-${hasta}` : '';
	return `reporte-asistencia-${etiqueta || 'grupo'}${periodo}.${extension}`;
};

// Rango inicial de cada vista: el reporte, del día 1 del mes a hoy; el historial, los últimos 7 días.
// Mientras sean los de "hoy", se recorren solos si el panel queda abierto de un día para otro.
export const rangoPorDefecto = (vista, hoy) => (vista === 'historial'
	? { desde: addDays(hoy, -6), hasta: hoy }
	: { desde: `${hoy.slice(0, 8)}01`, hasta: hoy });

export const esRangoPorDefecto = ({ desde, hasta } = {}, vista, hoy) => {
	const base = rangoPorDefecto(vista, hoy);
	return desde === base.desde && hasta === base.hasta;
};

// Tipos que se pueden filtrar en cada vista.
export const TIPOS = {
	historial: [['entrada', 'Entradas'], ['salida', 'Salidas'], ['retardo', 'Retardos'], ['anticipada', 'Salidas anticipadas']],
	reporte: [['falta', 'Con faltas'], ['retardo', 'Con retardos'], ['anticipada', 'Con salidas anticipadas']],
};

// Historial: filas de ese tipo. retardo/anticipada son estados de la entrada/salida.
export const filtrarHistorial = (rows, tipo) => {
	if (!tipo) return rows || [];
	return (rows || []).filter(row => (tipo === 'retardo' || tipo === 'anticipada' ? row.estado === tipo : row.tipo === tipo));
};

// Reporte: alumnos con al menos una falta, retardo o salida anticipada en el periodo.
export const filtrarReporte = (alumnos, tipo) => {
	const campo = { falta: 'faltas', retardo: 'retardos', anticipada: 'salidas_anticipadas' }[tipo];
	return campo ? (alumnos || []).filter(alumno => n(alumno[campo]) > 0) : alumnos || [];
};

// Totales del historial filtrado.
export const totalesHistorial = rows => {
	const total = { entradas: 0, salidas: 0, retardos: 0, anticipadas: 0 };
	for (const row of rows || []) {
		if (row.tipo === 'entrada') total.entradas++;
		if (row.tipo === 'salida') total.salidas++;
		if (row.estado === 'retardo') total.retardos++;
		if (row.estado === 'anticipada') total.anticipadas++;
	}
	return total;
};
