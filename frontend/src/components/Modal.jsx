import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLockBody } from "../lib/useFetch";

export function Modal({ open, onClose, title, eyebrow, children, size = "md", className = "" }) {
  const panelRef = useRef(null);
  useLockBody(open);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    const timer = setTimeout(() => {
      const focusable = panelRef.current?.querySelector(
        "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]"
      );
      focusable?.focus();
    }, 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="modal-shell" role="presentation">
      <div className="modal-shell__overlay" onClick={onClose} />
      <div className={`modal modal--${size} ${className}`} role="dialog" aria-modal="true" aria-label={title} ref={panelRef}>
        <div className="modal__header">
          <div>
            {eyebrow && <p className="modal__eyebrow">{eyebrow}</p>}
            {title && <h2 className="modal__title">{title}</h2>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <X size={19} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>,
    document.body
  );
}
