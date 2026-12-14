// backend/src/routes/contact.js
const express = require("express");
const router = express.Router();
const { sendMail } = require("../utils/mailer");
const { authLimiter } = require("../middleware/rateLimit");

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

router.post("/", authLimiter, async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim().slice(0, 120) : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().slice(0, 200) : "";
    const message = typeof req.body.message === "string" ? req.body.message.trim().slice(0, 3000) : "";

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message).replace(/\n/g, "<br />");

    await sendMail({
      to: process.env.MAIL_USER,
      subject: `New Contact Message from ${name}`,
      html: `
        <h2>New Contact Message</h2>
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> ${safeEmail}</p>
        <p><strong>Message:</strong> ${safeMessage}</p>
      `,
    });

    await sendMail({
      to: email,
      subject: "We received your message — Student AI Hub",
      html: `
        <h2>Hello ${safeName},</h2>
        <p>Thank you for contacting <b>Student AI Hub</b>. Your message has been received.</p>
        <p>We will get back to you shortly.</p>
        <br />
        <p><strong>Your Message:</strong></p>
        <p>${safeMessage}</p>
        <br />
        <p>Best regards,<br>Student AI Hub Team</p>
      `,
    });

    return res.status(200).json({
      success: true,
      message: "Message sent successfully",
    });
  } catch (error) {
    console.error("Contact mail error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to send message",
    });
  }
});

module.exports = router;
