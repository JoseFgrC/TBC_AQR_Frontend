// Catálogo de grupos (GET /api/grupos): uno por grado, { id, grado 1-6, nombre "1°", activo, total_alumnos, materias }.
// Los formularios eligen el grupo de esta lista (id); nunca se escribe como texto.
export const GRADOS = [1, 2, 3, 4, 5, 6];

export const isActivo = grupo => grupo?.activo === true || Number(grupo?.activo) === 1;

// Nombre como lo arma la BD: 3 -> "3°".
export const nombreGrupo = grado => `${grado}°`;

const porGrado = (a, b) => a.grado - b.grado;

// Opciones para un <select>: los activos en orden; si el valor actual es de un grupo inactivo,
// también aparece (marcado) para no perderlo al editar. conInactivos (filtros de consulta y
// reportes): después de los activos, todos los desactivados, para ver su historial.
export const opcionesGrupo = (grupos, actual = null, { conInactivos = false } = {}) => {
	const lista = (grupos || []).filter(grupo => conInactivos || isActivo(grupo) || String(grupo.id) === String(actual ?? ''));
	return lista.sort((a, b) => isActivo(b) - isActivo(a) || porGrado(a, b));
};

// "6°C (desactivado)" para las opciones de un grupo inactivo.
export const etiquetaGrupo = grupo => `${grupo.nombre}${isActivo(grupo) ? '' : ' (desactivado)'}`;

export const nombreDe = (grupos, id) => (grupos || []).find(grupo => String(grupo.id) === String(id))?.nombre ?? '';

// Filtros de la lista de Grupos: solo activos por defecto.
const FILTRO_ESTADO = {
	todos: () => true,
	inactivos: grupo => !isActivo(grupo),
	activos: isActivo,
};
export const filtrarGrupos = (grupos, { estado = 'activos' } = {}) => (grupos || [])
	.filter(FILTRO_ESTADO[estado] ?? isActivo)
	.sort(porGrado);

export const validateGrupo = ({ grado }, grupos = [], id = null) => {
	const errors = {};
	if (!GRADOS.includes(Number(grado))) errors.grado = 'Elige el grado (1 a 6).';
	else if ((grupos || []).some(grupo => grupo.grado === Number(grado) && String(grupo.id) !== String(id ?? ''))) {
		errors.grado = `Ya existe el grupo ${nombreGrupo(grado)}.`;
	}
	return errors;
};

// Aviso después de mover o promover (respuesta { movidos, conservan_grupo }). Al promover, quien ya tiene
// calificaciones en el semestre actual conserva ahí su grupo anterior (inscripciones): se le sigue capturando en él.
export const avisoMovidos = ({ movidos, conservan_grupo: conservan = 0 }, destino, origen) => {
	const pasaron = `${movidos} ${movidos === 1 ? 'alumno pasó' : 'alumnos pasaron'} a ${destino}.`;
	if (!conservan) return pasaron;
	return `${pasaron} ${conservan} ${conservan === 1 ? 'ya tiene' : 'ya tienen'} calificaciones este semestre: sus calificaciones de este semestre se siguen capturando en ${origen}.`;
};
