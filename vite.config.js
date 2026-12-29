import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';

// Requiere Node 22 o 24 (LTS): Node 18 y 20 ya no tienen soporte.
export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	const backend = env.BACKEND_URL || 'http://localhost:3000';
	// El celular solo habla con Vite (HTTPS); Vite reenvía al backend por la red local.
	const proxy = {
		// xfwd: manda X-Forwarded-For con la IP real del celular. El backend solo lo lee con
		// TRUST_PROXY=loopback (ver su .env.example); así el rate limit no ve a todos como 127.0.0.1.
		'/api': { target: backend, changeOrigin: true, xfwd: true },
		'/uploads': { target: backend, changeOrigin: true },
	};

	return {
		plugins: [
			react(),
			basicSsl(),
			VitePWA({
				registerType: 'autoUpdate',
				// sw.js minificado y sin mensajes de depuración de Workbox en la consola.
				mode: 'production',
				includeAssets: ['icon.svg', 'logo-telebachillerato.png', 'favicon.ico', 'favicon-tbc.png', 'apple-touch-icon-180x180.png'],
				// El manifest lo sirve el backend con el nombre de la BD (/api/escuela/manifest.webmanifest; ver
				// index.html), para que ningún nombre de escuela quede fijo al compilar.
				manifest: false,
				workbox: {
					// Solo se guarda el cascarón; la API y las fotos siempre van a la red.
					navigateFallbackDenylist: [/^\/api/, /^\/uploads/],
					globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
				},
			}),
		],
		test: {
			environment: 'jsdom',
			include: ['src/**/*.test.{js,jsx}'],
		},
		server: { host: true, port: 5173, proxy },
		preview: { host: true, port: 4173, proxy },
	};
});
