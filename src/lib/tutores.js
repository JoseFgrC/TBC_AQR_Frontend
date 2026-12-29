import { normalize } from './format.js';

export const telegramStatus = padre => {
	if (!Number(padre?.telegram_vinculado)) return { kind: 'sin', label: 'Sin Telegram vinculado' };
	return Number(padre.notificaciones_activas)
		? { kind: 'activo', label: 'Recibe avisos por Telegram' }
		: { kind: 'pausado', label: 'Telegram vinculado, avisos pausados' };
};

export const filterPadres = (padres, { search = '', telegram = '' } = {}) => {
	const term = normalize(search.trim());
	return (padres || []).filter(padre => {
		const kind = telegramStatus(padre).kind;
		// 'vinculado' incluye a los que tienen los avisos desactivados ('pausado').
		if (telegram === 'vinculado' ? kind === 'sin' : telegram && kind !== telegram) return false;
		return !term || normalize(`${padre.nombre} ${padre.telefono ?? ''} ${padre.alumnos ?? ''}`).includes(term);
	});
};

export const validatePadre = ({ nombre, telefono }) => {
	const errors = {};
	if (!String(nombre || '').trim()) errors.nombre = 'Escribe el nombre del tutor.';
	else if (nombre.length > 150) errors.nombre = 'Usa como máximo 150 caracteres.';
	if (String(telefono || '').length > 20) errors.telefono = 'Usa como máximo 20 caracteres.';
	return errors;
};

export const validateChatId = value => {
	const text = String(value || '').trim();
	if (!text) return 'Escribe el chat ID de Telegram.';
	if (text.length > 50) return 'Usa como máximo 50 caracteres.';
	if (!/^-?\d{1,20}$/.test(text)) return 'El chat ID es un número (por ejemplo 123456789).';
	return null;
};
