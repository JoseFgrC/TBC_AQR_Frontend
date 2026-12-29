const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' };

export const FlashIcon = ({ on }) => (
	<svg {...base} fill={on ? 'currentColor' : 'none'}>
		<path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12L13 2Z" />
	</svg>
);

export const InfoIcon = () => (
	<svg {...base}><circle cx="12" cy="12" r="9.5" /><path d="M12 11v5.5M12 7.5h.01" /></svg>
);

export const BellIcon = () => (
	<svg {...base} width={20} height={20}><path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" /><path d="M10 20a2.2 2.2 0 0 0 4 0" /></svg>
);

export const CalendarIcon = () => (
	<svg {...base} width={56} height={56} strokeWidth={1.5}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
);

// ---------- Panel de la directora ----------
const tile = { ...base, width: 28, height: 28, strokeWidth: 1.8 };
const small = { ...base, width: 20, height: 20 };

// Grupos: tres personas en fila (un salón).
export const GroupsIcon = () => (
	<svg {...tile}><rect x="2.5" y="4" width="19" height="16" rx="3" /><circle cx="8" cy="10" r="1.8" /><circle cx="16" cy="10" r="1.8" /><path d="M5 16.5c.6-1.6 1.7-2.5 3-2.5s2.4.9 3 2.5M13 16.5c.6-1.6 1.7-2.5 3-2.5s2.4.9 3 2.5" /></svg>
);

export const StudentsIcon = () => (
	<svg {...tile}><path d="M2.5 9 12 4.5 21.5 9 12 13.5 2.5 9Z" /><path d="M6.5 11v4.5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3V11M21.5 9v5" /></svg>
);

export const TutorsIcon = () => (
	<svg {...tile}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" /><circle cx="17" cy="9.5" r="2.5" /><path d="M17 14.5c2.5 0 4.5 2 4.5 4.5" /></svg>
);

export const QrIcon = () => (
	<svg {...tile}><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2" /><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2" /><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2" /><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 20.5h1M20.5 14v1.5" /></svg>
);

export const ChecklistIcon = () => (
	<svg {...tile}><rect x="4" y="3.5" width="16" height="17" rx="2.5" /><path d="m7.5 9 1.5 1.5 3-3M7.5 15l1.5 1.5 3-3M14.5 9.5h2.5M14.5 15.5h2.5" /></svg>
);

// Hoja de boleta con una marca de aprobado: captura de calificaciones.
export const GradesIcon = () => (
	<svg {...tile}><path d="M6.5 3.5h8l4 4v13h-12a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" /><path d="M14.5 3.5v4h4M8.5 12h3M8.5 16h3M14 15l1.5 1.5 3-3" /></svg>
);

export const ClockIcon = () => (
	<svg {...tile}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></svg>
);

export const KeyIcon = () => (
	<svg {...tile}><circle cx="8" cy="15" r="4.5" /><path d="m11.5 11.5 8-8M16.5 6.5l2.5 2.5M14 9l2 2" /></svg>
);

export const ScanIcon = () => (
	<svg {...tile}><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16" /></svg>
);

export const BackIcon = () => (
	<svg {...small}><path d="M15 5 8 12l7 7" /></svg>
);

export const PlusIcon = () => (
	<svg {...small}><path d="M12 5v14M5 12h14" /></svg>
);

export const DownloadIcon = () => (
	<svg {...small}><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" /></svg>
);

export const CameraIcon = () => (
	<svg {...small}><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.5-2h4.4l1.5 2h1.8A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-9Z" /><circle cx="12" cy="13" r="3.5" /></svg>
);

export const ChevronIcon = () => (
	<svg {...small}><path d="m9 5 7 7-7 7" /></svg>
);

export const RefreshIcon = () => (
	<svg {...small}><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5" /></svg>
);

export const MenuIcon = () => (
	<svg {...base}><path d="M4 7h16M4 12h16M4 17h16" /></svg>
);

export const CloseIcon = () => (
	<svg {...base}><path d="M6 6l12 12M18 6 6 18" /></svg>
);

export const HomeIcon = () => (
	<svg {...tile}><path d="M3.5 11 12 4l8.5 7" /><path d="M6 9.5V19a1.5 1.5 0 0 0 1.5 1.5h3V15h3v5.5h3A1.5 1.5 0 0 0 18 19V9.5" /></svg>
);

export const LogoutIcon = () => (
	<svg {...small}><path d="M14 4.5h3.5A1.5 1.5 0 0 1 19 6v12a1.5 1.5 0 0 1-1.5 1.5H14M10 16l-4-4 4-4M6 12h9" /></svg>
);

// ---------- Portal del alumno (barra inferior) ----------
const tab = { ...base, width: 26, height: 26, strokeWidth: 1.8 };

// Credencial: tarjeta con un QR pequeño.
export const IdCardIcon = () => (
	<svg {...tab}><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><circle cx="8" cy="11" r="2" /><path d="M5 16c.5-1.4 1.6-2.2 3-2.2s2.5.8 3 2.2M14 9.5h4.5M14 12.5h4.5M14 15.5h2.5" /></svg>
);

export const GradesTabIcon = () => (
	<svg {...tab}><path d="M6.5 3.5h8l4 4v13h-12a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" /><path d="M14.5 3.5v4h4M8.5 12h3M8.5 16h3M14 15l1.5 1.5 3-3" /></svg>
);

export const AttendanceTabIcon = () => (
	<svg {...tab}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4M8.5 15l2 2 4-4" /></svg>
);

export const SunIcon = () => (
	<svg {...small}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>
);

export const WifiOffIcon = () => (
	<svg {...base}><path d="M2 8.5a15 15 0 0 1 4.5-2.7M10.5 5.1A15 15 0 0 1 22 8.5M5 12a10 10 0 0 1 3.5-2M15 10.3A10 10 0 0 1 19 12M8.5 15.5a5 5 0 0 1 7 0M12 19h.01M3 3l18 18" /></svg>
);

export const PersonIcon = () => (
	<svg {...small}><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6" /></svg>
);

// Datos de la escuela: edificio con bandera.
export const SchoolIcon = () => (
	<svg {...tile}><path d="M3 20.5h18M5 20.5V10l7-4.5 7 4.5v10.5M12 5.5V2.5h3.5M9.5 20.5v-5h5v5" /><path d="M9 11.5h.01M15 11.5h.01" /></svg>
);
