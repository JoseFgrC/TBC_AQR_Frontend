import { useState } from 'react';
import { descargarMiBoleta, getMisCalificaciones } from '../api/endpoints.js';
import BoletaMaterias from '../components/BoletaMaterias.jsx';
import { SelectField } from '../components/Field.jsx';
import { DownloadIcon } from '../components/icons.jsx';
import { describeApiError } from '../lib/apiErrors.js';
import { limpiarNombre } from '../lib/calificaciones.js';
import { useAsync } from '../lib/useAsync.js';
import { useDownload } from '../panel/useDownload.js';

// Calificaciones del alumno por semestre: el actual por defecto y los anteriores en los que tiene calificaciones.
// Solo trae los parciales cerrados por la dirección; los abiertos se ven como "En captura".
export default function Calificaciones() {
	const [idSemestre, setIdSemestre] = useState(null);
	const { data, error, loading, reload } = useAsync(() => getMisCalificaciones(idSemestre ?? undefined), [idSemestre]);
	const { download, busy, error: downloadError } = useDownload();

	if (error && !data) {
		return (
			<section className="card portal-empty" role="alert">
				<p className="portal-empty__title">{describeApiError(error)}</p>
				<button type="button" className="button button--secondary" onClick={reload}>Reintentar</button>
			</section>
		);
	}
	if (!data) return <p className="muted" role="status">Cargando tus calificaciones…</p>;
	if (!data.semestre) {
		return <section className="card portal-empty"><p className="portal-empty__title">Aún no hay calificaciones.</p><p className="muted">Cuando la dirección cierre el primer parcial, aquí las verás.</p></section>;
	}

	const actual = data.semestre.id;
	const etiqueta = semestre => (semestre.estado === 'actual' ? `${semestre.nombre} (actual)` : semestre.nombre);

	return (
		<div className="portal-stack" aria-busy={loading || undefined}>
			{data.semestres.length > 1 && (
				<SelectField label="Semestre" value={idSemestre ?? actual} onChange={event => setIdSemestre(Number(event.target.value))}>
					{data.semestres.map(semestre => <option key={semestre.id} value={semestre.id}>{etiqueta(semestre)}</option>)}
				</SelectField>
			)}

			{/* Falló el cambio de semestre: se sigue viendo el anterior, con el aviso y cómo reintentar. */}
			{error && (
				<p className="notice notice--warning" role="alert">
					{describeApiError(error)}{' '}
					<button type="button" className="button button--plain button--small" onClick={reload}>Reintentar</button>
				</p>
			)}

			{/* key: al cambiar de semestre el filtro y la búsqueda vuelven a "Todas". */}
			<BoletaMaterias key={actual} data={data} tituloSemestre={data.semestres.length <= 1} />

			<button type="button" className="button button--secondary" disabled={busy}
				onClick={() => download(() => descargarMiBoleta(actual), `boleta-${limpiarNombre(data.semestre.nombre) || 'semestre'}.pdf`)}>
				<DownloadIcon />{busy ? 'Preparando…' : 'Descargar mi boleta (PDF)'}
			</button>
			{downloadError && <p className="form__error" role="alert">{downloadError}</p>}
		</div>
	);
}
