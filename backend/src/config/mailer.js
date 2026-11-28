import nodemailer from "nodemailer";
import config from "./config.js";

const transporter = nodemailer.createTransport({
  host: config.EMAIL_HOST,
  port: config.EMAIL_PORT,
  secure: config.EMAIL_SECURE,
  auth: {
    user: config.EMAIL_USER,
    pass: config.EMAIL_PASS,
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
});

function createMailError(message, mailCode) {
  const err = new Error(message);
  err.mailCode = mailCode;
  return err;
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendViaGmailWebhook({ to, subject, html, text }) {
  if (!config.GMAIL_WEBHOOK_URL) {
    throw createMailError("GMAIL_WEBHOOK_URL is not configured", "GMAIL_WEBHOOK_MISSING");
  }

  const response = await fetch(config.GMAIL_WEBHOOK_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      token: config.GMAIL_WEBHOOK_SECRET,
      to,
      subject,
      text,
      html,
      senderName: config.EMAIL_FROM_NAME,
    }),
  });

  const rawBody = await response.text();
  if (!response.ok) {
    throw createMailError(
      `Gmail webhook failed (${response.status}): ${rawBody.slice(0, 200)}`,
      `GMAIL_WEBHOOK_HTTP_${response.status}`,
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw createMailError(
      "Gmail webhook returned HTML instead of JSON. Ensure deployment access is set to Anyone.",
      "GMAIL_WEBHOOK_NOT_PUBLIC",
    );
  }

  if (parsed.status !== "success") {
    throw createMailError(
      `Gmail webhook error: ${parsed.message || "Unknown failure"}`,
      "GMAIL_WEBHOOK_REJECTED",
    );
  }
}

async function sendViaNodemailer({ to, subject, html, text }) {
  if (!config.EMAIL_USER || !config.EMAIL_PASS) {
    throw createMailError("EMAIL_USER and EMAIL_PASS must be set for Nodemailer", "SMTP_CREDS_MISSING");
  }

  try {
    await transporter.sendMail({
      from: `"${config.EMAIL_FROM_NAME}" <${config.EMAIL_FROM || config.EMAIL_USER}>`,
      to,
      subject,
      text,
      html,
    });
  } catch (smtpErr) {
    let mailCode = "SMTP_DELIVERY_FAILED";
    if (smtpErr.code === "EAUTH") {
      mailCode = "SMTP_AUTH_FAILED";
    } else if (["ETIMEDOUT", "ENETUNREACH", "ECONNREFUSED", "ESOCKET"].includes(smtpErr.code)) {
      mailCode = "SMTP_NETWORK_BLOCKED";
    }
    throw createMailError(smtpErr.message, mailCode);
  }
}

/**
 * Logs non-secret email transport configuration flags at server startup.
 */
function getMailerStartupSummary() {
  return `provider=${config.EMAIL_PROVIDER}, isRender=${config.IS_RENDER}, gmailWebhookSet=${Boolean(config.GMAIL_WEBHOOK_URL)}, gmailSecretSet=${Boolean(config.GMAIL_WEBHOOK_SECRET)}, smtpUserSet=${Boolean(config.EMAIL_USER)}, smtpPassSet=${Boolean(config.EMAIL_PASS)}, emailFromSet=${Boolean(config.EMAIL_FROM)}`;
}

/**
 * Sends transactional OTP emails using Nodemailer locally and the HTTPS Gmail webhook on Render.
 */
async function sendEmail({ to, subject, html, text }) {
  if (config.EMAIL_PROVIDER === "gmail_webhook") {
    return sendViaGmailWebhook({ to, subject, html, text });
  }

  if (config.EMAIL_PROVIDER === "nodemailer") {
    if (config.IS_RENDER && config.GMAIL_WEBHOOK_URL) {
      return sendViaGmailWebhook({ to, subject, html, text });
    }
    return sendViaNodemailer({ to, subject, html, text });
  }

  if (config.IS_RENDER) {
    return sendViaGmailWebhook({ to, subject, html, text });
  }

  return sendViaNodemailer({ to, subject, html, text });
}

function buildOtpTemplate({ name, headline, intro, otp, expiryMinutes, footerNote }) {
  const safeName = escapeHtml(name || "Athlete");
  const safeOtp = escapeHtml(otp);

  return `
    <div style="margin: 0; padding: 32px 16px; background-color: #f6f8fb; font-family: 'Segoe UI', Arial, sans-serif; color: #14171f;">
      <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border: 1px solid #dfe5ec; border-radius: 12px; padding: 32px;">
        <div style="margin-bottom: 24px; font-size: 16px; font-weight: 700; color: #0f766e;">
          RepWise
        </div>
        <h2 style="margin: 0 0 12px; font-size: 22px; font-weight: 700; color: #14171f;">
          ${escapeHtml(headline)}
        </h2>
        <p style="margin: 0 0 20px; font-size: 15px; line-height: 1.6; color: #445064;">
          Hi ${safeName}, ${escapeHtml(intro)}
        </p>
        <div style="margin: 24px 0; padding: 20px; background-color: #eefaf7; border: 1px solid #bfe7df; border-radius: 10px; text-align: center;">
          <span style="display: inline-block; font-family: 'Courier New', monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0f766e;">
            ${safeOtp}
          </span>
        </div>
        <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #687385;">
          This 6-digit OTP expires in <strong>${expiryMinutes} minutes</strong>. Never share this code with anyone.
        </p>
        <hr style="border: none; border-top: 1px solid #edf1f5; margin: 24px 0;" />
        <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #687385;">
          ${escapeHtml(footerNote)}
        </p>
      </div>
    </div>
  `;
}

/**
 * Sends a 6-digit account verification OTP email to a newly registered user.
 */
async function sendVerificationOtpEmail(userEmail, name, otp) {
  const html = buildOtpTemplate({
    name,
    headline: "Verify your RepWise email",
    intro: "use the one-time verification code below to activate your training account:",
    otp,
    expiryMinutes: config.OTP_EXPIRES_MINUTES,
    footerNote: "If you did not create a RepWise account, you can safely ignore this email.",
  });

  await sendEmail({
    to: userEmail,
    subject: `${otp} is your RepWise verification code`,
    text: `Hi ${name || "Athlete"}, your RepWise verification OTP is ${otp}. It expires in ${config.OTP_EXPIRES_MINUTES} minutes.`,
    html,
  });
}

/**
 * Sends a 6-digit password reset OTP email to an existing user.
 */
async function sendPasswordResetOtpEmail(userEmail, name, otp) {
  const html = buildOtpTemplate({
    name,
    headline: "Reset your RepWise password",
    intro: "we received a request to reset your password. Enter this verification code to set a new password:",
    otp,
    expiryMinutes: config.OTP_EXPIRES_MINUTES,
    footerNote: "If you did not request a password reset, please secure your account or ignore this message.",
  });

  await sendEmail({
    to: userEmail,
    subject: `${otp} is your RepWise password reset code`,
    text: `Hi ${name || "Athlete"}, your RepWise password reset OTP is ${otp}. It expires in ${config.OTP_EXPIRES_MINUTES} minutes.`,
    html,
  });
}

export { sendVerificationOtpEmail, sendPasswordResetOtpEmail, getMailerStartupSummary };
