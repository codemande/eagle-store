import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, LinkIcon } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout";
import { PasswordField, FormAlert, SubmitButton } from "../components/auth/AuthFields";
import { newPasswordError, focusFirstError, PASSWORD_MIN } from "../components/auth/authValidation";
import Seo from "../seo/Seo";
import { checkResetToken, resetPassword } from "../services/passwordService";

// Same rules as the server.
function validate(password, confirm) {
  const errors = {};
  const problem = newPasswordError(password);
  if (problem) errors["reset-password"] = problem;
  else if (confirm !== password) errors["reset-confirm"] = "The two passwords don't match";
  return errors;
}

function ResetPassword() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  // checking -> ready -> done, or invalid when the link is wrong/used/expired
  const [stage, setStage] = useState("checking");
  const [linkError, setLinkError] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [doneMessage, setDoneMessage] = useState("");
  const passwordRef = useRef(null);

  // Check the link first, so nobody types a new password into a dead link.
  useEffect(() => {
    let cancelled = false;
    if (!/^[a-f0-9]{40}$/i.test(token)) {
      setLinkError("This reset link is incomplete or wrong. Please ask for a new one.");
      setStage("invalid");
      return undefined;
    }
    checkResetToken(token)
      .then(() => { if (!cancelled) setStage("ready"); })
      .catch((err) => {
        if (cancelled) return;
        // No answer from the server: let them try anyway rather than block them.
        if (!err.status) { setStage("ready"); return; }
        setLinkError(err.message);
        setStage("invalid");
      });
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    if (stage === "ready") passwordRef.current?.focus();
  }, [stage]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const found = validate(password, confirm);
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(found, ["reset-password", "reset-confirm"]);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const message = await resetPassword(token, password);
      setDoneMessage(message);
      setStage("done");
    } catch (err) {
      if (err.status === 400) {
        setLinkError(err.message);
        setStage("invalid");
      } else {
        setError(err.message);
      }
    } finally {
      setSaving(false);
    }
  }

  function onChange(setter, field) {
    return (e) => {
      setter(e.target.value);
      if (submitted) {
        setErrors(field === "password" ? validate(e.target.value, confirm) : validate(password, e.target.value));
      }
    };
  }

  let content;
  if (stage === "checking") {
    content = (
      <div className="auth-result" role="status">
        <h1 className="visually-hidden">Reset your password</h1>
        <p className="auth-checking"><span className="es-spinner" aria-hidden="true" /> Checking your reset link…</p>
      </div>
    );
  } else if (stage === "invalid") {
    content = (
      <div className="auth-result" role="alert">
        <span className="auth-result-icon auth-result-icon--warn"><LinkIcon size={28} aria-hidden="true" /></span>
        <h1>This link can’t be used</h1>
        <p className="auth-result-text">{linkError}</p>
        <p className="auth-result-hint">Reset links work once and expire after 20 minutes. Only the newest link you asked for works.</p>
        <Link to="/forgot-password" className="auth-btn">Get a new link</Link>
        <Link to="/login" className="auth-text-btn">Back to log in</Link>
      </div>
    );
  } else if (stage === "done") {
    content = (
      <div className="auth-result" role="status">
        <span className="auth-result-icon"><CheckCircle2 size={30} aria-hidden="true" /></span>
        <h1>Password changed</h1>
        <p className="auth-result-text">{doneMessage}</p>
        <p className="auth-result-hint">For your safety we logged you out on every device.</p>
        <button type="button" className="auth-btn" onClick={() => navigate("/login", { replace: true })}>
          Log in
        </button>
      </div>
    );
  } else {
    content = (
      <>
        <div className="auth-heading">
          <h1>Choose a new password</h1>
          <p>Use at least {PASSWORD_MIN} characters. A short sentence is easy to remember.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <FormAlert message={error} />

          <PasswordField
            id="reset-password"
            ref={passwordRef}
            label="New password"
            name="new-password"
            autoComplete="new-password"
            showStrength
            value={password}
            onChange={onChange(setPassword, "password")}
            error={errors["reset-password"]}
          />

          <PasswordField
            id="reset-confirm"
            label="Confirm new password"
            name="confirm-password"
            autoComplete="new-password"
            value={confirm}
            onChange={onChange(setConfirm, "confirm")}
            error={errors["reset-confirm"]}
          />

          <SubmitButton busy={saving} busyText="Saving…">Save new password</SubmitButton>
        </form>

        <p className="auth-footnote">
          Changed your mind? <Link to="/login" className="auth-link">Back to log in</Link>
        </p>
      </>
    );
  }

  return (
    <AuthLayout
      brandTitle="Almost there."
      brandText="Choose a new password for your Eagle Store account. Once it’s saved, you can log in straight away."
    >
      <Seo title="Reset Password" description="Choose a new password for your Eagle Store account." noindex />
      {content}
    </AuthLayout>
  );
}

export default ResetPassword;
