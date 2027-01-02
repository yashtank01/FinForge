import { AlertCircle, X } from 'lucide-react';

export default function ErrorBanner({ message, onDismiss, className = '' }) {
  if (!message) return null;

  return (
    <div
      className={`animate-banner-in flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle size={18} className="shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="p-1 text-red-400 hover:text-red-700 rounded-lg transition-colors shrink-0"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
