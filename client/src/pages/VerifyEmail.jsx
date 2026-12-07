import { useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, LinkIcon, MailCheck } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout";
import { FormAlert } from "../components/auth/AuthFields";
import AuthContext from "../context/AuthContext";
import Seo from "../seo/Seo";
import { verifyEmail, resendVerificationEmail } from "../services/emailVerificationService";

function VerifyEmail() {
  const { token = "" } = useParams();
  const { user, setUser, loading: authLoading } = useContext(AuthContext);
  // checking -> done | invalid
  const [stage, setStage] = useState(() => (/^[a-f0-9]{40}$/i.test(token) ? "checking" : "invalid"));
  const [linkError, setLinkError] = useState(
    /^[a-f0-9]{40}$/i.test(token) ? "" : "This verification link is incomplete or wrong."
  );
  const [resend, setResend] = useState({ busy: false, sent: "", error: "" });

  useEffect(() => {
    if (!/^[a-f0-9]{40}$/i.test(token)) return undefined;
    let cancelled = false;
    verifyEmail(token)
      .then(() => {
        if (cancelled) return;
        setStage("done");
        setUser((current) => (current ? { ...current, isEmailVerified: true } : current));
      })
      .catch((err) => {
        if (cancelled) return;
        setLinkError(err.message);
        setStage("invalid");
      });
    return () => { cancelled = true; };
  }, [token, setUser]);

  async function sendNewLink() {
    setResend({ busy: true, sent: "", error: "" });
    try {
      const message = await resendVerificationEmail();
      setResend({ busy: false, sent: message, error: "" });
    } catch (err) {
      setResend({ busy: false, sent: "", error: err.message });
    }
  }

  const alreadyVerified = Boolean(user?.isEmailVerified);
  let content;
  if (stage === "checking") {
    content = (
      <div className="auth-result" role="status">
        <h1 className="visually-hidden">Verify your email</h1>
        <p className="auth-checking"><span className="es-spinner" aria-hidden="true" /> Verifying your email…</p>
      </div>
    );
  } else if (stage === "done") {
    content = (
      <div className="auth-result" role="status">
        <span className="auth-result-icon"><CheckCircle2 size={30} aria-hidden="true" /></span>
        <h1>Email verified</h1>
        <p className="auth-result-text">Thanks for confirming your email address. Your account is all set.</p>
        {user ? (
          <Link to="/shop" className="auth-btn">Start shopping</Link>
        ) : (
          <Link to="/login" className="auth-btn">Log in</Link>
        )}
        <Link to="/" className="auth-text-btn">Go to the home page</Link>
      </div>
    );
  } else if (alreadyVerified) {
    content = (
      <div className="auth-result" role="status">
        <span className="auth-result-icon"><MailCheck size={30} aria-hidden="true" /></span>
        <h1>You’re already verified</h1>
        <p className="auth-result-text">Your email address is confirmed, so there’s nothing more to do.</p>
        <Link to="/shop" className="auth-btn">Start shopping</Link>
      </div>
    );
  } else {
    content = (
      <div className="auth-result" role="alert">
        <span className="auth-result-icon auth-result-icon--warn"><LinkIcon size={28} aria-hidden="true" /></span>
        <h1>This link can’t be used</h1>
        <p className="auth-result-text">{linkError}</p>
        <p className="auth-result-hint">
          Verification links work once and expire after 24 hours. Only the newest link we sent works.
        </p>
        {user ? (
          <>
            <FormAlert message={resend.error} />
            <p className="auth-result-hint" role="status" aria-live="polite">
              {resend.sent && <strong>{resend.sent} Check your inbox (and spam folder).</strong>}
            </p>
            <button type="button" className="auth-btn" onClick={sendNewLink} disabled={resend.busy} aria-busy={resend.busy || undefined}>
              {resend.busy ? (
                <span className="es-btn-loading"><span className="es-spinner" aria-hidden="true" />Sending…</span>
              ) : "Send me a new link"}
            </button>
          </>
        ) : !authLoading && (
          <Link to="/login" className="auth-btn" state={{ from: `/verify-email/${token}` }}>
            Log in to get a new link
          </Link>
        )}
        <Link to="/" className="auth-text-btn">Go to the home page</Link>
      </div>
    );
  }

  return (
    <AuthLayout
      brandTitle="Welcome to Eagle Store."
      brandText="Confirming your email keeps your account secure and makes sure order updates reach you."
    >
      <Seo title="Verify Email" description="Confirm the email address of your Eagle Store account." noindex />
      {content}
    </AuthLayout>
  );
}

export default VerifyEmail;
