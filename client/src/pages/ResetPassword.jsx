import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Eye, EyeOff, CheckCircle2, LinkIcon } from "lucide-react";
import LoginLeftCard from "../components/login/LoginLeftCard";
import Spinner from "../components/loading/Spinner";
import Seo from "../seo/Seo";
import { checkResetToken, resetPassword } from "../services/passwordService";
import "./styles/Login.css";
import "../components/login/styles/LoginRightCard.css";
import "./styles/PasswordReset.css";

const MIN = 8;
const MAX = 72;

// Same rules as the server.
function validate(password, confirm) {
  const errors = {};
  if (!password) errors.password = "Please enter a new password";
  else if (password.length < MIN) errors.password = `Use at least ${MIN} characters`;
  else if (new TextEncoder().encode(password).length > MAX) errors.password = `Use at most ${MAX} characters`;
  if (!errors.password && confirm !== password) errors.confirm = "The two passwords don't match";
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
  const [show, setShow] = useState(false);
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
    const formErrors = validate(password, confirm);
    setErrors(formErrors);
    if (Object.keys(formErrors).length) return;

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
        const next = field === "password" ? validate(e.target.value, confirm) : validate(password, e.target.value);
        setErrors(next);
      }
    };
  }

  let content;
  if (stage === "checking") {
    content = (
      <div className="pwReset-panel" role="status">
        <span className="pwReset-checking"><Spinner /> Checking your reset link…</span>
      </div>
    );
  } else if (stage === "invalid") {
    content = (
      <div className="pwReset-panel" role="alert">
        <LinkIcon size={40} className="pwReset-icon pwReset-icon--warn" aria-hidden="true" />
        <h2 className="pwReset-title">This link can’t be used</h2>
        <p className="pwReset-text">{linkError}</p>
        <p className="pwReset-hint">Reset links work once and expire after 20 minutes. Only the newest link you asked for works.</p>
        <Link to="/forgot-password" className="loginRightCard-input loginRightCard-btn pwReset-btn">
          Get a new link
        </Link>
        <Link to="/login" className="loginRightCard-label pwReset-back">Back to <span>login</span></Link>
      </div>
    );
  } else if (stage === "done") {
    content = (
      <div className="pwReset-panel" role="status">
        <CheckCircle2 size={44} className="pwReset-icon" aria-hidden="true" />
        <h2 className="pwReset-title">Password changed</h2>
        <p className="pwReset-text">{doneMessage}</p>
        <p className="pwReset-hint">For your safety we logged you out on every device.</p>
        <button type="button" className="loginRightCard-input loginRightCard-btn pwReset-btn" onClick={() => navigate("/login", { replace: true })}>
          Log in
        </button>
      </div>
    );
  } else {
    content = (
      <form onSubmit={handleSubmit} noValidate>
        <h2 className="pwReset-title">Choose a new password</h2>
        <p className="loginRightCard-context">Use at least {MIN} characters. A short sentence is easy to remember.</p>

        {error && <p className="pwReset-alert" role="alert">{error}</p>}

        <label className="loginRightCard-label" htmlFor="reset-password">New password</label>
        <div className="pwReset-password">
          <input
            id="reset-password"
            ref={passwordRef}
            className="loginRightCard-input"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={onChange(setPassword, "password")}
            aria-invalid={errors.password ? "true" : "false"}
            aria-describedby={errors.password ? "reset-password-error" : undefined}
          />
          <button
            type="button"
            className="pwReset-toggle"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide passwords" : "Show passwords"}
            aria-pressed={show}
          >
            {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
        {errors.password && <p id="reset-password-error" className="pwReset-field-error">{errors.password}</p>}

        <label className="loginRightCard-label" htmlFor="reset-confirm">Type it again</label>
        <input
          id="reset-confirm"
          className="loginRightCard-input"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={confirm}
          onChange={onChange(setConfirm, "confirm")}
          aria-invalid={errors.confirm ? "true" : "false"}
          aria-describedby={errors.confirm ? "reset-confirm-error" : undefined}
        />
        {errors.confirm && <p id="reset-confirm-error" className="pwReset-field-error">{errors.confirm}</p>}

        <button className="loginRightCard-input loginRightCard-btn" type="submit" disabled={saving}>
          {saving ? <span className="es-btn-loading"><Spinner /> Saving…</span> : "Save new password"}
        </button>

        <Link to="/login" className="loginRightCard-label pwReset-back">Back to <span>login</span></Link>
      </form>
    );
  }

  return (
    <div className="login-container">
      <Seo title="Reset Password" description="Choose a new password for your Eagle Store account." noindex />
      <div className="login-card-container">
        <LoginLeftCard
          title="Almost there"
          text="Choose a new password for your Eagle Store account. Once it’s saved, you can log in straight away."
          showOptions={false}
        />
        <div className="loginRightCard-container">
          <div className="loginRightCard-overlay">{content}</div>
        </div>
      </div>
    </div>
  );
}

export default ResetPassword;
