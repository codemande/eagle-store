import { useContext, useRef, useState } from "react";
import { Lock } from "lucide-react";
import AuthContext from "../../context/AuthContext";
import { TextField, TextAreaField, FormAlert, SubmitButton } from "../auth/AuthFields";
import { addressError, focusFirstError, fullnameError, phoneError } from "../auth/authValidation";
import { updateProfile } from "../../services/profileService";

const FIELD_ORDER = ["profile-fullname", "profile-phone", "profile-address"];
// Server field names -> input ids.
const SERVER_FIELDS = { fullname: "profile-fullname", phone: "profile-phone", address: "profile-address" };

const fromUser = (user) => ({
  fullname: user?.fullname || "",
  phone: user?.phone || "",
  address: user?.shippingAddress || "",
});

function validate(form) {
  const errors = {};
  const checks = {
    "profile-fullname": fullnameError(form.fullname),
    "profile-phone": phoneError(form.phone),
    "profile-address": addressError(form.address),
  };
  for (const [id, message] of Object.entries(checks)) if (message) errors[id] = message;
  return errors;
}

function ProfileDetailsForm() {
  const { user, setUser, showNotice } = useContext(AuthContext);
  const [form, setForm] = useState(() => fromUser(user));
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const saved = useRef(fromUser(user));

  const dirty = Object.keys(form).some((key) => form[key].trim() !== saved.current[key].trim());

  function handleChange(event) {
    const { name, value } = event.target;
    const next = { ...form, [name]: value };
    setForm(next);
    // Re-check as they type once they've tried to save.
    if (submitted) setErrors(validate(next));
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
      const result = await updateProfile({
        fullname: form.fullname.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      });
      setUser(result.user);
      saved.current = fromUser(result.user);
      setForm(fromUser(result.user));
      setSubmitted(false);
      if (result.addressSaved === false) {
        showNotice(result.message, { type: "warning", title: "Partly saved" });
      } else {
        showNotice("Checkout will use these details next time.", { type: "success", title: "Profile saved" });
      }
    } catch (err) {
      // The demo admin gets the read-only toast from apiClient.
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
    <form className="auth-form profile-form" onSubmit={handleSubmit} noValidate aria-labelledby="profile-details-title">
      <FormAlert message={error} />

      <div className="profile-grid">
        <TextField
          id="profile-fullname"
          name="fullname"
          label="Full name"
          autoComplete="name"
          value={form.fullname}
          onChange={handleChange}
          error={errors["profile-fullname"]}
          maxLength={100}
        />
        <TextField
          id="profile-phone"
          name="phone"
          type="tel"
          label="Phone number"
          autoComplete="tel"
          inputMode="tel"
          value={form.phone}
          onChange={handleChange}
          error={errors["profile-phone"]}
          hint="With country code, like +234 801 234 5678"
        />
      </div>

      <TextField
        id="profile-email"
        label="Email address"
        type="email"
        value={user?.email || ""}
        readOnly
        className="profile-readonly"
        hint="This is how you log in, so it can't be changed here."
        labelAside={
          <span className="profile-lock">
            <Lock size={14} aria-hidden="true" /> Read only
          </span>
        }
      />

      <TextAreaField
        id="profile-address"
        name="address"
        label="Default shipping address"
        autoComplete="street-address"
        rows={3}
        maxLength={300}
        value={form.address}
        onChange={handleChange}
        error={errors["profile-address"]}
        hint="Street, city and country. We fill it in at checkout for you. Leave empty to remove it."
      />

      <div className="profile-actions">
        <SubmitButton busy={saving} busyText="Saving…">Save changes</SubmitButton>
        {dirty && !saving && (
          <button
            type="button"
            className="auth-btn auth-btn--outline"
            onClick={() => {
              setForm(saved.current);
              setErrors({});
              setSubmitted(false);
              setError("");
            }}
          >
            Undo changes
          </button>
        )}
      </div>
    </form>
  );
}

export default ProfileDetailsForm;
