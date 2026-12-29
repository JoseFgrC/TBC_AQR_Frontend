import { useState } from 'react';
import { getMiAsistencia } from '../api/endpoints.js';
import { BackIcon, ChevronIcon } from '../components/icons.jsx';
import { describeApiError } from '../lib/apiErrors.js';
import { formatDia, formatMes, moverMes, registroTexto, resumenDia } from '../lib/portal.js';
import { useAsync } from '../lib/useAsync.js';

// Asistencia de un mes: resumen y los días de clase (los días sin clases no cuentan como falta).
export default function Asistencia() {
	const [mes, setMes] = useState(null);
	const { data, error, loading, reload } = useAsync(() => getMiAsistencia(mes ?? undefined), [mes]);

	if (error && !data) {
		return (
			<section className="card portal-empty" role="alert">
				<p className="portal-empty__title">{describeApiError(error)}</p>
				<button type="button" className="button button--secondary" onClick={reload}>Reintentar</button>
			</section>
		);
	}
	if (!data) return <p className="muted" role="status">Cargando tu asistencia…</p>;

	const r = data.resumen;
	const esActual = data.mes >= data.mes_actual;
	return (
		<div className="portal-stack" aria-busy={loading || undefined}>
			<div className="mes-nav">
				<button type="button" className="icon-button icon-button--light" aria-label="Mes anterior" onClick={() => setMes(moverMes(data.mes, -1))}><BackIcon /></button>
				<h2 className="mes-nav__titulo" aria-live="polite">{formatMes(data.mes)}</h2>
				<button type="button" className="icon-button icon-button--light" aria-label="Mes siguiente" disabled={esActual} onClick={() => setMes(moverMes(data.mes, 1))}><ChevronIcon /></button>
			</div>

			<dl className="portal-stats">
				<div className="portal-stat"><dt>Días asistidos</dt><dd>{r.asistidos}</dd></div>
				<div className="portal-stat"><dt>Retardos</dt><dd>{r.retardos}</dd></div>
				<div className="portal-stat"><dt>Faltas</dt><dd>{r.faltas}</dd></div>
				<div className="portal-stat"><dt>Salidas anticipadas</dt><dd>{r.anticipadas}</dd></div>
			</dl>

			{data.dias.length ? (
				<ul className="card dias" aria-label={`Días de ${formatMes(data.mes)}`}>
					{data.dias.map(dia => {
						const { dia: nombre, fecha } = formatDia(dia.fecha);
						const estado = resumenDia(dia);
						return (
							<li key={dia.fecha} className="dia">
								<span className="dia__fecha"><span className="dia__nombre">{nombre}</span><span>{fecha}</span></span>
								<span className="dia__detalle">
									<span className={`estado estado--${estado.tone}`}>{estado.label}</span>
									{!dia.sin_clases && !dia.falta && dia.entrada && (
										<span className="dia__horas">Entrada {registroTexto(dia.entrada, 'entrada')} · {dia.salida ? `Salida ${registroTexto(dia.salida, 'salida')}` : 'Sin salida'}</span>
									)}
								</span>
							</li>
						);
					})}
				</ul>
			) : (
				<section className="card portal-empty"><p className="portal-empty__title">No hay días de clase en este mes.</p></section>
			)}
		</div>
	);
}
