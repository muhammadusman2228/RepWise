import nodemailer from "nodemailer";
import config from "./config.js";

const RENDER_BLOCKED_PORTS = new Set([25, 465, 587]);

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

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendViaResend({ to, subject, html }) {
  const fromEmail =
    config.EMAIL_FROM && config.EMAIL_FROM.includes("@") && !config.EMAIL_FROM.endsWith("@gmail.com")
      ? config.EMAIL_FROM
      : "onboarding@resend.dev";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `${config.EMAIL_FROM_NAME} <${fromEmail}>`,
      to: [to],
      subject,
      html,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Resend API failed (${response.status}): ${errorText}`);
  }
}

async function sendViaBrevo({ to, subject, html }) {
  const senderEmail =
    config.EMAIL_FROM && config.EMAIL_FROM.includes("@") ? config.EMAIL_FROM : "noreply@repwise.app";

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": config.BREVO_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: config.EMAIL_FROM_NAME,
        email: senderEmail,
      },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Brevo API failed (${response.status}): ${errorText}`);
  }
}

async function sendWithHttpsFallback(payload, smtpError) {
  if (config.BREVO_API_KEY) {
    return sendViaBrevo(payload);
  }
  if (config.RESEND_API_KEY) {
    return sendViaResend(payload);
  }
  throw smtpError;
}

/**
 * Dispatches transactional email via Nodemailer SMTP with seamless HTTPS fallback on failures or Render blocked ports.
 */
async function sendEmail({ to, subject, html, text }) {
  if (config.EMAIL_PROVIDER === "resend" && config.RESEND_API_KEY) {
    return sendViaResend({ to, subject, html });
  }

  if (config.EMAIL_PROVIDER === "brevo" && config.BREVO_API_KEY) {
    return sendViaBrevo({ to, subject, html });
  }

  const smtpBlockedOnRender =
    config.IS_RENDER &&
    config.EMAIL_PROVIDER === "auto" &&
    RENDER_BLOCKED_PORTS.has(config.EMAIL_PORT) &&
    Boolean(config.BREVO_API_KEY || config.RESEND_API_KEY);

  if (smtpBlockedOnRender) {
    return sendWithHttpsFallback({ to, subject, html }, new Error("SMTP blocked on Render"));
  }

  if (config.EMAIL_USER && config.EMAIL_PASS) {
    try {
      await transporter.sendMail({
        from: `"${config.EMAIL_FROM_NAME}" <${config.EMAIL_FROM || config.EMAIL_USER}>`,
        to,
        subject,
        text,
        html,
      });
      return;
    } catch (smtpError) {
      console.error("Nodemailer SMTP delivery failed:", smtpError.message);
      return sendWithHttpsFallback({ to, subject, html }, smtpError);
    }
  }

  if (config.BREVO_API_KEY) {
    return sendViaBrevo({ to, subject, html });
  }

  if (config.RESEND_API_KEY) {
    return sendViaResend({ to, subject, html });
  }

  throw new Error("No SMTP credentials or email API key configured");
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

export { sendVerificationOtpEmail, sendPasswordResetOtpEmail };
