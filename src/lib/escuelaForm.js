// Formulario de Datos de la escuela (mismas reglas que escuela.schema.js del backend).
export const TURNOS = [['matutino', 'Matutino'], ['vespertino', 'Vespertino'], ['nocturno', 'Nocturno'], ['mixto', 'Mixto']];
export const CCT = /^\d{2}[A-Z]{3}\d{4}[A-Z]$/;

export const formEscuela = escuela => ({
	nombre: escuela?.nombre ?? '',
	nombre_corto: escuela?.nombre_corto ?? '',
	cct: escuela?.cct ?? '',
	direccion: escuela?.direccion ?? '',
	turno: escuela?.turno ?? '',
});

export const cambiosEscuela = (escuela, form) => {
	const original = formEscuela(escuela);
	return Object.keys(original).some(key => String(form[key] ?? '').trim() !== String(original[key] ?? '').trim());
};

export const validateEscuela = ({ nombre, nombre_corto, cct, direccion }) => {
	const errors = {};
	if (!String(nombre || '').trim()) errors.nombre = 'Escribe el nombre completo de la escuela.';
	else if (nombre.length > 150) errors.nombre = 'Usa como máximo 150 caracteres.';
	if (!String(nombre_corto || '').trim()) errors.nombre_corto = 'Escribe un nombre corto, por ejemplo "TBC 1".';
	else if (nombre_corto.length > 40) errors.nombre_corto = 'Usa como máximo 40 caracteres.';
	if (cct && !CCT.test(cct.trim().toUpperCase())) errors.cct = 'La CCT tiene 10 caracteres, por ejemplo 06ETK0001Q.';
	if (direccion && direccion.length > 255) errors.direccion = 'Usa como máximo 255 caracteres.';
	return errors;
};
