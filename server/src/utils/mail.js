import Mailgen from "mailgen";
import nodemailer from "nodemailer";

const sendEmail = async (options) => {
  // Skip when Mailtrap isn't configured (e.g. in production).
  if (!process.env.MAILTRAP_SMTP_HOST) {
    console.log(` ✉️  Mailtrap is not set up: skipped "${options.subject}".`);
    return;
  }

  const mailGenerator = new Mailgen({
    theme: "default",
    product: {
      name: "Task Manager",
      link: "https://taskmanagelink.com"
    },
  });

  const emailTextual = mailGenerator.generatePlaintext(options.mailgenContent);
  const emailHtml = mailGenerator.generate(options.mailgenContent);

  const transporter = nodemailer.createTransport({
    host: process.env.MAILTRAP_SMTP_HOST,
    port: process.env.MAILTRAP_SMTP_PORT,
    // Fail fast if SMTP is blocked (Render free blocks 25/465/587) so sign-up never hangs.
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user: process.env.MAILTRAP_SMTP_USER,
      pass: process.env.MAILTRAP_SMTP_PASS
    }
  })

  const mail = {
    from: "mail.taskmanager@example.com",
    to: options.email,
    subject: options.subject,
    text: emailTextual,
    html: emailHtml
  }

  try {
    await transporter.sendMail(mail)
  } catch (error) {
    console.error("Email service failed silently");
    console.error("Error: ", error)
  }
}

const emailVerificationMailgenContent = (fullname, verificationUrl) => {
  return {
    body: {
      name: fullname,
      intro: "Welcome to our App! we're excited to have you on board.",
      action: {
        instructions: "To verify your email please click on the following button",
        button: {
          color: "#3d7217fc",
          text: "Verify your Email",
          link: verificationUrl
        }
      },
      outro: 
        "Need help, or have questions? Just reply to this email, we'd love to help.",
    },
  };
};

const forgotPasswordMailgenContent = (fullname, passwordResetUrl) => {
  return {
    body: {
      name: fullname,
      intro: "We got a request to reset the password of your account",
      action: {
        instructions: "To reset your password click on the following button or link",
        button: {
          color: "#3d7217fc",
          text: "Reset Password",
          link: passwordResetUrl
        }
      },
      outro: 
        "Need help, or have questions? Just reply to this email, we'd love to help.",
    },
  };
};

export{
  emailVerificationMailgenContent,
  forgotPasswordMailgenContent, 
  sendEmail,
};