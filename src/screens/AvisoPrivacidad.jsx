import { nombreEscuela, useEscuela } from '../lib/escuela.js';
import { useTituloPestana } from '../lib/titulo.js';

// Aviso de privacidad integral (/privacidad, sin sesión). Lo que dice debe coincidir con lo que hace el sistema:
// si cambian los datos que se guardan o a quién se mandan, actualiza este texto y la fecha.
// Los datos que solo la escuela conoce van como [PENDIENTE: ...] hasta que la dirección los confirme.
const ACTUALIZADO = '29 de diciembre de 2026';

export default function AvisoPrivacidad() {
	useTituloPestana('Aviso de privacidad');
	const escuela = nombreEscuela(useEscuela());

	return (
		<main className="aviso">
			<a className="button button--plain aviso__volver" href="/">Volver a la app</a>
			<h1 className="title">Aviso de privacidad</h1>
			<p className="aviso__fecha">Última actualización: {ACTUALIZADO}</p>

			<h2>Responsable</h2>
			<p>
				{escuela}, por medio de [PENDIENTE: nombre y cargo de la persona responsable, p. ej. la directora],
				con domicilio en [PENDIENTE: domicilio de la escuela], es responsable del uso y protección de los datos
				personales que se registran en este sistema de asistencia, avisos y calificaciones.
			</p>

			<h2>Datos que recabamos</h2>
			<ul>
				<li>
					<strong>De las alumnas y los alumnos</strong> (la mayoría son menores de edad): nombre, grupo, fotografía
					para la credencial, el código QR de la credencial, las entradas y salidas con fecha y hora, calificaciones,
					número de alumno y contraseña del portal (se guarda cifrada).
				</li>
				<li>
					<strong>De madres, padres o tutores:</strong> nombre, teléfono, parentesco y, si vinculan el bot de Telegram,
					el identificador de su chat.
				</li>
				<li><strong>Del personal:</strong> nombre, correo, contraseña (cifrada) y fecha del último acceso.</li>
				<li>
					<strong>Datos técnicos:</strong> dirección IP, navegador, fecha y ruta de cada petición en los registros del
					servidor, solo para seguridad y para resolver fallas. Los registros rotan y los más viejos se borran solos.
				</li>
			</ul>
			<p>
				No se recaban datos sensibles (salud, religión, origen étnico, etc.). Los datos de menores de edad se tratan
				con el consentimiento de quien ejerce la patria potestad o la tutela, que la escuela recaba al inscribir.
			</p>

			<h2>Finalidades</h2>
			<p>Los datos se usan solo para:</p>
			<ul>
				<li>Registrar la asistencia con la credencial QR y avisar a los tutores de la entrada, la salida o si el alumno no llegó.</li>
				<li>Imprimir credenciales y listas, y llevar las calificaciones y la boleta.</li>
				<li>Dar acceso al portal del alumno y al panel del personal, y recuperar contraseñas.</li>
			</ul>
			<p>No se usan para publicidad ni se venden.</p>

			<h2>Con quién se comparten</h2>
			<ul>
				<li>
					<strong>Telegram:</strong> los avisos a los tutores se envían por Telegram, así que pasan por sus servidores
					(nombre del alumno, tipo de registro, fecha y hora).
				</li>
				<li>
					<strong>Gmail (Google):</strong> los códigos para recuperar la contraseña del personal se envían por correo
					desde una cuenta de Gmail.
				</li>
				<li><strong>Oracle Cloud:</strong> proveedor del servidor donde se aloja el sistema.</li>
			</ul>
			<p>No se comparten con nadie más, salvo que una autoridad competente lo requiera conforme a la ley.</p>

			<h2>Dónde se guardan</h2>
			<p>
				En un servidor de Oracle Cloud [PENDIENTE: región del servidor], con conexión cifrada (HTTPS) y acceso solo con
				usuario y contraseña. Hay un respaldo diario, con acceso restringido, y una copia en un equipo de la dirección.
				Los datos se conservan mientras el alumno esté inscrito y [PENDIENTE: tiempo que se conservan después de la baja].
			</p>

			<h2>Derechos ARCO</h2>
			<p>
				Puedes pedir <strong>Acceso</strong> a tus datos, su <strong>Rectificación</strong> si están mal, su
				<strong> Cancelación</strong> o <strong>Oponerte</strong> a su uso, y también revocar tu consentimiento. Si el
				alumno es menor de edad, lo pide su madre, padre o tutor. Haz la solicitud por escrito en la dirección de la escuela
				o al correo de contacto, con una identificación; se responde en los plazos que marca la ley.
				Para dejar de recibir avisos por Telegram, pide a la dirección que desvincule tu chat.
			</p>

			<h2>Cookies y almacenamiento</h2>
			<p>
				Este sistema no usa cookies ni herramientas de analítica o publicidad. Solo guarda en tu dispositivo la sesión
				iniciada (se borra al cerrar sesión) y si entraste como alumno o como personal. La app guarda una copia de sus
				propios archivos para abrir más rápido, sin datos personales.
			</p>

			<h2>Cambios al aviso</h2>
			<p>Cualquier cambio se publica en esta misma página, con su fecha de actualización.</p>

			<h2>Contacto</h2>
			<p>Correo: [PENDIENTE: correo de contacto de la escuela]. También puedes acudir a la dirección de la escuela.</p>
		</main>
	);
}
