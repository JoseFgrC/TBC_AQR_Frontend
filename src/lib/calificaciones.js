// Reglas de la escuela (iguales a calificaciones.service.js del backend): 3 parciales de 0 a 10 con un
// decimal; la materia se aprueba si la suma es de 24 o más, sin redondear (23.9 reprueba).
export const PARCIALES = 3;
export const SUMA_APROBATORIA = 24;
export const MAX_LOTE = 1000;

// Lo que se escribe en una celda -> número, null (vacía) o NaN (no válida). Acepta "8,5".
export const parseCalificacion = text => {
	const value = String(text ?? '').trim().replace(',', '.');
	if (!value) return null;
	if (!/^\d{1,2}(\.\d)?$/.test(value)) return Number.NaN;
	const number = Number(value);
	return number <= 10 ? number : Number.NaN;
};

export const errorCalificacion = text => {
	const value = parseCalificacion(text);
	if (value === null || !Number.isNaN(value)) return '';
	return 'Escribe un número de 0 a 10 con un decimal como máximo, por ejemplo 8.5.';
};

export const formatCalificacion = value => (value === null || value === undefined ? '' : Number(value).toFixed(1));

// Suma en décimas enteras: 6.6 + 9.7 + 7.7 da 24 exacto (en JavaScript daría 23.999…).
export const estadoMateria = parciales => {
	const capturadas = parciales.filter(value => value !== null && value !== undefined);
	const decimas = capturadas.reduce((total, value) => total + Math.round(value * 10), 0);
	let estado = 'Pendiente';
	if (capturadas.length === PARCIALES) estado = decimas >= SUMA_APROBATORIA * 10 ? 'Aprobada' : 'Reprobada';
	return { suma: capturadas.length ? decimas / 10 : null, capturadas: capturadas.length, estado };
};

// ---------- Tabla de captura ----------
export const cellKey = (idAlumno, idMateria) => `${idAlumno}:${idMateria}`;

// Respuesta de GET /calificaciones -> { "alumno:materia": "8.5" } (texto, como en los inputs).
export const gridFrom = captura => {
	const grid = {};
	for (const alumno of captura?.alumnos || []) {
		for (const materia of captura.materias) grid[cellKey(alumno.id, materia.id)] = '';
	}
	for (const { id_alumno, id_materia, calificacion } of captura?.calificaciones || []) {
		const key = cellKey(id_alumno, id_materia);
		if (key in grid) grid[key] = formatCalificacion(calificacion);
	}
	return grid;
};

// Errores de las celdas escritas: { "alumno:materia": mensaje }.
export const gridErrors = grid => Object.fromEntries(
	Object.entries(grid).map(([key, text]) => [key, errorCalificacion(text)]).filter(([, message]) => message),
);

// Celdas que cambiaron respecto a lo guardado, listas para PUT /calificaciones. "8" y "8.0" son iguales;
// una celda que se vacía manda null (borrar). Solo se llama sin errores.
export const gridChanges = (original, draft) => Object.keys(draft)
	.filter(key => parseCalificacion(draft[key]) !== parseCalificacion(original[key]))
	.map(key => {
		const [idAlumno, idMateria] = key.split(':').map(Number);
		return { id_alumno: idAlumno, id_materia: idMateria, calificacion: parseCalificacion(draft[key]) };
	});

// Lo guardado con éxito sobre las calificaciones de la tabla: actualiza, agrega o quita (null).
export const aplicarCambios = (calificaciones, cambios) => {
	const porCelda = new Map((calificaciones || []).map(c => [cellKey(c.id_alumno, c.id_materia), c]));
	for (const cambio of cambios) {
		const key = cellKey(cambio.id_alumno, cambio.id_materia);
		if (cambio.calificacion === null) porCelda.delete(key);
		else porCelda.set(key, { ...cambio });
	}
	return [...porCelda.values()];
};

// ---------- Listas ----------
// "Semestre 2026-B · Parcial 1 (cerrado)"
export const describePeriodo = (ciclo, periodo) => `${ciclo.nombre} · ${periodo.nombre}${Number(periodo.abierto) ? '' : ' (cerrado)'}`;

// Historial: "7.0 → 8.5", "Se capturó 7.0", "Se borró 9.0".
export const describeCambio = ({ valor_anterior: antes, valor_nuevo: despues }) => {
	if (antes === null || antes === undefined) return `Se capturó ${formatCalificacion(despues)}`;
	if (despues === null || despues === undefined) return `Se borró ${formatCalificacion(antes)}`;
	return `${formatCalificacion(antes)} → ${formatCalificacion(despues)}`;
};

// Validación del formulario de materia y de ciclo (mismos límites que el backend).
export const validateMateria = ({ nombre }) => {
	const text = String(nombre ?? '').trim();
	if (!text) return { nombre: 'Escribe el nombre de la materia.' };
	if (text.length > 100) return { nombre: 'Usa como máximo 100 caracteres.' };
	return {};
};

export const validateCiclo = ({ nombre }) => {
	const text = String(nombre ?? '').trim();
	if (!text) return { nombre: 'Escribe el nombre del ciclo, por ejemplo "Semestre 2026-B".' };
	if (text.length > 60) return { nombre: 'Usa como máximo 60 caracteres.' };
	return {};
};

// "calificaciones-1A-Semestre-2026-B.pdf" (el mismo nombre que pone el backend; respaldo si no llega).
export const nombreReporteCalificaciones = ({ grado, ciclo }, extension) => {
	const limpio = text => String(text ?? '').normalize('NFC').replace(/[°º]/g, '').trim().replace(/\s+/g, '-');
	return `calificaciones-${limpio(grado) || 'grupo'}-${limpio(ciclo) || 'ciclo'}.${extension}`;
};

// Resumen de un alumno en el ciclo, con lo ya guardado (GET /calificaciones/reporte):
// promedio de todos los parciales capturados (un decimal) y estado general.
// Aprobado: todas sus materias aprobadas. Reprobado: alguna reprobada. Si no, Pendiente.
export const resumenAlumno = materias => {
	const parciales = (materias || []).flatMap(materia => (materia.parciales || []).filter(value => value !== null && value !== undefined));
	const decimas = parciales.reduce((total, value) => total + Math.round(Number(value) * 10), 0);
	const promedio = parciales.length ? Math.round(decimas / parciales.length) / 10 : null;
	const estados = (materias || []).map(materia => materia.estado);
	let estado = 'Pendiente';
	if (estados.includes('Reprobada')) estado = 'Reprobado';
	else if (estados.length && estados.every(value => value === 'Aprobada')) estado = 'Aprobado';
	return { promedio, estado };
};

// Alumnos para elegir boleta: los del grupo (o todos), activos primero y luego los dados de baja
// (baja: true), cada parte por nombre. Las calificaciones de una baja se siguen consultando.
export const alumnosParaBoleta = (alumnos, idGrupo) => (alumnos || [])
	.filter(alumno => !idGrupo || String(alumno.id_grupo) === String(idGrupo))
	.map(alumno => ({ ...alumno, baja: Number(alumno.activo) === 0 }))
	.sort((a, b) => a.baja - b.baja || String(a.nombre).localeCompare(String(b.nombre), 'es', { sensitivity: 'base' }));

// Materias de "Materias y ciclos": solo activas, salvo que se pida ver también las inactivas.
export const materiasVisibles = (materias, conInactivas = false) => (materias || []).filter(materia => conInactivas || Number(materia.activo));
