// backend/src/utils/mailer.js
let ResendClass = null;

function getResendClient() {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is not configured.");
  }
  if (!ResendClass) {
    try {
      ResendClass = require("resend").Resend;
    } catch {
      throw new Error("Package 'resend' is not installed. Run `npm install` in backend/.");
    }
  }
  return new ResendClass(process.env.RESEND_API_KEY);
}

async function sendMail({ to, subject, html }) {
  const resend = getResendClient();
  const realFrom = process.env.MAIL_FROM || "onboarding@resend.dev";
  const targetEmail = process.env.MAIL_USER || to;

  return resend.emails.send({
    from: realFrom,
    to: targetEmail,
    subject: `[For: ${to}] ${subject}`,
    html,
  });
}

module.exports = { sendMail };
