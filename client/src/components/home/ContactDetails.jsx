import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, AlertCircle, Sprout, Phone, Mail, MapPin, MessageCircle } from "lucide-react";
import ChatButton from "../chat/ChatButton";
import AuthContext from "../../context/AuthContext";
import Spinner from "../loading/Spinner";
import { sendContactMessage } from "../../services/contactService";
import { STORE_CONTACT } from "../../config/store";

import "./styles/ContactDetails.css"

const EMPTY = { name: "", email: "", phone: "", message: "", website: "" };
const FIELD_ORDER = ["name", "email", "phone", "message"];
const MESSAGE_MAX = 2000;

// Mirrors server/src/validators/index.js.
function validateField(name, value) {
  const v = String(value ?? "").trim();
  switch (name) {
    case "name":
      if (!v) return "Please enter your name";
      if (v.length < 2 || v.length > 100) return "Name must be 2 to 100 characters";
      return "";
    case "email":
      if (!v) return "Please enter your email address";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Please enter a valid email address";
      return "";
    case "phone": {
      if (!v) return "";
      if (!/^\+?[\d\s()-]+$/.test(v)) return "Phone number can only contain digits, spaces, +, - and brackets";
      const digits = v.replace(/\D/g, "").length;
      if (digits < 7 || digits > 15) return "Phone number must have between 7 and 15 digits";
      return "";
    }
    case "message":
      if (!v) return "Please write a message";
      if (v.length < 10) return "Your message must be at least 10 characters";
      if (v.length > MESSAGE_MAX) return `Your message can be at most ${MESSAGE_MAX.toLocaleString()} characters`;
      return "";
    default:
      return "";
  }
}

function validateForm(form) {
  const errors = {};
  for (const field of FIELD_ORDER) {
    const message = validateField(field, form[field]);
    if (message) errors[field] = message;
  }
  return errors;
}

function ContactDetails(){
  const { user } = useContext(AuthContext);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null); // { type: "success" | "error", text }
  const statusRef = useRef(null);
  const fieldRefs = useRef({});

  // Prefill from the logged-in account.
  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      name: prev.name || user.fullname || "",
      email: prev.email || user.email || "",
      phone: prev.phone || user.phone || "",
    }));
  }, [user]);

  // Focus the result so screen readers announce it.
  useEffect(() => {
    if (status) statusRef.current?.focus();
  }, [status]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (touched[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
    }
    if (status?.type === "error") setStatus(null);
  }

  function handleBlur(event) {
    const { name, value } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (sending) return;

    const formErrors = validateForm(form);
    setErrors(formErrors);
    setTouched(Object.fromEntries(FIELD_ORDER.map((f) => [f, true])));
    const firstInvalid = FIELD_ORDER.find((field) => formErrors[field]);
    if (firstInvalid) {
      fieldRefs.current[firstInvalid]?.focus();
      return;
    }

    setSending(true);
    setStatus(null);
    try {
      const { text, inInbox } = await sendContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        message: form.message.trim(),
        website: form.website,
      });
      setStatus({ type: "success", text, inInbox });
      setForm({ ...EMPTY, name: form.name, email: form.email, phone: form.phone });
      setTouched({});
      setErrors({});
    } catch (err) {
      // Show server-side field errors inline.
      if (err.fields && Object.keys(err.fields).length) {
        setErrors((prev) => ({ ...prev, ...err.fields }));
      }
      setStatus({ type: "error", text: err.message });
    } finally {
      setSending(false);
    }
  }

  function fieldProps(name) {
    const showError = touched[name] && errors[name];
    return {
      id: `contact-${name}`,
      name,
      value: form[name],
      onChange: handleChange,
      onBlur: handleBlur,
      ref: (el) => { fieldRefs.current[name] = el; },
      "aria-invalid": showError ? "true" : "false",
      "aria-describedby": showError ? `contact-${name}-error` : undefined,
    };
  }

  function fieldError(name) {
    if (!touched[name] || !errors[name]) return null;
    return (
      <p id={`contact-${name}-error`} className="contactDetails-form-error">
        {errors[name]}
      </p>
    );
  }

  const inputClass = (name, base) =>
    `${base}${touched[name] && errors[name] ? " contactDetails-input-invalid" : ""}`;

  return(
    <div className='contactDetails-container'>

      <div className='contactDetails-info-container' >

        <h2 className='contactDetails-title'>Send us Message</h2>

        <div className='contactDetails-icon-info-container'>
          <div className='contactDetails-icon-container'>
            <MessageCircle size={30} aria-hidden="true" />
          </div>

          <div>
            <p className='contactDetails-icon-title'>Live chat</p>
            <p className='contactDetails-icon-sub'>
              {user ? "Chat with our team and see replies right here." : "Log in to chat with our team. Replies show up in the chat."}
            </p>
            <ChatButton className='contactDetails-chat-btn'>
              <MessageCircle size={16} aria-hidden="true" /> Write to us
            </ChatButton>
          </div>
        </div>

        <div className='contactDetails-icon-info-container'>
          <div className='contactDetails-icon-container'>
            <Phone size={30} aria-hidden="true" />
          </div>

          <div>
            <p className='contactDetails-icon-title'>Phone</p>
            <p className='contactDetails-icon-detail'>{STORE_CONTACT.phone}</p>
            <p className='contactDetails-icon-sub'>{STORE_CONTACT.hours}</p>
          </div>
        </div>

        <div className='contactDetails-icon-info-container'>
          <div className='contactDetails-icon-container'>
            <Mail size={30} aria-hidden="true" />
          </div>
          
          <div>
            <p className='contactDetails-icon-title'>Email</p>
            <p className='contactDetails-icon-detail'>{STORE_CONTACT.email}</p>
          </div>
        </div>

        <div className='contactDetails-icon-info-container'>
          <div className='contactDetails-icon-container'>
            <MapPin size={30} aria-hidden="true" />
          </div>
          
          <div>
            <p className='contactDetails-icon-title'>Address</p>
            <p className='contactDetails-icon-detail'>{STORE_CONTACT.address}</p>
          </div>
        </div>

        <aside className='contactDetails-demo-note' role="note">
          <span className='contactDetails-demo-icon' aria-hidden="true">
            <Sprout size={20} strokeWidth={1.9} />
          </span>
          <div>
            <p className='contactDetails-demo-title'>{STORE_CONTACT.noteTitle}</p>
            <p className='contactDetails-demo-text'>{STORE_CONTACT.note}</p>
          </div>
        </aside>
      </div>

      <div className='contactDetails-form-container'>
        {status && (
          <div
            ref={statusRef}
            tabIndex={-1}
            role={status.type === "error" ? "alert" : "status"}
            className={`contactDetails-status contactDetails-status--${status.type}`}
          >
            {status.type === "success"
              ? <CheckCircle2 size={22} aria-hidden="true" />
              : <AlertCircle size={22} aria-hidden="true" />}
            <div>
              <p className="contactDetails-status-title">
                {status.type === "success" ? "Message sent" : "Message not sent"}
              </p>
              <p>{status.text}</p>
              {status.inInbox && (
                <p>
                  Our reply will also show in your <Link to="/messages" className="contactDetails-status-link">Inbox</Link>.
                </p>
              )}
            </div>
          </div>
        )}

        <form className='contactDetails-form' onSubmit={handleSubmit} noValidate>
          <label htmlFor="contact-name">Name *</label>
          <input type="text" autoComplete="name" maxLength={100}
            className={inputClass("name", "contactDetails-form-input")} {...fieldProps("name")} />
          {fieldError("name")}

          <label htmlFor="contact-email">Email *</label>
          <input type="email" autoComplete="email" maxLength={254}
            className={inputClass("email", "contactDetails-form-input")} {...fieldProps("email")} />
          {fieldError("email")}

          <label htmlFor="contact-phone">Phone <span className="contactDetails-optional">(optional)</span></label>
          <input type="tel" autoComplete="tel" maxLength={30}
            className={inputClass("phone", "contactDetails-form-input")} {...fieldProps("phone")} />
          {fieldError("phone")}

          <label htmlFor="contact-message">Message *</label>
          <textarea maxLength={MESSAGE_MAX}
            className={inputClass("message", "contactDetails-form-textArea")} {...fieldProps("message")} />
          <div className="contactDetails-message-meta">
            {fieldError("message") || <span />}
            <span className="contactDetails-count" aria-hidden="true">
              {form.message.length}/{MESSAGE_MAX.toLocaleString()}
            </span>
          </div>

          {/* Honeypot field */}
          <div className="contactDetails-trap" aria-hidden="true">
            <label htmlFor="contact-website">Website</label>
            <input type="text" id="contact-website" name="website" tabIndex={-1}
              autoComplete="off" value={form.website} onChange={handleChange} />
          </div>

          <button type="submit" className='contactDetails-form-link contactDetails-submit' disabled={sending}>
            {sending ? <span className="es-btn-loading"><Spinner /> Sending…</span> : "Send message"}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ContactDetails;
