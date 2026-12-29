import { useState } from 'react';
import {
	descargarCredencialPdf, descargarLotePdf, getAlumno, getCredencial, historialCredencial, listAllAlumnos, listGrupos, regenerarCredencial,
} from '../api/endpoints.js';
import { safeImageDataUrl } from '../api/client.js';
import { useConfirm } from '../components/Dialog.jsx';
import { SelectField } from '../components/Field.jsx';
import { DownloadIcon, RefreshIcon } from '../components/icons.jsx';
import { filterAlumnos, isActive } from '../lib/alumnos.js';
import { nombreDe, opcionesGrupo } from '../lib/grupos.js';
import { describeApiError } from '../lib/apiErrors.js';
import { formatDateTime } from '../lib/format.js';
import { toHash } from '../lib/route.js';
import { useAsync } from '../lib/useAsync.js';
import { AlumnoFilters, AlumnoRows } from './AlumnoList.jsx';
import { usePanel } from './context.js';
import PanelPage, { LoadError, Loading } from './PanelPage.jsx';
import { useDownload } from './useDownload.js';

const PRINT_HINT = 'Al imprimir elige "Tamaño real" o 100 %, no "Ajustar a la página".';

export default function Credenciales({ params }) {
	const [first] = params;
	if (/^\d+$/.test(first || '')) return <CredencialDetalle key={first} id={first} />;
	return <ListaCredenciales />;
}

// Solo alumnos activos: a los dados de baja no se les imprime ni regenera la credencial.
let savedFilters = { search: '', grupo: '', estado: 'activos' };

function ListaCredenciales() {
	const { data, error, loading, reload } = useAsync(listAllAlumnos, []);
	const grupos = useAsync(listGrupos, []);
	const [filters, setFilters] = useState(savedFilters);
	const update = next => { savedFilters = next; setFilters(next); };

	return (
		<PanelPage title="Credenciales" wide>
			<div className="columns columns--aside">
				<LoteCard activos={(data || []).filter(isActive)} grupos={grupos.data} />
				<section className="stack" aria-labelledby="por-alumno">
					<h2 className="section-title" id="por-alumno">Credencial de un alumno</h2>
					<AlumnoFilters filters={filters} onChange={update} grupos={grupos.data} showEstado={false} />
					{error && <LoadError message={describeApiError(error)} onRetry={reload} />}
					{loading && !data && <Loading />}
					{data && <AlumnoRows alumnos={filterAlumnos(data, { ...filters, estado: 'activos' })} section="credenciales"
						empty={data.some(isActive) ? 'No hay alumnos activos con esos filtros. Los dados de baja no tienen credencial.'
							: <>Aún no hay alumnos activos. <a href={toHash('alumnos', 'nuevo')}>Da de alta al primero</a> (antes, crea su grupo).</>} />}
				</section>
			</div>
		</PanelPage>
	);
}

// Cuántas credenciales salen (8 por hoja) antes de descargar, para que se vea qué se va a imprimir.
function LoteCard({ activos, grupos }) {
	const [grupo, setGrupo] = useState('');
	const { download, busy, error } = useDownload();
	const nombre = nombreDe(grupos, grupo);
	const total = activos.filter(alumno => !grupo || String(alumno.id_grupo) === grupo).length;
	const hojas = Math.ceil(total / 8);
	return (
		<section className="card form" aria-labelledby="lote-title">
			<h2 className="card__title" id="lote-title">Imprimir un grupo</h2>
			<p className="muted">8 por hoja carta, solo alumnos activos.</p>
			<SelectField label="Grupo" value={grupo} onChange={event => setGrupo(event.target.value)}>
				<option value="">Todos los grupos</option>
				{opcionesGrupo(grupos).map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
			</SelectField>
			<p className="muted" aria-live="polite">{total ? `${total} ${total === 1 ? 'credencial' : 'credenciales'} en ${hojas} ${hojas === 1 ? 'hoja' : 'hojas'}` : 'No hay alumnos activos en este grupo.'}</p>
			<button type="button" className="button button--primary" disabled={busy || !total}
				onClick={() => download(() => descargarLotePdf(grupo), nombre ? `credenciales-${nombre}.pdf` : 'credenciales.pdf')}>
				<DownloadIcon />{busy ? 'Preparando PDF…' : nombre ? `Descargar PDF de ${nombre}` : 'Descargar PDF de todos'}
			</button>
			<p className="field__hint">{PRINT_HINT}</p>
			{error && <p className="form__error" role="alert">{error}</p>}
		</section>
	);
}

const loadDetalle = async id => {
	const [alumno, credencial, historial] = await Promise.all([getAlumno(id), getCredencial(id), historialCredencial(id)]);
	return { alumno, credencial, historial };
};

function CredencialDetalle({ id }) {
	const { notify } = usePanel();
	const confirm = useConfirm();
	const { data, error, loading, reload, setData } = useAsync(() => loadDetalle(id), [id]);
	const { download, busy: downloading, error: downloadError } = useDownload();
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState('');

	if (!data) {
		return (
			<PanelPage title="Credencial" back={toHash('credenciales')} backLabel="Credenciales">
				{error ? <LoadError message={describeApiError(error)} onRetry={[404, 409].includes(error.status) ? null : reload} /> : loading && <Loading />}
			</PanelPage>
		);
	}

	const { alumno, credencial, historial } = data;
	const qr = safeImageDataUrl(credencial?.qrDataUrl);

	const regenerate = async () => {
		const answer = await confirm({
			title: '¿Regenerar el QR?',
			message: `La credencial actual de ${alumno.nombre} dejará de funcionar y tendrás que imprimir una nueva.`,
			input: { label: 'Motivo (opcional)', placeholder: 'Credencial extraviada', maxLength: 255 },
			confirmLabel: 'Regenerar QR',
			danger: true,
		});
		if (!answer) return;
		setBusy(true);
		setMessage('');
		try {
			const nueva = await regenerarCredencial(alumno.id, answer.value);
			const nuevoHistorial = await historialCredencial(alumno.id).catch(() => historial);
			setData(current => ({ ...current, credencial: nueva, historial: nuevoHistorial }));
			notify('QR nuevo listo; imprime la credencial otra vez, la anterior ya no sirve.');
		} catch (err) {
			if (err.status !== 401) setMessage(describeApiError(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<PanelPage title={alumno.nombre} eyebrow={alumno.grado ? `Credencial · grupo ${alumno.grado}` : "Credencial"}
			back={toHash('credenciales')} backLabel="Credenciales" wide>
			{!isActive(alumno) && (
				<p className="notice notice--warning">Alumno dado de baja: su QR no registra asistencia.</p>
			)}
			<div className="columns">
				<section className="card qr-card" aria-labelledby="qr-title">
					<h2 className="card__title" id="qr-title">QR actual</h2>
					{qr
						? <img className="qr-card__image" src={qr} alt={`Código QR de la credencial de ${alumno.nombre}`} width="240" height="240" />
						: <p className="muted">No se pudo mostrar el QR; recarga la página.</p>}
					<div className="button-row">
						<button type="button" className="button button--primary button--small" disabled={downloading}
							onClick={() => download(() => descargarCredencialPdf(alumno.id), `credencial-${alumno.id}.pdf`)}>
							<DownloadIcon />{downloading ? 'Preparando…' : 'Descargar PDF'}
						</button>
						<button type="button" className="button button--danger-outline button--small" disabled={busy} onClick={regenerate}>
							<RefreshIcon />{busy ? 'Regenerando…' : 'Regenerar QR'}
						</button>
					</div>
					<p className="field__hint">{PRINT_HINT}</p>
					{(downloadError || message) && <p className="form__error" role="alert">{downloadError || message}</p>}
				</section>

				<section className="card" aria-labelledby="historial-title">
					<h2 className="card__title" id="historial-title">Historial de QR</h2>
					{historial?.length ? (
						<ul className="list list--plain">
							{historial.map(item => (
								<li key={item.id} className="row row--static">
									<span className="row__text">
										<span className="row__title">{formatDateTime(item.fecha)}</span>
										<span className="row__meta">{item.motivo || 'Sin motivo'} · QR anterior terminado en {String(item.qr_token_anterior || '').slice(-4) || '—'}</span>
									</span>
								</li>
							))}
						</ul>
					) : (
						<p className="muted">Es el QR original.</p>
					)}
				</section>
			</div>
		</PanelPage>
	);
}
