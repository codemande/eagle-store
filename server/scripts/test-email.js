// Sends one test email through Brevo with the settings in server/.env, and
// prints exactly what Brevo answered. Use it to check the email setup
// without placing an order:
//
//   npm run email:test -- you@example.com
//
// With no address it sends to MAIL_FROM_EMAIL.
import "dotenv/config";
import { describeEmailMode, emailSetupProblem, sendEmail } from "../src/utils/brevo.js";

const to = process.argv[2] || process.env.MAIL_FROM_EMAIL;

console.log(` ${describeEmailMode()}`);
if (emailSetupProblem()) process.exit(1);
if (!to) {
  console.error(" ❌ Give an address: npm run email:test -- you@example.com");
  process.exit(1);
}

const result = await sendEmail({
  to: { email: to },
  subject: "Eagle Store test email",
  html: "<p>Your Brevo setup works. Order confirmation emails will go out from this address.</p>",
  text: "Your Brevo setup works. Order confirmation emails will go out from this address.",
  tags: ["setup-test"],
});

process.exit(result.sent ? 0 : 1);
