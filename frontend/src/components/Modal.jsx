import { useLayoutEffect, useRef } from 'react';

/** Native modal dialog: the browser moves focus in, keeps it there and returns it on close. */
export default function Modal({ onClose, className = '', children, ...props }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`fixed inset-0 m-0 w-full h-full max-w-none max-h-none bg-transparent text-inherit ${className}`}
      {...props}
    >
      {children}
    </dialog>
  );
}
