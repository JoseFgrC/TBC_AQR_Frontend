// Vencimiento de la sesión (campo exp del JWT). Solo se lee para avisar; la validez la decide el backend.
export const AVISO_MINUTOS = 10;

// Token -> Date del vencimiento, o null si no se puede leer.
export const vencimientoDe = token => {
	try {
		const payload = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
		const { exp } = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '=')));
		return Number.isFinite(exp) ? new Date(exp * 1000) : null;
	} catch {
		return null;
	}
};

// Faltan AVISO_MINUTOS o menos (y aún no vence).
export const debeAvisar = (vence, ahora = new Date()) =>
	Boolean(vence) && vence > ahora && vence - ahora <= AVISO_MINUTOS * 60_000;
