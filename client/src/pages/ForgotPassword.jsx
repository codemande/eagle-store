import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MailCheck } from "lucide-react";
import LoginLeftCard from "../components/login/LoginLeftCard";
import Spinner from "../components/loading/Spinner";
import Seo from "../seo/Seo";
import { requestPasswordReset } from "../services/passwordService";
import "./styles/Login.css";
import "../components/login/styles/LoginRightCard.css";
import "./styles/PasswordReset.css";

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

function ForgotPassword() {
  const location = useLocation();
  // The login page passes along the email that was already typed.
  const [email, setEmail] = useState(typeof location.state?.email === "string" ? location.state.email : "");
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [sentMessage, setSentMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (sending) return;
    const value = email.trim();
    if (!value) return setFieldError("Please enter your email address");
    if (!isEmail(value)) return setFieldError("Please enter a valid email address");

    setFieldError("");
    setError("");
    setSending(true);
    try {
      const message = await requestPasswordReset(value);
      setSentTo(value);
      setSentMessage(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="login-container">
      <Seo title="Forgot Password" description="Reset the password of your Eagle Store account." noindex />
      <div className="login-card-container">
        <LoginLeftCard
          title="Forgot your password?"
          text="It happens to the best of us. Enter the email address you signed up with and we’ll send you a link to choose a new password."
          showOptions={false}
        />
        <div className="loginRightCard-container">
          <div className="loginRightCard-overlay">
            {sentTo ? (
              <div className="pwReset-panel" role="status">
                <MailCheck size={44} className="pwReset-icon" aria-hidden="true" />
                <h2 className="pwReset-title">Check your inbox</h2>
                <p className="pwReset-text">{sentMessage}</p>
                <p className="pwReset-hint">
                  We sent it to <strong>{sentTo}</strong>. The link works once and expires in 20 minutes.
                  Nothing there after a few minutes? Check your spam folder or try again.
                </p>
                <button type="button" className="pwReset-link-button" onClick={() => setSentTo("")}>
                  Use a different email
                </button>
                <Link to="/login" className="loginRightCard-input loginRightCard-btn pwReset-btn">
                  Back to login
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <h2 className="pwReset-title">Reset your password</h2>
                <p className="loginRightCard-context">Enter your email and we’ll send you a reset link.</p>

                {error && <p className="pwReset-alert" role="alert">{error}</p>}

                <label className="loginRightCard-label" htmlFor="forgot-email">Email address</label>
                <input
                  id="forgot-email"
                  className="loginRightCard-input"
                  type="email"
                  name="email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); if (fieldError) setFieldError(""); }}
                  aria-invalid={fieldError ? "true" : "false"}
                  aria-describedby={fieldError ? "forgot-email-error" : undefined}
                />
                {fieldError && <p id="forgot-email-error" className="pwReset-field-error">{fieldError}</p>}

                <button className="loginRightCard-input loginRightCard-btn" type="submit" disabled={sending}>
                  {sending ? <span className="es-btn-loading"><Spinner /> Sending link…</span> : "Send reset link"}
                </button>

                <Link to="/login" className="loginRightCard-label pwReset-back">
                  Remembered it? <span>Back to login</span>
                </Link>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ForgotPassword;
