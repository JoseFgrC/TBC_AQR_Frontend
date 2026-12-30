// Ícono de la app y archivos fijos de public/ (los sirve Nginx tal cual; el manifest lo arma el backend).
import { describe, expect, test } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const raiz = resolve(__dirname, '..');
const leer = (ruta) => readFileSync(resolve(raiz, ruta), 'utf8');
const ICONOS = ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'favicon.ico', 'favicon-32.png'];

describe('ícono de la app', () => {
	test('los íconos nuevos están en public/ y los de la letra/escáner anteriores ya no', () => {
		for (const archivo of ICONOS) expect(existsSync(resolve(raiz, 'public', archivo)), archivo).toBe(true);
		for (const viejo of ['icon.svg', 'pwa-64x64.png', 'pwa-192x192.png', 'pwa-512x512.png', 'maskable-icon-512x512.png', 'apple-touch-icon-180x180.png', 'favicon-tbc.png']) {
			expect(existsSync(resolve(raiz, 'public', viejo)), viejo).toBe(false);
		}
	});

	test('index.html enlaza apple-touch-icon, favicon.ico y favicon-32.png', () => {
		const html = leer('index.html');
		expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
		expect(html).toMatch(/<link rel="icon" href="\/favicon\.ico"/);
		expect(html).toMatch(/<link rel="icon" href="\/favicon-32\.png" type="image\/png" sizes="32x32"/);
		expect(html).toContain('<meta property="og:image" content="/icon-512.png" />');
	});

	test('el service worker precarga los íconos nuevos y Vite no genera manifest propio', () => {
		const config = leer('vite.config.js');
		expect(config).toContain("globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']");
		expect(config).toMatch(/manifest:\s*false/);
		expect(JSON.parse(leer('package.json')).scripts.icons).toBeUndefined();
	});
});

describe('fuera de los buscadores (sistema interno)', () => {
	test('robots.txt bloquea todo e index.html lleva noindex', () => {
		expect(leer('public/robots.txt')).toBe('User-agent: *\nDisallow: /\n');
		expect(leer('index.html')).toContain('<meta name="robots" content="noindex, nofollow" />');
	});
});
