import { useContext, useState } from "react";
import AuthContext from "../../context/AuthContext";
import { PasswordField, FormAlert, SubmitButton } from "../auth/AuthFields";
import { focusFirstError, newPasswordError, PASSWORD_MIN } from "../auth/authValidation";
import { changePassword } from "../../services/profileService";

const FIELD_ORDER = ["password-current", "password-new", "password-confirm"];
const SERVER_FIELDS = { oldPassword: "password-current", newPassword: "password-new" };
const EMPTY = { current: "", next: "", confirm: "" };

// Mirrors the server rules.
function validate(form) {
  const errors = {};
  if (!form.current) errors["password-current"] = "Please enter your current password";
  const problem = newPasswordError(form.next);
  if (problem) errors["password-new"] = problem;
  else if (form.next === form.current) errors["password-new"] = "Choose a password that's different from your current one";
  else if (form.confirm !== form.next) errors["password-confirm"] = "The two passwords don't match";
  return errors;
}

function ChangePasswordForm() {
  const { user, showNotice } = useContext(AuthContext);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function update(key) {
    return (event) => {
      const next = { ...form, [key]: event.target.value };
      setForm(next);
      if (submitted) setErrors(validate(next));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    setError("");

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstError(found, FIELD_ORDER);
      return;
    }

    setSaving(true);
    try {
      const message = await changePassword(form.current, form.next);
      setForm(EMPTY);
      setSubmitted(false);
      setErrors({});
      showNotice(message, { type: "success", title: "Password changed" });
    } catch (err) {
      if (err.code === "DEMO_READ_ONLY") return;
      const fieldErrors = {};
      for (const [field, message] of Object.entries(err.fields || {})) {
        if (SERVER_FIELDS[field]) fieldErrors[SERVER_FIELDS[field]] = message;
      }
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        focusFirstError(fieldErrors, FIELD_ORDER);
      } else {
        setError(err.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="auth-form profile-form" onSubmit={handleSubmit} noValidate aria-labelledby="profile-password-title">
      <FormAlert message={error} />
      {/* Lets password managers link the change to this account. */}
      <input type="email" name="username" autoComplete="username" value={user?.email || ""} hidden readOnly />

      <PasswordField
        id="password-current"
        label="Current password"
        autoComplete="current-password"
        value={form.current}
        onChange={update("current")}
        error={errors["password-current"]}
      />
      <div className="profile-grid">
        <PasswordField
          id="password-new"
          label="New password"
          autoComplete="new-password"
          value={form.next}
          onChange={update("next")}
          error={errors["password-new"]}
          hint={`At least ${PASSWORD_MIN} characters. A longer mix of words, numbers and symbols is stronger.`}
          showStrength
          maxLength={72}
        />
        <PasswordField
          id="password-confirm"
          label="Confirm new password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={update("confirm")}
          error={errors["password-confirm"]}
          maxLength={72}
        />
      </div>
      <p className="auth-hint">You'll stay signed in here. Other devices will need to log in again, and we'll email you to confirm.</p>

      <div className="profile-actions">
        <SubmitButton busy={saving} busyText="Updating…">Update password</SubmitButton>
      </div>
    </form>
  );
}

export default ChangePasswordForm;
