import { useState } from 'react';
import { descargarHojasAcceso, generarCodigoAcceso, getAcceso, setAcceso } from '../api/endpoints.js';
import { Dialog, useConfirm } from '../components/Dialog.jsx';
import { SelectField, Switch } from '../components/Field.jsx';
import { DownloadIcon } from '../components/icons.jsx';
import { describeApiError } from '../lib/apiErrors.js';
import { formatDateTime } from '../lib/format.js';
import { etiquetaGrupo, opcionesGrupo } from '../lib/grupos.js';
import { estadoAcceso } from '../lib/portal.js';
import { useAsync } from '../lib/useAsync.js';
import { usePanel } from './context.js';
import { useDownload } from './useDownload.js';

// Badge del estado de la cuenta del portal (texto, no solo color).
// prefijo: en la lista de Alumnos aclara que es del portal; dentro de su tarjeta sobra.
export function AccesoBadge({ acceso, prefijo = true }) {
	if (!acceso) return null;
	const { label, tone } = estadoAcceso(acceso.estado);
	return <span className={`badge badge--${tone}`}>{prefijo ? `Portal: ${label}` : label}</span>;
}

const detalleEstado = acceso => {
	if (!acceso) return '';
	if (acceso.estado === 'activa') return acceso.ultimo_acceso ? `Último acceso: ${formatDateTime(acceso.ultimo_acceso)}` : 'Activó su cuenta';
	if (acceso.estado === 'pendiente') return `El código vence el ${formatDateTime(acceso.codigo_vence)}. Aún no activa su cuenta.`;
	if (acceso.estado === 'vencido') return 'Su código ya no sirve (venció o se escribió mal 10 veces). Genera uno nuevo.';
	if (acceso.estado === 'bloqueada') {
		if (acceso.acceso_activo === false) return 'Desactivaste su acceso (o está dado de baja).';
		return acceso.bloqueo_temporal ? 'Bloqueada 15 minutos por varios intentos fallidos. Si fue él, espera o genera un código nuevo.' : 'Sin acceso.';
	}
	return 'Aún no tiene código. Genera uno para que active su cuenta.';
};

// Tarjeta del detalle del alumno: estado, código nuevo (en pantalla o PDF) y activar/desactivar el acceso.
export function PortalCard({ alumno }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const { data: acceso, error, reload, setData } = useAsync(() => getAcceso(alumno.id), [alumno.id]);
	const { download, busy: descargando, error: errorPdf } = useDownload();
	const [codigo, setCodigo] = useState(null);
	const [busy, setBusy] = useState(false);
	const [actionError, setActionError] = useState('');
	const activo = Number(alumno.activo) === 1;

	// Un código nuevo invalida el anterior y, si ya activó su cuenta, su contraseña y sus sesiones.
	const confirmarNuevo = async () => {
		if (!acceso || !['activa', 'pendiente', 'bloqueada'].includes(acceso.estado)) return true;
		return confirm({
			title: `¿Generar un código nuevo para ${alumno.nombre}?`,
			message: acceso.estado === 'activa' || acceso.estado === 'bloqueada'
				? 'Su contraseña dejará de servir y se cerrarán sus sesiones. Tendrá que activar su cuenta otra vez con el código nuevo. Si tenía el acceso desactivado, se vuelve a activar.'
				: 'El código anterior dejará de servir.',
			confirmLabel: 'Generar código',
		});
	};

	// Acción con el botón ocupado y su error debajo (el 401 ya lo atiende App).
	const ejecutar = async tarea => {
		setBusy(true);
		setActionError('');
		try {
			await tarea();
		} catch (err) {
			if (err.status !== 401) setActionError(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	const generar = async () => {
		if (!(await confirmarNuevo())) return;
		await ejecutar(async () => {
			setCodigo(await generarCodigoAcceso(alumno.id));
			reload();
		});
	};

	const imprimir = async () => {
		if (!(await confirmarNuevo())) return;
		if (await download(() => descargarHojasAcceso({ idAlumno: alumno.id }), `hoja-acceso-${alumno.id}.pdf`)) {
			notify('Hoja de acceso descargada con un código nuevo.');
			reload();
		}
	};

	const cambiarAcceso = async next => {
		const ok = await confirm(next
			? { title: `¿Reactivar el acceso de ${alumno.nombre}?`, message: 'Podrá volver a entrar con su contraseña.', confirmLabel: 'Reactivar' }
			: { title: `¿Desactivar el acceso de ${alumno.nombre}?`, message: 'Se cerrarán sus sesiones y su QR del celular dejará de funcionar. Su credencial impresa sigue sirviendo.', confirmLabel: 'Desactivar', danger: true });
		if (!ok) return;
		await ejecutar(async () => {
			setData(await setAcceso(alumno.id, next));
			notify(next ? 'Acceso al portal reactivado.' : 'Acceso al portal desactivado.');
		});
	};

	return (
		<section className="card" aria-labelledby="portal-title">
			<h2 className="card__title" id="portal-title">Portal del alumno</h2>
			{error && <p className="form__error" role="alert">{describeApiError(error)}</p>}
			{acceso && (
				<>
					<p className="row__meta"><AccesoBadge acceso={acceso} prefijo={false} />{acceso.numero && <span>Número de alumno: <strong>{acceso.numero}</strong></span>}</p>
					<p className="muted card__lead">{detalleEstado(acceso)}</p>
				</>
			)}
			{activo ? (
				<div className="button-row">
					<button type="button" className="button button--secondary button--small" disabled={busy || !acceso} onClick={generar}>Generar código de acceso</button>
					<button type="button" className="button button--secondary button--small" disabled={descargando || !acceso} onClick={imprimir}>
						<DownloadIcon />{descargando ? 'Preparando…' : 'Imprimir hoja de acceso'}
					</button>
				</div>
			) : <p className="muted">Está dado de baja: no puede tener acceso al portal.</p>}
			{acceso?.numero && activo && (
				<Switch label="Acceso al portal" description={acceso.acceso_activo ? 'Puede entrar con su número y contraseña.' : 'No puede entrar ni usar el QR del celular.'}
					checked={Boolean(acceso.acceso_activo)} disabled={busy} onChange={cambiarAcceso} />
			)}
			{(actionError || errorPdf) && <p className="form__error" role="alert">{actionError || errorPdf}</p>}
			{codigo && <CodigoDialog codigo={codigo} onClose={() => setCodigo(null)} />}
		</section>
	);
}

// El código solo se ve esta vez (se guarda con hash): la directora lo dicta o lo copia a mano.
function CodigoDialog({ codigo, onClose }) {
	return (
		<Dialog title="Código de acceso" onClose={onClose}>
			<div className="dialog__body">
				<p className="dialog__message">Entrégalo a {codigo.nombre}. Solo se muestra esta vez y sirve una sola vez.</p>
				<dl className="codigo">
					<div><dt>Número de alumno</dt><dd>{codigo.numero}</dd></div>
					<div><dt>Código de activación</dt><dd className="codigo__valor">{codigo.codigo}</dd></div>
				</dl>
				<p className="muted">Vence el {formatDateTime(codigo.vence)}. El alumno entra a "Activar mi cuenta" en la pantalla de inicio.</p>
				<div className="dialog__actions">
					<button type="button" className="button button--primary" onClick={onClose} autoFocus>Listo</button>
				</div>
			</div>
		</Dialog>
	);
}

// Hojas de acceso de un grupo (PDF con una tira recortable por alumno). Por defecto solo los que aún no
// activan su cuenta; con "Incluir cuentas activas" también ellos (se les cierra la sesión).
export function HojasAccesoDialog({ grupos, onClose }) {
	const { notify } = usePanel();
	const { download, busy, error } = useDownload();
	const [idGrupo, setIdGrupo] = useState('');
	const [incluirActivas, setIncluirActivas] = useState(false);
	const [falta, setFalta] = useState('');

	const descargar = async event => {
		event.preventDefault();
		if (!idGrupo) { setFalta('Elige el grupo.'); return; }
		setFalta('');
		if (await download(() => descargarHojasAcceso({ idGrupo, incluirActivas }), 'hojas-acceso.pdf')) {
			notify('Hojas de acceso descargadas. Cada código sirve una sola vez y vence en 30 días.');
			onClose();
		}
	};

	return (
		<Dialog title="Hojas de acceso por grupo" onClose={onClose}>
			<form className="dialog__body form" onSubmit={descargar} noValidate>
				<p className="dialog__message">Genera un código nuevo por alumno y un PDF con tiras para recortar y repartir.</p>
				<SelectField label="Grupo" value={idGrupo} error={falta} onChange={event => setIdGrupo(event.target.value)}>
					<option value="">Elige un grupo</option>
					{opcionesGrupo(grupos).map(grupo => <option key={grupo.id} value={grupo.id}>{etiquetaGrupo(grupo)}</option>)}
				</SelectField>
				<Switch label="Incluir cuentas activas" checked={incluirActivas} onChange={setIncluirActivas}
					description={incluirActivas ? 'Los que ya entraron tendrán que activar su cuenta otra vez.' : 'Solo alumnos que aún no activan su cuenta.'} />
				{error && <p className="form__error" role="alert">{error}</p>}
				<div className="dialog__actions">
					<button type="button" className="button button--secondary" onClick={onClose}>Cancelar</button>
					<button type="submit" className="button button--primary" disabled={busy}><DownloadIcon />{busy ? 'Preparando…' : 'Descargar PDF'}</button>
				</div>
			</form>
		</Dialog>
	);
}
