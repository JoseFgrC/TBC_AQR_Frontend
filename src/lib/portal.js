// Portal del alumno: validaciones y formatos (sin React, para probarlos solos).
import { validatePassword } from './cuentas.js';

export const ACTIVAR_HASH = '#/activar';
// Regla de la contraseña en palabras amables (la misma política del personal: 12+ caracteres).
export const PASSWORD_HINT_ALUMNO = 'Mínimo 12 caracteres. Una frase es fácil de recordar, por ejemplo "mi perro come tacos".';
export const OLVIDE_PASSWORD = 'Pídele a la dirección un código nuevo.';
export const SIN_CONEXION_QR = 'Sin conexión. Usa tu credencial impresa.';

// Mismo alfabeto que el backend (sin 0/O, 1/I/L).
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// Solo dígitos, máximo 6 ("12 34 56" -> "123456").
export const normalizeNumero = value => String(value ?? '').replace(/\D/g, '').slice(0, 6);

// "abcd efgh" -> "ABCD-EFGH" mientras se escribe; descarta lo que no puede ser parte del código.
export const normalizeCodigo = value => {
	const limpio = [...String(value ?? '').toUpperCase()].filter(c => ALFABETO.includes(c)).join('').slice(0, 8);
	return limpio.length > 4 ? `${limpio.slice(0, 4)}-${limpio.slice(4)}` : limpio;
};

const NUMERO_INVALIDO = 'Tu número de alumno tiene 6 dígitos; está en tu hoja de acceso.';

export const validateLoginAlumno = ({ numero, password }) => {
	const errors = {};
	if (normalizeNumero(numero).length !== 6) errors.numero = NUMERO_INVALIDO;
	if (!password) errors.password = 'Escribe tu contraseña.';
	return errors;
};

export const validateActivacion = ({ numero, codigo, password, confirmar }) => {
	const errors = {};
	if (normalizeNumero(numero).length !== 6) errors.numero = NUMERO_INVALIDO;
	if (normalizeCodigo(codigo).replace('-', '').length !== 8) errors.codigo = 'El código tiene 8 letras y números, por ejemplo ABCD-2345.';
	const problema = validatePassword(password);
	if (problema) errors.password = problema;
	else if (password !== confirmar) errors.confirmar = 'No coincide con la contraseña que escribiste arriba.';
	return errors;
};

// Estado de la cuenta (backend: estadoCuenta) -> texto y tono del badge para la directora.
export const ESTADOS_ACCESO = {
	sin_codigo: { label: 'Sin código', tone: 'muted' },
	pendiente: { label: 'Código pendiente', tone: 'warning' },
	vencido: { label: 'Código vencido', tone: 'muted' },
	activa: { label: 'Activa', tone: 'ok' },
	bloqueada: { label: 'Bloqueada', tone: 'danger' },
};
export const estadoAcceso = estado => ESTADOS_ACCESO[estado] ?? ESTADOS_ACCESO.sin_codigo;

// Estado de una materia (backend: 'Aprobada' | 'Reprobada' | 'Pendiente'): texto e ícono, no solo color.
export const ESTADOS_MATERIA = {
	Aprobada: { label: 'Aprobado', tone: 'ok', icon: '✓' },
	Reprobada: { label: 'Reprobado', tone: 'danger', icon: '✕' },
	Pendiente: { label: 'Pendiente', tone: 'muted', icon: '○' },
};
export const estadoMateria = estado => ESTADOS_MATERIA[estado] ?? ESTADOS_MATERIA.Pendiente;

// 8 -> "8.0"; null -> "—" (sin redondear: el backend ya manda décimas).
export const nota = value => (value === null || value === undefined ? '—' : Number(value).toFixed(1));

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// "2026-12" -> "Diciembre 2026"
export const formatMes = mes => {
	const [y, m] = String(mes || '').split('-').map(Number);
	if (!y || !m) return '';
	const nombre = MESES[m - 1];
	return `${nombre[0].toUpperCase()}${nombre.slice(1)} ${y}`;
};

// "2026-12" ± n meses -> "2027-01"
export const moverMes = (mes, delta) => {
	const [y, m] = String(mes).split('-').map(Number);
	const total = y * 12 + (m - 1) + delta;
	return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
};

// "2026-12-22" -> { dia: "lunes", fecha: "22 de diciembre" }
export const formatDia = fecha => {
	const [y, m, d] = String(fecha).split('-').map(Number);
	const weekday = DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
	return { dia: weekday, fecha: `${d} de ${MESES[m - 1]}` };
};

// Un día de la asistencia -> resumen en palabras (texto + tono), para la lista del mes.
export const resumenDia = dia => {
	if (dia.sin_clases) return { label: dia.sin_clases, tone: 'muted' };
	if (dia.falta) return { label: 'Falta', tone: 'danger' };
	if (!dia.entrada) return { label: 'Sin registro aún', tone: 'muted' };
	if (dia.entrada.estado === 'retardo') return { label: 'Retardo', tone: 'warning' };
	return { label: 'Asistió', tone: 'ok' };
};

// Texto de la entrada o salida: "13:05 · retardo"
export const registroTexto = (registro, tipo) => {
	if (!registro) return tipo === 'salida' ? 'Sin salida' : 'Sin entrada';
	if (registro.estado === 'retardo' || registro.estado === 'anticipada') return `${registro.hora} · ${registro.estado}`;
	return registro.hora;
};
