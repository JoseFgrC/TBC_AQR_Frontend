import { nombreEscuela, useEscuela } from '../lib/escuela.js';
import { useTituloPestana } from '../lib/titulo.js';

// Aviso de privacidad integral (/privacidad, sin sesión). Lo que dice debe coincidir con lo que hace el sistema:
// si cambian los datos que se guardan o a quién se mandan, actualiza este texto y la fecha.
// El nombre de la escuela sale de "Datos de la escuela"; la dirección y el correo no se muestran sin sesión en
// ninguna otra parte (GET /api/escuela/publica no los trae), por eso aquí van escritos.
const ACTUALIZADO = '30 de diciembre de 2026';
// Confirmar con la dirección la escritura exacta del apellido "Lleneras".
const RESPONSABLE = 'Lilia Carolina Lleneras Moctezuma';
const CORREO = 'tbc01@secolima.gob.mx';
// Región de la cuenta de Oracle Cloud donde está la VM. Si la cuenta usa otra, cámbiala aquí.
const REGION = 'México Central (Querétaro)';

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
				{escuela}, escuela pública de la Secretaría de Educación de Colima, a través de su directora, {RESPONSABLE},
				con domicilio en Las Guásimas, Colima [PENDIENTE: calle, municipio y código postal], es responsable de cuidar
				los datos personales que se registran en este sistema de asistencia, avisos y calificaciones.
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
				No pedimos datos sensibles (salud, religión, origen étnico, etc.). Los datos de menores de edad se usan con el
				consentimiento de su madre, padre o tutor, que la escuela pide al inscribir.
			</p>

			<h2>Para qué los usamos</h2>
			<ul>
				<li>Registrar la asistencia con la credencial QR y avisar a los tutores de la entrada, la salida o si el alumno no llegó.</li>
				<li>Imprimir credenciales y listas, y llevar las calificaciones y la boleta.</li>
				<li>Dar acceso al portal del alumno y al panel del personal, y recuperar contraseñas.</li>
			</ul>
			<p>No se usan para publicidad ni se venden. Esta app es un apoyo de la escuela; el registro oficial sigue siendo el de la SEP.</p>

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
				<li><strong>Oracle Cloud:</strong> la empresa que renta el servidor donde vive el sistema.</li>
			</ul>
			<p>No se comparten con nadie más, salvo que una autoridad competente lo pida conforme a la ley.</p>

			<h2>Dónde se guardan</h2>
			<p>
				En un servidor de Oracle Cloud en la región {REGION}: los datos, incluidas las fotos de los alumnos, se guardan en México.
				Los respaldos también. La conexión va cifrada (HTTPS) y solo se entra con usuario y contraseña.
			</p>

			<h2>Cuánto tiempo los conservamos</h2>
			<ul>
				<li>
					<strong>Asistencia y calificaciones:</strong> mientras el alumno esté inscrito y hasta 1 año después de su baja
					o de que termine el bachillerato; después se eliminan.
				</li>
				<li>
					<strong>Foto, cuenta del portal y vínculo de Telegram de los tutores:</strong> se desactivan cuando el alumno
					se da de baja y se eliminan a más tardar 30 días después.
				</li>
				<li><strong>Cuentas del personal:</strong> mientras trabajen en la escuela.</li>
				<li><strong>Respaldos:</strong> 14 días en el servidor y las 30 copias más recientes (alrededor de un mes) en la que guarda el administrador.</li>
			</ul>

			<h2>Derechos ARCO</h2>
			<p>
				Puedes pedir <strong>Acceso</strong> a tus datos, su <strong>Rectificación</strong> si están mal, su
				<strong> Cancelación</strong> u <strong>Oponerte</strong> a su uso, y también retirar tu consentimiento. Si el
				alumno es menor de edad, lo pide su madre, padre o tutor. Escribe a {CORREO} o acude a la dirección de la escuela
				con una identificación; te respondemos en los plazos que marca la ley. Para dejar de recibir avisos por Telegram,
				pide a la dirección que desvincule tu chat.
			</p>

			<h2>Leyes que aplican</h2>
			{/* Confirmar con la escuela los nombres exactos de las leyes (sobre todo la estatal de Colima). */}
			<p>
				Por ser una escuela pública, este aviso sigue la Ley General de Protección de Datos Personales en Posesión de
				Sujetos Obligados y la Ley de Protección de Datos Personales en Posesión de Sujetos Obligados para el Estado de Colima.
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
			<p>Dudas y derechos ARCO: {CORREO}. También puedes acudir a la dirección de la escuela.</p>
		</main>
	);
}
