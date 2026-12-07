import { CircleCheck, CircleAlert, TriangleAlert, Info, X } from "lucide-react";
import { Link } from "react-router-dom";

const ICONS = { success: CircleCheck, error: CircleAlert, warning: TriangleAlert, info: Info };

// Presentational card shared by the toaster and the "waking server" notice.
function ToastCard({ type = "info", title, message, action, icon, onClose, onAction, children, className = "", ...rest }) {
  const Icon = ICONS[type] || Info;
  return (
    <div className={`es-toast es-toast--${type} ${className}`.trim()} {...rest}>
      <span className="es-toast-icon" aria-hidden="true">
        {icon || <Icon size={18} strokeWidth={2.2} />}
      </span>
      <div className="es-toast-body">
        {title && <p className="es-toast-title">{title}</p>}
        {message && <p className="es-toast-message">{message}</p>}
        {action?.to && (
          <Link className="es-toast-action" to={action.to} onClick={onAction}>
            {action.label}
          </Link>
        )}
        {!action?.to && action?.onClick && (
          <button
            type="button"
            className="es-toast-action es-toast-action--button"
            onClick={() => {
              action.onClick();
              onAction?.();
            }}
          >
            {action.label}
          </button>
        )}
      </div>
      {onClose && (
        <button type="button" className="es-toast-close" aria-label="Dismiss notification" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </button>
      )}
      {children}
    </div>
  );
}

export default ToastCard;
