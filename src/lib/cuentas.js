import { describeApiError, fieldErrors } from './apiErrors.js';

// Reglas de auth.schemas.js: nombre ≤ 100, email válido ≤ 150, contraseña de 12 a 100 (el backend
// además rechaza las muy comunes y su mensaje se muestra tal cual).
export const validatePassword = value => {
	const text = String(value || '');
	if (!text) return 'Escribe una contraseña.';
	if (text.length < 12) return 'Usa al menos 12 caracteres.';
	if (text.length > 100) return 'Usa como máximo 100 caracteres.';
	return null;
};

export const validateCuenta = ({ nombre, email, password }) => {
	const errors = {};
	if (!String(nombre || '').trim()) errors.nombre = 'Escribe el nombre de la persona o del puesto.';
	else if (nombre.length > 100) errors.nombre = 'Usa como máximo 100 caracteres.';
	if (!/^\S+@\S+\.\S+$/.test(String(email || '').trim())) errors.email = 'Escribe un correo completo, por ejemplo entrada@escuela.com.';
	else if (email.length > 150) errors.email = 'Usa como máximo 150 caracteres.';
	const password_ = validatePassword(password);
	if (password_) errors.password = password_;
	return errors;
};

export const validateCambioPassword = ({ actual, nueva, confirmar }) => {
	const errors = {};
	if (!actual) errors.actual = 'Escribe tu contraseña actual.';
	const nueva_ = validatePassword(nueva);
	if (nueva_) errors.nueva = nueva_;
	else if (nueva !== confirmar) errors.confirmar = 'No coincide con la contraseña nueva.';
	return errors;
};

// Error del backend al cambiar la contraseña -> { errors, message } del formulario. Si solo falla la
// contraseña actual, basta el error junto al campo.
export const erroresCambioPassword = error => {
	const errors = fieldErrors(error, { password_actual: 'actual', password_nueva: 'nueva' });
	if (/contraseña actual no es correcta/i.test(error.message)) errors.actual = 'La contraseña actual no es correcta.';
	const message = errors.actual && Object.keys(errors).length === 1 ? '' : describeApiError(error);
	return { errors, message };
};

export const isActiva = cuenta => cuenta?.activo === true || Number(cuenta?.activo) === 1;
