import { useContext, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import apiClient from "../services/apiClient";
import AuthContext from "../context/AuthContext";
import AuthLayout from "../components/auth/AuthLayout";
import { TextField, PasswordField, FormAlert, SubmitButton, FieldError } from "../components/auth/AuthFields";
import {
  emailError, fullnameError, phoneError, newPasswordError, focusFirstError, PASSWORD_MIN,
} from "../components/auth/authValidation";
import Seo from "../seo/Seo";

const EMPTY = { fullname: "", email: "", phone: "", password: "" };
const ORDER = ["signup-fullname", "signup-email", "signup-phone", "signup-password", "signup-agree"];

function validate(values, agreed) {
  const errors = {};
  const checks = {
    "signup-fullname": fullnameError(values.fullname),
    "signup-email": emailError(values.email),
    "signup-phone": phoneError(values.phone),
    "signup-password": newPasswordError(values.password),
    "signup-agree": agreed ? "" : "Please tick this box to continue",
  };
  for (const [id, message] of Object.entries(checks)) if (message) errors[id] = message;
  return errors;
}

// Server field names -> input ids, so its errors show under the right field.
const SERVER_FIELDS = { fullname: "signup-fullname", email: "signup-email", phone: "signup-phone", password: "signup-password" };

function SignUp() {
  const location = useLocation();
  const navigate = useNavigate();
  const { showNotice } = useContext(AuthContext);
  const from = location.state?.from;

  const [values, setValues] = useState(EMPTY);
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    const next = { ...values, [name]: value };
    setValues(next);
    if (submitted) setErrors(validate(next, agreed));
  }

  function handleAgree(event) {
    setAgreed(event.target.checked);
    if (submitted) setErrors(validate(values, event.target.checked));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    const found = validate(values, agreed);
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(found, ORDER);
      return;
    }

    setBusy(true);
    setFormError("");
    try {
      await apiClient.post("/api/v1/auth/register", { ...values, email: values.email.trim(), fullname: values.fullname.trim() });
      showNotice?.("Your account is ready. Log in to get started.");
      navigate("/login", { replace: true, state: { email: values.email.trim(), ...(from ? { from } : {}) } });
    } catch (err) {
      // The server explains what went wrong, e.g. "User already exists" or
      // "Too many accounts created from this network".
      const data = err.response?.data;
      const serverErrors = {};
      for (const item of data?.errors || []) {
        for (const [field, message] of Object.entries(item || {})) {
          if (SERVER_FIELDS[field] && !serverErrors[SERVER_FIELDS[field]]) serverErrors[SERVER_FIELDS[field]] = message;
        }
      }
      if (Object.keys(serverErrors).length) {
        setErrors(serverErrors);
        focusFirstError(serverErrors, ORDER);
      }
      setFormError(
        data?.message || data?.error ||
        (err.response ? "Something went wrong. Please try again." : "We couldn't reach the store. Check your connection and try again.")
      );
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      brandTitle="Grow your green corner."
      brandText="Create a free account to save your favourite plants, follow every order and check out faster."
    >
      <Seo title="Create an Account" description="Create a free Eagle Store account to save your wishlist and track your orders." />

      <div className="auth-heading">
        <h1>Create your account</h1>
        <p>It’s free and takes less than a minute.</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormAlert message={formError} />

        <TextField
          id="signup-fullname"
          label="Full name"
          type="text"
          name="fullname"
          autoComplete="name"
          required
          value={values.fullname}
          onChange={handleChange}
          error={errors["signup-fullname"]}
        />

        <TextField
          id="signup-email"
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={values.email}
          onChange={handleChange}
          error={errors["signup-email"]}
        />

        <TextField
          id="signup-phone"
          label="Phone number"
          type="tel"
          name="phone"
          autoComplete="tel"
          inputMode="tel"
          required
          value={values.phone}
          onChange={handleChange}
          hint="Include your country code, for example +234 801 234 5678."
          error={errors["signup-phone"]}
        />

        <PasswordField
          id="signup-password"
          label="Password"
          name="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN}
          showStrength
          value={values.password}
          onChange={handleChange}
          hint={`At least ${PASSWORD_MIN} characters. Mixing words, numbers and symbols makes it stronger.`}
          error={errors["signup-password"]}
        />

        <div className="auth-field">
          <label className="auth-check" htmlFor="signup-agree">
            <input
              type="checkbox"
              id="signup-agree"
              name="agree"
              required
              checked={agreed}
              onChange={handleAgree}
              aria-invalid={errors["signup-agree"] ? "true" : undefined}
              aria-describedby={errors["signup-agree"] ? "signup-agree-error" : undefined}
            />
            <span className="auth-check-box" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
            <span>I understand Eagle Store is a demo shop and no real plants are shipped.</span>
          </label>
          <FieldError id="signup-agree-error">{errors["signup-agree"]}</FieldError>
        </div>

        <SubmitButton busy={busy} busyText="Creating account…">Create account</SubmitButton>
      </form>

      <div className="auth-switch">
        <span className="auth-divider"><span>Already have an account?</span></span>
        <Link to="/login" state={from ? { from } : undefined} className="auth-btn auth-btn--outline">
          Log in
        </Link>
      </div>
    </AuthLayout>
  );
}

export default SignUp;
