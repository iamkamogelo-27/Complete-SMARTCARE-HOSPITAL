import React, { useEffect } from 'react';

export default function Alert({ message, type = 'info', onClose }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => onClose?.(), 4500);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  return (
    <div className={`alert alert-${type}`}>
      <span>{message}</span>
      <button type="button" className="alert-close" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
