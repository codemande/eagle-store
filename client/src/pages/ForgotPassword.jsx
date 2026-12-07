import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MailCheck } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout";
import { TextField, FormAlert, SubmitButton } from "../components/auth/AuthFields";
import { emailError } from "../components/auth/authValidation";
import Seo from "../seo/Seo";
import { requestPasswordReset } from "../services/passwordService";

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
    const problem = emailError(email);
    if (problem) {
      setFieldError(problem);
      document.getElementById("forgot-email")?.focus();
      return;
    }

    setFieldError("");
    setError("");
    setSending(true);
    try {
      const value = email.trim();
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
    <AuthLayout
      brandTitle="It happens to the best of us."
      brandText="Enter the email you signed up with and we’ll send you a link to choose a new password."
    >
      <Seo title="Forgot Password" description="Reset the password of your Eagle Store account." noindex />

      {sentTo ? (
        <div className="auth-result" role="status">
          <span className="auth-result-icon"><MailCheck size={30} aria-hidden="true" /></span>
          <h1>Check your inbox</h1>
          <p className="auth-result-text">{sentMessage}</p>
          <p className="auth-result-hint">
            We sent it to <strong>{sentTo}</strong>. The link works once and expires in 20 minutes.
            Nothing there after a few minutes? Check your spam folder or try again.
          </p>
          <Link to="/login" state={{ email: sentTo }} className="auth-btn">Back to log in</Link>
          <button type="button" className="auth-text-btn" onClick={() => setSentTo("")}>
            Use a different email
          </button>
        </div>
      ) : (
        <>
          <div className="auth-heading">
            <h1>Forgot your password?</h1>
            <p>Enter your email and we’ll send you a reset link.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <FormAlert message={error} />
            <TextField
              id="forgot-email"
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (fieldError) setFieldError(""); }}
              error={fieldError}
            />
            <SubmitButton busy={sending} busyText="Sending link…">Send reset link</SubmitButton>
          </form>

          <p className="auth-footnote">
            Remembered it? <Link to="/login" state={email ? { email } : undefined} className="auth-link">Back to log in</Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}

export default ForgotPassword;
