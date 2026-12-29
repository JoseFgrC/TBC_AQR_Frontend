import { request } from './client.js';

// Segmento de URL seguro para ids y fechas.
const seg = value => encodeURIComponent(String(value));

// ---------- Auth y cuentas (ENDPOINTS_POSTMAN 2.x) ----------
export const login = (email, password) =>
	request('/api/auth/login', { method: 'POST', body: { email, password }, auth: false });

export const registrarEscaner = ({ nombre, email, password }) =>
	request('/api/auth/registro', { method: 'POST', body: { nombre, email, password } });

export const listUsuarios = () => request('/api/auth/usuarios');

export const setEstadoUsuario = (id, activo) =>
	request(`/api/auth/usuarios/${seg(id)}/estado`, { method: 'PATCH', body: { activo } });

export const restablecerPassword = (id, password) =>
	request(`/api/auth/usuarios/${seg(id)}/password`, { method: 'PATCH', body: { password } });

// Cierra la sesión en el servidor: los tokens de la cuenta dejan de servir en todos sus dispositivos.
export const logout = () => request('/api/auth/logout', { method: 'POST', avisar401: false });

// La directora cierra todas las sesiones de otra cuenta (p. ej. un celular perdido).
export const cerrarSesionesUsuario = id => request(`/api/auth/usuarios/${seg(id)}/sesiones/cerrar`, { method: 'POST' });

// Devuelve { accessToken, user }: el token anterior deja de servir y hay que guardar el nuevo.
export const cambiarPassword = (passwordActual, passwordNueva) =>
	request('/api/auth/password', { method: 'PATCH', body: { password_actual: passwordActual, password_nueva: passwordNueva } });

// ---------- Recuperar contraseña por correo o Telegram (10.x) ----------
// Sin token: se usan desde el login. La respuesta de solicitar es la misma exista o no la cuenta.
// { correo, telegram }: qué opciones hay en este servidor (correo solo si SMTP está configurado).
export const getOpcionesRecuperacion = () => request('/api/auth/recuperar/opciones', { auth: false });

// canal 'correo' se manda; cualquier otro (o ninguno) es Telegram, el predeterminado del backend.
export const solicitarCodigoRecuperacion = (email, canal) =>
	request('/api/auth/recuperar/solicitar', { method: 'POST', body: { email, ...(canal === 'correo' ? { canal } : {}) }, auth: false });

export const confirmarRecuperacion = ({ email, codigo, password }) =>
	request('/api/auth/recuperar/confirmar', { method: 'POST', body: { email, codigo, password }, auth: false });

// Telegram de la propia cuenta (solo directora): { vinculado, vinculado_en }
export const getMiTelegram = () => request('/api/auth/telegram');

// Pide la contraseña actual. { url: https://t.me/<bot>?start=adm_<código>, qrDataUrl, expira }: un solo uso, 15 min.
export const crearEnlaceMiTelegram = password => request('/api/auth/telegram/enlace', { method: 'POST', body: { password } });

export const desvincularMiTelegram = () => request('/api/auth/telegram', { method: 'DELETE' });

// ---------- Tutores (3.x) ----------
export const listPadres = () => request('/api/padres');

export const getPadre = id => request(`/api/padres/${seg(id)}`);

export const createPadre = ({ nombre, telefono }) =>
	request('/api/padres', { method: 'POST', body: { nombre, ...(telefono ? { telefono } : {}) } });

export const setNotificacionesPadre = (id, activo) =>
	request(`/api/padres/${seg(id)}/notificaciones`, { method: 'PATCH', body: { activo } });

export const crearEnlaceTelegram = id => request(`/api/padres/${seg(id)}/telegram/enlace`, { method: 'POST' });

export const vincularTelegram = (id, chatId) =>
	request(`/api/padres/${seg(id)}/telegram`, { method: 'PATCH', body: { telegram_chat_id: chatId } });

export const desvincularTelegram = id => request(`/api/padres/${seg(id)}/telegram`, { method: 'DELETE' });

// ---------- Grupos (12.x, solo directora) ----------
// Uno por grado: { id, grado, nombre "1°", activo, total_alumnos, materias } — no se borran: se desactivan.
export const listGrupos = () => request('/api/grupos');

export const getGrupo = id => request(`/api/grupos/${seg(id)}`);

export const createGrupo = ({ grado }) => request('/api/grupos', { method: 'POST', body: { grado: Number(grado) } });

export const updateGrupo = (id, { grado }) => request(`/api/grupos/${seg(id)}`, { method: 'PUT', body: { grado: Number(grado) } });

export const setEstadoGrupo = (id, activo) => request(`/api/grupos/${seg(id)}/estado`, { method: 'PATCH', body: { activo } });

// Mueve uno o varios alumnos a otro grupo activo -> { movidos }.
export const moverAlumnos = (alumnos, idGrupo) =>
	request('/api/grupos/mover', { method: 'POST', body: { alumnos: alumnos.map(Number), id_grupo: Number(idGrupo) } });

// Cambio de ciclo: todos los alumnos activos del grupo pasan a otro -> { movidos }.
export const promoverGrupo = (id, idGrupo) =>
	request(`/api/grupos/${seg(id)}/promover`, { method: 'POST', body: { id_grupo: Number(idGrupo) } });

// ---------- Alumnos (4.x) ----------
export const listAlumnos = ({ search, page, limit } = {}) => request('/api/alumnos', { query: { search, page, limit } });

// El backend no filtra por grupo ni por estado: se trae la lista completa (páginas de 100, su máximo)
// y la búsqueda y los filtros se hacen en el navegador.
export const listAllAlumnos = async () => {
	const items = [];
	for (let page = 1; ; page++) {
		const data = await listAlumnos({ page, limit: 100 });
		items.push(...(data?.items || []));
		if (!data?.items?.length || items.length >= (data.total ?? 0)) return items;
	}
};

export const getAlumno = id => request(`/api/alumnos/${seg(id)}`);

// idGrupo: un grupo activo del catálogo (obligatorio).
export const createAlumno = ({ nombre, idGrupo, tutores }) =>
	request('/api/alumnos', { method: 'POST', body: { nombre, id_grupo: Number(idGrupo), ...(tutores?.length ? { tutores } : {}) } });

// Solo los campos que cambian: nombre, id_grupo, activo.
export const updateAlumno = (id, changes) => request(`/api/alumnos/${seg(id)}`, { method: 'PUT', body: changes });

export const uploadFotoAlumno = (id, file) => {
	const form = new FormData();
	form.append('foto', file);
	return request(`/api/alumnos/${seg(id)}/foto`, { method: 'POST', body: form });
};

export const asignarTutor = (id, { id_padre, parentesco }) =>
	request(`/api/alumnos/${seg(id)}/tutores`, { method: 'POST', body: { id_padre: Number(id_padre), ...(parentesco ? { parentesco } : {}) } });

export const quitarTutor = (id, padreId) =>
	request(`/api/alumnos/${seg(id)}/tutores/${seg(padreId)}`, { method: 'DELETE' });

// ---------- Credenciales (5.x) ----------
export const getCredencial = alumnoId => request(`/api/credenciales/${seg(alumnoId)}`);

export const descargarCredencialPdf = alumnoId =>
	request(`/api/credenciales/${seg(alumnoId)}/pdf`, { responseType: 'blob' });

// Sin grupo: todos los alumnos activos.
export const descargarLotePdf = idGrupo =>
	request('/api/credenciales/lote/pdf', { query: { id_grupo: idGrupo }, responseType: 'blob' });

export const regenerarCredencial = (alumnoId, motivo) =>
	request(`/api/credenciales/${seg(alumnoId)}/regenerar`, { method: 'POST', body: motivo ? { motivo } : {} });

export const historialCredencial = alumnoId => request(`/api/credenciales/${seg(alumnoId)}/historial`);

// ---------- Asistencias (6.x) ----------
export const escanear = token =>
	request('/api/asistencias/escanear', { method: 'POST', body: { token } });

// Cada fila trae id, alumno, grado, tipo, estado, hora_programada y fecha_hora (sp_historial_asistencias;
// el txt solo documenta los primeros cuatro y la fecha).
export const getHistorial = ({ desde, hasta, alumnoId } = {}) =>
	request('/api/asistencias/historial', { query: { desde, hasta, alumnoId } });

// Resumen de un día: { fecha, sin_clases, inscritos, presentes, retardos, salidas, anticipadas, sin_entrada }.
export const getResumenDia = fecha => request('/api/asistencias/resumen', { query: { fecha } });

export const getReporte = ({ desde, hasta, alumnoId } = {}) =>
	request('/api/asistencias/reporte', { query: { desde, hasta, alumnoId } });

// Reporte descargable con los mismos filtros más el grupo (id_grupo; el backend filtra aquí).
// Devuelven { blob, filename }.
export const descargarReportePdf = ({ desde, hasta, alumnoId, idGrupo } = {}) =>
	request('/api/asistencias/reporte/pdf', { query: { desde, hasta, alumnoId, id_grupo: idGrupo }, responseType: 'blob' });

export const descargarReporteCsv = ({ desde, hasta, alumnoId, idGrupo } = {}) =>
	request('/api/asistencias/reporte/csv', { query: { desde, hasta, alumnoId, id_grupo: idGrupo }, responseType: 'blob', accept: 'text/csv' });

// ---------- Horarios (9.x) ----------
export const getHorarioDia = fecha => request('/api/horarios/dia', { query: { fecha } });

export const getHorarios = () => request('/api/horarios');

// { lunes: { entrada, salida } | null, ... } solo con los días que cambian.
export const guardarSemana = semana => request('/api/horarios/semana', { method: 'PUT', body: semana });

export const actualizarConfiguracion = changes => request('/api/horarios/configuracion', { method: 'PATCH', body: changes });

export const listDiasEspeciales = ({ desde, hasta } = {}) =>
	request('/api/horarios/dias-especiales', { query: { desde, hasta } });

export const guardarDiaEspecial = (fecha, { tipo, hora_entrada, hora_salida, descripcion }) =>
	request(`/api/horarios/dias-especiales/${seg(fecha)}`, {
		method: 'PUT',
		body: {
			tipo,
			...(tipo === 'horario_especial' ? { hora_entrada, hora_salida } : {}),
			...(descripcion ? { descripcion } : {}),
		},
	});

export const eliminarDiaEspecial = fecha =>
	request(`/api/horarios/dias-especiales/${seg(fecha)}`, { method: 'DELETE' });

// ---------- Calificaciones (11.x, solo directora) ----------
// Materias: { id, nombre, activo, grupos: [{ id, nombre }] }. Al guardar, grupos es la lista completa de ids.
export const listMaterias = () => request('/api/calificaciones/materias');

export const createMateria = ({ nombre, grupos }) =>
	request('/api/calificaciones/materias', { method: 'POST', body: { nombre, grupos } });

export const updateMateria = (id, changes) =>
	request(`/api/calificaciones/materias/${seg(id)}`, { method: 'PUT', body: changes });

// Ciclos con sus 3 parciales: { id, nombre, periodos: [{ id, numero, nombre, abierto }] }.
export const listCiclos = () => request('/api/calificaciones/ciclos');

export const createCiclo = nombre => request('/api/calificaciones/ciclos', { method: 'POST', body: { nombre } });

export const setPeriodoAbierto = (id, abierto) =>
	request(`/api/calificaciones/periodos/${seg(id)}`, { method: 'PATCH', body: { abierto } });

// Tabla de captura: { periodo, alumnos, materias, calificaciones: [{ id_alumno, id_materia, calificacion }] }.
export const getCaptura = ({ idGrupo, idPeriodo }) =>
	request('/api/calificaciones', { query: { id_grupo: idGrupo, id_periodo: idPeriodo } });

// Lote del parcial (todo o nada): [{ id_alumno, id_materia, calificacion | null }] -> { cambios }.
export const guardarCalificaciones = (idPeriodo, calificaciones) =>
	request('/api/calificaciones', { method: 'PUT', body: { id_periodo: Number(idPeriodo), calificaciones } });

export const getBoleta = (alumnoId, idCiclo) =>
	request(`/api/calificaciones/alumno/${seg(alumnoId)}`, { query: { id_ciclo: idCiclo } });

export const getHistorialCalificaciones = alumnoId =>
	request('/api/calificaciones/historial', { query: { id_alumno: alumnoId } });

// Reporte del grupo en un ciclo (JSON): alumnos con suma y estado por materia.
export const getReporteCalificaciones = ({ idGrupo, idCiclo }) =>
	request('/api/calificaciones/reporte', { query: { id_grupo: idGrupo, id_ciclo: idCiclo } });

// Reporte del grupo en un ciclo. Devuelven { blob, filename }.
export const descargarCalificacionesPdf = ({ idGrupo, idCiclo }) =>
	request('/api/calificaciones/reporte/pdf', { query: { id_grupo: idGrupo, id_ciclo: idCiclo }, responseType: 'blob' });

export const descargarCalificacionesCsv = ({ idGrupo, idCiclo }) =>
	request('/api/calificaciones/reporte/csv', { query: { id_grupo: idGrupo, id_ciclo: idCiclo }, responseType: 'blob', accept: 'text/csv' });

// ---------- Mi perfil del personal (2.x) ----------
// Solo el nombre. Devuelve { accessToken, user }: el nombre viaja en el token, hay que guardar el nuevo.
export const actualizarPerfil = nombre => request('/api/auth/perfil', { method: 'PATCH', body: { nombre } });

// ---------- Acceso al portal del alumno (13.x, directora) ----------
// [{ id_alumno, numero, estado: sin_codigo|pendiente|vencido|activa|bloqueada, bloqueo_temporal, acceso_activo, ultimo_acceso, codigo_vence }]
export const listAccesos = idGrupo => request('/api/alumnos/acceso', { query: { id_grupo: idGrupo } });

export const getAcceso = alumnoId => request(`/api/alumnos/${seg(alumnoId)}/acceso`);

export const setAcceso = (alumnoId, activo) => request(`/api/alumnos/${seg(alumnoId)}/acceso`, { method: 'PATCH', body: { activo } });

// Código nuevo (revoca la contraseña y las sesiones del alumno): { numero, codigo, vence }. Solo se ve esta vez.
export const generarCodigoAcceso = alumnoId => request(`/api/alumnos/${seg(alumnoId)}/acceso/codigo`, { method: 'POST' });

// PDF con las hojas recortables (genera códigos nuevos): { idAlumno } o { idGrupo, incluirActivas }.
export const descargarHojasAcceso = ({ idAlumno, idGrupo, incluirActivas = false }) => request('/api/alumnos/acceso/hojas', {
	method: 'POST',
	body: idAlumno ? { id_alumno: Number(idAlumno) } : { id_grupo: Number(idGrupo), incluir_activas: Boolean(incluirActivas) },
	responseType: 'blob',
});

// ---------- Portal del alumno (14.x, sesión del alumno) ----------
// El id del alumno nunca se manda: el backend lo toma del token.
export const loginAlumno = (numero, password) =>
	request('/api/alumno/login', { method: 'POST', body: { numero, password }, auth: false });

export const activarCuentaAlumno = ({ numero, codigo, password }) =>
	request('/api/alumno/activar', { method: 'POST', body: { numero, codigo, password }, auth: false });

export const logoutAlumno = () => request('/api/alumno/logout', { method: 'POST', avisar401: false });

export const cambiarPasswordAlumno = (passwordActual, passwordNueva) =>
	request('/api/alumno/password', { method: 'PATCH', body: { password_actual: passwordActual, password_nueva: passwordNueva } });

// { alumno: { nombre, grupo, numero, foto_url }, escuela, qr: { qrDataUrl, vigencia_s } }: QR nuevo en cada llamada.
export const getMiCredencial = () => request('/api/alumno/credencial');

// { ciclos, ciclo, parciales: [{ numero, nombre, cerrado }], materias, resumen }
export const getMisCalificaciones = idCiclo => request('/api/alumno/calificaciones', { query: { id_ciclo: idCiclo } });

export const descargarMiBoleta = idCiclo => request('/api/alumno/calificaciones/pdf', { query: { id_ciclo: idCiclo }, responseType: 'blob' });

// { mes, mes_actual, resumen: { asistidos, retardos, faltas, anticipadas }, dias: [...] }
export const getMiAsistencia = mes => request('/api/alumno/asistencia', { query: { mes } });

// Escaneo con confirmación de la salida anticipada (el backend responde 409 para preguntar).
export const escanearConfirmando = token =>
	request('/api/asistencias/escanear', { method: 'POST', body: { token, confirmar_salida: true } });

// ---------- Datos de la escuela (15.x) ----------
// Sin sesión: { nombre, nombre_corto, turno, logo_url } (login, pestaña, credencial).
export const getEscuelaPublica = () => request('/api/escuela/publica', { auth: false });
// Directora: además cct y direccion.
export const getEscuela = () => request('/api/escuela');
export const guardarEscuela = datos => request('/api/escuela', { method: 'PUT', body: datos });
export const subirLogoEscuela = file => {
	const form = new FormData();
	form.append('foto', file);
	return request('/api/escuela/logo', { method: 'POST', body: form });
};
export const quitarLogoEscuela = () => request('/api/escuela/logo', { method: 'DELETE' });

// ---------- Cuentas del personal (2.x) ----------
export const renombrarUsuario = (id, nombre) => request(`/api/auth/usuarios/${seg(id)}`, { method: 'PATCH', body: { nombre } });
// Sin contraseña: el servidor genera una temporal y la devuelve una sola vez -> { password_temporal }.
export const generarPasswordTemporal = id => request(`/api/auth/usuarios/${seg(id)}/password`, { method: 'PATCH' });
