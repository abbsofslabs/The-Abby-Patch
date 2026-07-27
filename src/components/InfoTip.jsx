import { useEffect, useId, useRef, useState } from 'react';

/**
 * Small "i" control that reveals plain-language help for a tool box.
 */
export default function InfoTip({ label = 'More information', children }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handlePointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <span className="abby-patch__info-tip" ref={rootRef}>
      <button
        type="button"
        className={`abby-patch__info-tip-button ${
          open ? 'abby-patch__info-tip-button--open' : ''
        }`}
        aria-expanded={open}
        aria-controls={tipId}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
      >
        i
      </button>
      {open && (
        <div id={tipId} className="abby-patch__info-tip-panel" role="note">
          {typeof children === 'string' ? <p>{children}</p> : children}
          <button
            type="button"
            className="abby-patch__info-tip-close"
            onClick={() => setOpen(false)}
          >
            Got it
          </button>
        </div>
      )}
    </span>
  );
}
