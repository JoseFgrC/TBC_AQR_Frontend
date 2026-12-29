import { useCallback, useEffect, useRef, useState } from 'react';
import { safeImageDataUrl } from '../api/client.js';
import { getMiCredencial } from '../api/endpoints.js';
import Avatar from '../components/Avatar.jsx';
import { SunIcon, WifiOffIcon } from '../components/icons.jsx';
import { describeApiError } from '../lib/apiErrors.js';
import { SIN_CONEXION_QR } from '../lib/portal.js';
import EscuelaLogo from '../components/EscuelaLogo.jsx';
import { nombreCorto } from '../lib/escuela.js';

const enLinea = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false);

// Credencial tipo Wallet con un QR que el servidor firma y que cambia cada 30 s (una captura de pantalla
// no sirve para que otro cheque). El QR nunca se guarda: sin conexión se pide usar la credencial impresa.
export default function Credencial() {
	const [data, setData] = useState(null);
	const [error, setError] = useState(null);
	const [restante, setRestante] = useState(0);
	const [online, setOnline] = useState(enLinea);
	const recibido = useRef(0);
	const pidiendo = useRef(false);
	const vigente = useRef(null); // el QR en pantalla (para el reloj, sin efectos dentro de setState)

	const cargar = useCallback(async () => {
		if (pidiendo.current) return;
		pidiendo.current = true;
		try {
			const nueva = await getMiCredencial();
			recibido.current = Date.now();
			vigente.current = nueva;
			setData(nueva);
			setRestante(nueva.qr.vigencia_s);
			setError(null);
			setOnline(true);
		} catch (err) {
			// Nunca se deja en pantalla un QR vencido.
			const actual = vigente.current;
			if (!actual || Date.now() - recibido.current >= actual.qr.vigencia_s * 1000) { vigente.current = null; setData(null); }
			setError(err);
			// Solo un error de red significa "sin conexión"; con otro (503, 429) se muestra su mensaje.
			setOnline(err.kind !== 'network');
		} finally {
			pidiendo.current = false;
		}
	}, []);

	useEffect(() => {
		cargar();
		// Reloj de la barra; al llegar a cero se pide un QR nuevo. Con la pantalla oculta no se pide nada.
		const reloj = setInterval(() => {
			const actual = vigente.current;
			if (document.visibilityState === 'hidden' || !actual) return;
			const quedan = actual.qr.vigencia_s - (Date.now() - recibido.current) / 1000;
			setRestante(Math.max(quedan, 0));
			if (quedan <= 0) cargar();
		}, 250);
		const alVolver = () => { if (document.visibilityState === 'visible') cargar(); };
		const sinRed = () => { setOnline(false); vigente.current = null; setData(null); };
		document.addEventListener('visibilitychange', alVolver);
		window.addEventListener('offline', sinRed);
		window.addEventListener('online', cargar);
		return () => {
			clearInterval(reloj);
			document.removeEventListener('visibilitychange', alVolver);
			window.removeEventListener('offline', sinRed);
			window.removeEventListener('online', cargar);
		};
	}, [cargar]);

	const qr = safeImageDataUrl(data?.qr?.qrDataUrl);
	const alumno = data?.alumno;
	const segundos = Math.ceil(restante);
	const vigencia = data?.qr?.vigencia_s || 30;

	if (!online || (error?.kind === 'network' && !data)) {
		return (
			<section className="card portal-empty" role="status">
				<WifiOffIcon />
				<p className="portal-empty__title">{SIN_CONEXION_QR}</p>
				<button type="button" className="button button--secondary" onClick={cargar}>Reintentar</button>
			</section>
		);
	}
	if (error && !data) {
		return (
			<section className="card portal-empty" role="alert">
				<p className="portal-empty__title">{error.status === 503 ? error.message : describeApiError(error)}</p>
				<button type="button" className="button button--secondary" onClick={cargar}>Reintentar</button>
			</section>
		);
	}
	if (!data) return <p className="muted" role="status">Cargando tu credencial…</p>;

	return (
		<>
			<article className="wallet" aria-label="Credencial digital">
				<header className="wallet__head">
					<span className="wallet__logo"><EscuelaLogo /></span>
					<span className="wallet__school">{nombreCorto(data.escuela)}</span>
				</header>
				<div className="wallet__id">
					<Avatar name={alumno.nombre} src={alumno.foto_url} size={76} />
					<p className="wallet__name">{alumno.nombre}</p>
				</div>
				<dl className="wallet__fields">
					<div><dt>Grupo</dt><dd>{alumno.grupo ?? 'Sin grupo'}</dd></div>
					<div><dt>Número de alumno</dt><dd className="wallet__numero">{alumno.numero}</dd></div>
				</dl>
				<div className="wallet__qr">
					{qr && <img src={qr} alt={`Código QR de asistencia de ${alumno.nombre}`} width="480" height="480" />}
					<div className="qr-timer" aria-hidden="true">
						<span className="qr-timer__bar" style={{ transform: `scaleX(${Math.min(restante / vigencia, 1)})` }} />
					</div>
					<p className="wallet__refresh">{segundos > 0 ? `Se actualiza en ${segundos} s` : 'Actualizando…'}</p>
				</div>
			</article>
			<p className="portal-hint"><SunIcon />Sube el brillo para escanear más rápido.</p>
		</>
	);
}
