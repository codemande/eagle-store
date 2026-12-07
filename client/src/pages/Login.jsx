import { useContext, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthContext from "../context/AuthContext";
import AuthLayout from "../components/auth/AuthLayout";
import { TextField, PasswordField, FormAlert, SubmitButton } from "../components/auth/AuthFields";
import { emailError, focusFirstError, safeRedirect } from "../components/auth/authValidation";
import Seo from "../seo/Seo";

function validate({ email, password }) {
  const errors = {};
  const e = emailError(email);
  if (e) errors["login-email"] = e;
  if (!password) errors["login-password"] = "Please enter your password";
  return errors;
}

function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, showNotice } = useContext(AuthContext);

  // Where to go after logging in: the page that sent the user here (e.g.
  // checkout or My Orders), or the home page.
  const from = location.state?.from;
  const afterLogin = safeRedirect(from);

  // Sign up and the password pages pass along the email already typed.
  const [email, setEmail] = useState(typeof location.state?.email === "string" ? location.state.email : "");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  function update(setter, nextValues) {
    return (event) => {
      setter(event.target.value);
      if (submitted) setErrors(validate(nextValues(event.target.value)));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    const found = validate({ email, password });
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(found, ["login-email", "login-password"]);
      return;
    }

    setBusy(true);
    setFormError("");
    const { ok, message } = await login(email.trim(), password);
    if (ok) {
      showNotice?.(message || "Welcome back!");
      navigate(afterLogin, { replace: true });
      return;
    }
    // Wrong details, too many attempts, or the store can't be reached.
    setFormError(message || "We couldn't log you in. Please try again.");
    setBusy(false);
  }

  return (
    <AuthLayout
      brandTitle="Your plants missed you."
      brandText="Log in to follow your orders, keep your wishlist in sync and check out in a few taps."
    >
      <Seo title="Log In" description="Log in to your Eagle Store account to see your orders and wishlist." />

      <div className="auth-heading">
        <h1>Welcome back</h1>
        <p>Log in to your Eagle Store account.</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormAlert message={formError} />

        <TextField
          id="login-email"
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={email}
          onChange={update(setEmail, (v) => ({ email: v, password }))}
          error={errors["login-email"]}
        />

        <PasswordField
          id="login-password"
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={update(setPassword, (v) => ({ email, password: v }))}
          error={errors["login-password"]}
          labelAside={
            <Link to="/forgot-password" state={email ? { email } : undefined} className="auth-link auth-link--small">
              Forgot password?
            </Link>
          }
        />

        <SubmitButton busy={busy} busyText="Logging in…">Log in</SubmitButton>
      </form>

      <div className="auth-switch">
        <span className="auth-divider"><span>New to Eagle Store?</span></span>
        <Link to="/signup" state={from ? { from } : undefined} className="auth-btn auth-btn--outline">
          Create an account
        </Link>
      </div>
    </AuthLayout>
  );
}

export default Login;
