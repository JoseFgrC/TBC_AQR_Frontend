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

// Semestre: nombre y fechas (mismos límites que el backend; el fin debe ser posterior al inicio).
export const validateSemestre = ({ nombre, fecha_inicio: inicio, fecha_fin: fin }) => {
	const errors = {};
	const text = String(nombre ?? '').trim();
	if (!text) errors.nombre = 'Escribe el nombre del semestre, por ejemplo "Feb – Jul 2027".';
	else if (text.length > 60) errors.nombre = 'Usa como máximo 60 caracteres.';
	if (!inicio) errors.fecha_inicio = 'Elige la fecha de inicio.';
	if (!fin) errors.fecha_fin = 'Elige la fecha de fin.';
	else if (inicio && fin <= inicio) errors.fecha_fin = 'La fecha de fin debe ser posterior a la de inicio.';
	return errors;
};

// "calificaciones-1-Ago-2026-Ene-2027.pdf" (el mismo nombre que pone el backend; respaldo si no llega).
export const limpiarNombre = text => String(text ?? '').normalize('NFC').replace(/[°º]/g, '').replace(/[–—]/g, '-')
	.trim().replace(/\s+/g, '-').replace(/-{2,}/g, '-');
export const nombreReporteCalificaciones = ({ grado, semestre }, extension, prefijo = 'calificaciones') =>
	`${prefijo}-${limpiarNombre(grado) || 'grupo'}-${limpiarNombre(semestre) || 'semestre'}.${extension}`;

// Resumen de un alumno en el semestre, con lo ya guardado (GET /calificaciones/reporte):
// promedio de todos los parciales capturados (un decimal, sin redondear: igual que el backend) y estado general.
// Aprobado: todas sus materias aprobadas. Reprobado: alguna reprobada. Si no, Pendiente.
export const resumenAlumno = materias => {
	const parciales = (materias || []).flatMap(materia => (materia.parciales || []).filter(value => value !== null && value !== undefined));
	const decimas = parciales.reduce((total, value) => total + Math.round(Number(value) * 10), 0);
	const promedio = parciales.length ? Math.floor(decimas / parciales.length) / 10 : null;
	const estados = (materias || []).map(materia => materia.estado);
	let estado = 'Pendiente';
	if (estados.includes('Reprobada')) estado = 'Reprobado';
	else if (estados.length && estados.every(value => value === 'Aprobada')) estado = 'Aprobado';
	return { promedio, estado };
};

// Catálogo de materias: solo activas, salvo que se pida ver también las inactivas.
export const materiasVisibles = (materias, conInactivas = false) => (materias || []).filter(materia => conInactivas || Number(materia.activo));

// ---------- Semestres ----------
export const ESTADOS_SEMESTRE = {
	actual: { label: 'Actual', tone: 'ok' },
	proximo: { label: 'Próximo', tone: 'info' },
	terminado: { label: 'Terminado', tone: 'muted' },
};
export const estadoSemestre = estado => ESTADOS_SEMESTRE[estado] ?? ESTADOS_SEMESTRE.terminado;

// El actual; si no hay, el más reciente (la lista llega del más reciente al más antiguo).
export const semestrePorDefecto = semestres => (semestres || []).find(item => item.estado === 'actual') ?? semestres?.[0] ?? null;

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const pad = n => String(n).padStart(2, '0');
const iso = (anio, mes, dia) => `${anio}-${pad(mes)}-${pad(dia)}`;
const ultimoDia = (anio, mes) => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

// "Feb – Jul 2027" (mismo año) o "Ago 2026 – Ene 2027".
export const nombreSemestre = (inicio, fin) => {
	const [ai, mi] = inicio.split('-').map(Number);
	const [af, mf] = fin.split('-').map(Number);
	return ai === af ? `${MESES[mi - 1]} – ${MESES[mf - 1]} ${af}` : `${MESES[mi - 1]} ${ai} – ${MESES[mf - 1]} ${af}`;
};

// Semestre de 6 meses que empieza el 1 del mes dado: Feb -> Feb–Jul; Ago -> Ago–Ene.
const semestreDesde = (anio, mes) => {
	const finMes = ((mes + 4) % 12) + 1;
	const finAnio = finMes < mes ? anio + 1 : anio;
	return { fecha_inicio: iso(anio, mes, 1), fecha_fin: iso(finAnio, finMes, ultimoDia(finAnio, finMes)) };
};

// El semestre que empieza después de la fecha de fin dada, alineado al siguiente febrero o agosto
// (los semestres del Telebachillerato).
const semestreSiguiente = fechaFin => {
	const [anio, mes] = fechaFin.split('-').map(Number);
	const [a, m] = mes === 12 ? [anio + 1, 1] : [anio, mes + 1];
	if (m <= 2) return semestreDesde(a, 2);
	if (m <= 8) return semestreDesde(a, 8);
	return semestreDesde(a + 1, 2);
};

// El semestre que contiene hoy: Ago–Ene (enero es del que empezó el año anterior) o Feb–Jul.
const semestreDeHoy = hoy => {
	const anio = hoy.getFullYear();
	const mes = hoy.getMonth() + 1;
	if (mes >= 8) return semestreDesde(anio, 8);
	if (mes === 1) return semestreDesde(anio - 1, 8);
	return semestreDesde(anio, 2);
};

// Sugerencia para "Nuevo semestre": el que sigue al más reciente (Ago–Ene -> Feb–Jul -> Ago–Ene) o, si no hay,
// el que contiene hoy. El nombre no repite uno existente.
export const sugerirSemestre = (semestres, hoy = new Date()) => {
	const ultimo = [...(semestres || [])].sort((a, b) => String(b.fecha_fin).localeCompare(String(a.fecha_fin)))[0];
	const fechas = ultimo?.fecha_fin ? semestreSiguiente(ultimo.fecha_fin) : semestreDeHoy(hoy);
	const usados = new Set((semestres || []).map(item => normalizarTexto(item.nombre)));
	const base = nombreSemestre(fechas.fecha_inicio, fechas.fecha_fin);
	let nombre = base;
	for (let n = 2; usados.has(normalizarTexto(nombre)); n++) nombre = `${base} (${n})`;
	return { nombre, ...fechas };
};

// ---------- Materias: pegar varias a la vez ----------
// Igual que el índice único de la BD: sin distinguir mayúsculas, acentos ni espacios repetidos.
export const normalizarTexto = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const MAX_MATERIAS_LOTE = 50;

// Un renglón por materia -> [{ nombre, estado: nueva | existente | repetida | vacia | larga }].
// Los renglones vacíos al final no cuentan.
export const parsearMateriasLote = (texto, existentes = []) => {
	const lineas = String(texto ?? '').split(/\r?\n/);
	while (lineas.length && !lineas[lineas.length - 1].trim()) lineas.pop();
	const catalogo = new Set(existentes.map(materia => normalizarTexto(materia.nombre)));
	const vistas = new Set();
	return lineas.map(linea => {
		const nombre = linea.trim().replace(/\s+/g, ' ');
		const clave = normalizarTexto(nombre);
		let estado = 'nueva';
		if (!nombre) estado = 'vacia';
		else if (nombre.length > 100) estado = 'larga';
		else if (vistas.has(clave)) estado = 'repetida';
		else if (catalogo.has(clave)) estado = 'existente';
		if (nombre) vistas.add(clave);
		return { nombre, estado };
	});
};

// ---------- Cuadrícula materias x grupos de un semestre ----------
export const claveAsignacion = (idMateria, idGrupo) => `${idMateria}:${idGrupo}`;
export const asignacionesDe = materias => new Set((materias || []).flatMap(materia => materia.grupos.map(grupo => claveAsignacion(materia.id, grupo.id))));
export const cambiosAsignacion = (original, draft) => [...draft].filter(key => !original.has(key)).length + [...original].filter(key => !draft.has(key)).length;
export const asignacionesParaGuardar = draft => [...draft].map(key => {
	const [idMateria, idGrupo] = key.split(':').map(Number);
	return { id_materia: idMateria, id_grupo: idGrupo };
});
// "Todos" de una fila o columna: si ya están todas marcadas, las quita; si no, las marca.
export const alternarTodos = (draft, claves) => {
	const next = new Set(draft);
	const todas = claves.length > 0 && claves.every(key => next.has(key));
	for (const key of claves) { if (todas) next.delete(key); else next.add(key); }
	return next;
};

// ---------- Filtros (Boletas y portal) ----------
export const FILTROS_BOLETAS = [
	{ id: 'todos', label: 'Todos' },
	{ id: 'reprobadas', label: 'Con reprobadas' },
	{ id: 'pendientes', label: 'Con pendientes' },
	{ id: 'aprobado', label: 'Todo aprobado' },
];
export const FILTROS_MATERIAS = [
	{ id: 'todas', label: 'Todas' },
	{ id: 'Aprobada', label: 'Aprobadas' },
	{ id: 'Reprobada', label: 'Reprobadas' },
	{ id: 'Pendiente', label: 'Pendientes' },
];
// A partir de cuántas materias se ofrece la búsqueda en el portal.
export const BUSCAR_DESDE = 7;

export const filtrarMaterias = (materias, filtro = 'todas', q = '') => {
	const buscado = normalizarTexto(q);
	return (materias || []).filter(materia => (filtro === 'todas' || materia.estado === filtro)
		&& (!buscado || normalizarTexto(materia.nombre).includes(buscado)));
};

// Chips de la tarjeta de un alumno en Boletas.
export const chipsAlumno = alumno => {
	if (!alumno.materias?.length) return [{ label: 'Sin materias', tone: 'muted' }];
	const chips = [];
	if (alumno.reprobadas) chips.push({ label: `${alumno.reprobadas} ${alumno.reprobadas === 1 ? 'reprobada' : 'reprobadas'}`, tone: 'danger' });
	if (alumno.pendientes) chips.push({ label: `${alumno.pendientes} ${alumno.pendientes === 1 ? 'pendiente' : 'pendientes'}`, tone: 'muted' });
	if (!chips.length) chips.push({ label: 'Todo aprobado', tone: 'ok' });
	return chips;
};

// Boletas: mismo criterio que el backend (calificaciones.service.js) para filtrar en pantalla sin volver a pedir.
export const cumpleFiltroBoleta = (alumno, estado) => {
	if (estado === 'reprobadas') return alumno.reprobadas > 0;
	if (estado === 'pendientes') return alumno.pendientes > 0;
	if (estado === 'aprobado') return alumno.materias.length > 0 && alumno.aprobadas === alumno.materias.length;
	return true;
};
export const filtrarBoletas = (alumnos, estado = 'todos', q = '') => {
	const buscado = normalizarTexto(q);
	return (alumnos || []).filter(alumno => cumpleFiltroBoleta(alumno, estado) && (!buscado || normalizarTexto(alumno.nombre).includes(buscado)));
};

// "1 ago 2026 al 31 ene 2027" (corto, para la barra del semestre y las tarjetas).
const MESES_CORTOS = MESES.map(mes => mes.toLowerCase());
const fechaCorta = fecha => {
	const [anio, mes, dia] = String(fecha ?? '').split('-').map(Number);
	return anio && mes && dia ? `${dia} ${MESES_CORTOS[mes - 1]} ${anio}` : '';
};
export const rangoSemestre = ({ fecha_inicio: inicio, fecha_fin: fin }) => `${fechaCorta(inicio)} al ${fechaCorta(fin)}`;
