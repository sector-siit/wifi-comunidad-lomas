"use client";

import { useId, useRef } from "react";
import { TermsContent } from "@/components/terms-content";

/**
 * Botón y modal de términos. Se abre sin navegar, así no se pierde lo cargado ni
 * los parámetros de la conexión. Usa <dialog>: showModal() deja inerte el resto
 * de la página y Escape lo cierra.
 */
export function TermsModal({ label }: { label: string }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const open = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // Los navegadores embebidos antiguos pueden no tener showModal().
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    closeRef.current?.focus();
  };

  const restoreFocus = () => triggerRef.current?.focus();

  const close = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close(); // dispara onClose
    else {
      dialog.removeAttribute("open");
      restoreFocus();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className="underline hover:text-primary-hover"
      >
        {label}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-modal="true"
        onClose={restoreFocus}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            close();
          }
        }}
        className="fixed inset-0 z-50 m-auto h-5/6 w-11/12 max-w-form flex-col rounded-2xl bg-white p-0 shadow-card open:flex backdrop:bg-black/60"
      >
        <div className="flex justify-end px-4 pt-4 shrink-0">
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            className="px-3 py-1 text-primary font-bold text-lg rounded hover:text-primary-hover focus:outline-none focus:ring-1 focus:ring-primary"
          >
            Cerrar
          </button>
        </div>
        {/* tabIndex: permite desplazar el texto con el teclado. */}
        <div tabIndex={0} className="flex-1 overflow-y-auto px-6 pb-6 text-left">
          <TermsContent titleId={titleId} />
        </div>
      </dialog>
    </>
  );
}
