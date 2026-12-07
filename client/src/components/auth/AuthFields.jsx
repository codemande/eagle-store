import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import { passwordStrength } from "./authValidation";

// Joins the ids of the hint and error so screen readers read both.
const describedBy = (...ids) => ids.filter(Boolean).join(" ") || undefined;

export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="auth-field-error">
      <AlertCircle size={15} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

// labelAside renders at the end of the label row (e.g. "Forgot password?").
export const TextField = forwardRef(function TextField(
  { id, label, hint, error, labelAside, className = "", ...inputProps },
  ref
) {
  // An error replaces the hint.
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={`auth-field ${className}`}>
      <div className="auth-label-row">
        <label htmlFor={id} className="auth-label">{label}</label>
        {labelAside}
      </div>
      <input
        ref={ref}
        id={id}
        className="auth-input"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy(hintId, errorId)}
        {...inputProps}
      />
      {hintId && <p id={hintId} className="auth-hint">{hint}</p>}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

// Multi-line version of TextField (same label, hint and error wiring).
export const TextAreaField = forwardRef(function TextAreaField(
  { id, label, hint, error, labelAside, className = "", ...textareaProps },
  ref
) {
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={`auth-field ${className}`}>
      <div className="auth-label-row">
        <label htmlFor={id} className="auth-label">{label}</label>
        {labelAside}
      </div>
      <textarea
        ref={ref}
        id={id}
        className="auth-input auth-textarea"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy(hintId, errorId)}
        {...textareaProps}
      />
      {hintId && <p id={hintId} className="auth-hint">{hint}</p>}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

const STRENGTH_LABELS = ["Too short", "Weak", "Fair", "Good", "Strong"];

export const PasswordField = forwardRef(function PasswordField(
  { id, label, hint, error, labelAside, showStrength = false, value = "", ...inputProps },
  ref
) {
  const [visible, setVisible] = useState(false);
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const strengthId = useId();
  const score = showStrength && value ? passwordStrength(value) : 0;

  return (
    <div className="auth-field">
      <div className="auth-label-row">
        <label htmlFor={id} className="auth-label">{label}</label>
        {labelAside}
      </div>
      <div className="auth-password">
        <input
          ref={ref}
          id={id}
          className="auth-input"
          type={visible ? "text" : "password"}
          value={value}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy(hintId, showStrength && value ? strengthId : undefined, errorId)}
          {...inputProps}
        />
        <button
          type="button"
          className="auth-password-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label="Show password"
          aria-pressed={visible}
          aria-controls={id}
          title={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      </div>

      {showStrength && value && (
        <div className="auth-strength" data-score={score}>
          <div className="auth-strength-bars" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => <span key={n} className={n <= score ? "is-on" : ""} />)}
          </div>
          <p id={strengthId} className="auth-strength-text" aria-live="polite">
            Password strength: <strong>{STRENGTH_LABELS[score]}</strong>
          </p>
        </div>
      )}

      {hintId && <p id={hintId} className="auth-hint">{hint}</p>}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

// The live region stays mounted so screen readers announce new messages.
export function FormAlert({ message, tone = "error" }) {
  return (
    <div className="auth-alert-slot" aria-live="assertive" aria-atomic="true">
      {message && (
        <div className={`auth-alert auth-alert--${tone}`} role={tone === "error" ? "alert" : "status"}>
          <AlertCircle size={18} aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}

export function SubmitButton({ busy, busyText, children }) {
  return (
    <button type="submit" className="auth-btn" disabled={busy} aria-busy={busy || undefined}>
      {busy ? (
        <span className="es-btn-loading">
          <span className="es-spinner" aria-hidden="true" />
          {busyText}
        </span>
      ) : children}
    </button>
  );
}
