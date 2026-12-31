import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';

// Diálogo modal nativo: atrapa el foco, cierra con Esc y devuelve el foco al botón que lo abrió.
export function Dialog({ title, children, onClose, role = 'dialog' }) {
	const ref = useRef(null);
	const titleId = useId();

	useEffect(() => {
		const dialog = ref.current;
		if (dialog && !dialog.open) dialog.showModal?.();
		return () => dialog?.open && dialog.close();
	}, []);

	return (
		<dialog
			ref={ref}
			className="dialog"
			role={role}
			aria-labelledby={titleId}
			onCancel={event => { event.preventDefault(); onClose(); }}
		>
			<h2 className="dialog__title" id={titleId}>{title}</h2>
			{children}
		</dialog>
	);
}

const ConfirmContext = createContext(() => Promise.resolve(false));

// const confirm = useConfirm();
// await confirm({ title, message, confirmLabel, danger, input: { label, placeholder, maxLength } })
//   -> false si cancela; true (o { value } si pidió un dato) si confirma.
// Con opciones: { label, items: [{ value, label }] } muestra radios (la primera marcada) y devuelve { value }.
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }) {
	const [request, setRequest] = useState(null);
	const [value, setValue] = useState('');

	const confirm = useCallback(options => new Promise(resolve => {
		setValue(options.opciones?.items[0]?.value ?? '');
		setRequest({ ...options, resolve });
	}), []);

	const finish = result => {
		request?.resolve(result);
		setRequest(null);
	};

	// Lo que devuelve confirm() al aceptar: el dato escrito, la opción elegida o simplemente true.
	const accept = () => {
		if (request.input) return finish({ value: value.trim() });
		if (request.opciones) return finish({ value });
		return finish(true);
	};

	return (
		<ConfirmContext.Provider value={confirm}>
			{children}
			{request && (
				<Dialog title={request.title} role="alertdialog" onClose={() => finish(false)}>
					<form method="dialog" className="dialog__body" onSubmit={event => { event.preventDefault(); accept(); }}>
						{request.message && <p className="dialog__message">{request.message}</p>}
						{request.input && (
							<div className="field">
								<label className="field__label" htmlFor="confirm-input">{request.input.label}</label>
								<input id="confirm-input" value={value} maxLength={request.input.maxLength} placeholder={request.input.placeholder}
									onChange={event => setValue(event.target.value)} />
							</div>
						)}
						{request.opciones && (
							<fieldset className="opciones">
								<legend className="field__label">{request.opciones.label}</legend>
								{request.opciones.items.map(item => (
									<label key={item.value} className="opcion">
										<input type="radio" name="confirm-opcion" value={item.value} checked={value === item.value} onChange={() => setValue(item.value)} />
										<span className="opcion__titulo">{item.label}</span>
									</label>
								))}
							</fieldset>
						)}
						<div className="dialog__actions">
							<button type="button" className="button button--secondary" onClick={() => finish(false)} autoFocus>
								{request.cancelLabel || 'Cancelar'}
							</button>
							<button type="submit" className={`button ${request.danger ? 'button--danger' : 'button--primary'}`}>
								{request.confirmLabel || 'Confirmar'}
							</button>
						</div>
					</form>
				</Dialog>
			)}
		</ConfirmContext.Provider>
	);
}
