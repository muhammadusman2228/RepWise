import crypto from "node:crypto";
import config from "../config/config.js";
import verificationModel from "../models/verification.model.js";
import AppError from "../utils/AppError.js";

function generateNumericOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

function hashesMatch(leftHex, rightHex) {
  const leftBuf = Buffer.from(leftHex, "hex");
  const rightBuf = Buffer.from(rightHex, "hex");
  if (leftBuf.length !== rightBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(leftBuf, rightBuf);
}

/**
 * Creates or replaces a hashed 6-digit OTP record with resend cooldown protection.
 */
export async function issueOtp({ userId, email, purpose, enforceCooldown = false }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await verificationModel.findOne({ email: normalizedEmail, purpose });

  if (enforceCooldown && existing?.lastSentAt) {
    const elapsedSeconds = (Date.now() - existing.lastSentAt.getTime()) / 1000;
    const waitSeconds = Math.ceil(config.OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds);
    if (waitSeconds > 0) {
      throw new AppError(
        `Please wait ${waitSeconds} seconds before requesting another OTP`,
        429,
        { retryAfterSeconds: waitSeconds },
      );
    }
  }

  const otp = generateNumericOtp();
  const otpHash = hashOtp(otp);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.OTP_EXPIRES_MINUTES * 60 * 1000);

  await verificationModel.findOneAndUpdate(
    { email: normalizedEmail, purpose },
    {
      userId,
      email: normalizedEmail,
      otpHash,
      purpose,
      attempts: 0,
      lastSentAt: now,
      expiresAt,
    },
    { upsert: true, new: true },
  );

  return otp;
}

/**
 * Verifies a 6-digit OTP against its stored hash, enforcing expiry and brute-force limits.
 */
export async function verifyStoredOtp({ email, otp, purpose }) {
  const normalizedEmail = email.trim().toLowerCase();
  const record = await verificationModel.findOne({ email: normalizedEmail, purpose });

  if (!record) {
    throw new AppError("OTP is invalid or has expired. Please request a new code.", 400);
  }

  if (record.expiresAt.getTime() < Date.now()) {
    await verificationModel.deleteOne({ _id: record._id });
    throw new AppError("OTP has expired. Please request a new code.", 400);
  }

  if (record.attempts >= config.OTP_MAX_ATTEMPTS) {
    await verificationModel.deleteOne({ _id: record._id });
    throw new AppError("Too many failed OTP attempts. Please request a new code.", 429);
  }

  const candidateHash = hashOtp(otp.trim());
  if (!hashesMatch(candidateHash, record.otpHash)) {
    record.attempts += 1;
    await record.save();
    const remaining = Math.max(config.OTP_MAX_ATTEMPTS - record.attempts, 0);
    throw new AppError(
      remaining > 0
        ? `Incorrect OTP code. ${remaining} attempt(s) remaining.`
        : "Too many failed OTP attempts. Please request a new code.",
      400,
    );
  }

  await verificationModel.deleteOne({ _id: record._id });
  return record;
}

/**
 * Removes an active OTP record (e.g., after a failed mail dispatch so cooldown does not lock the user).
 */
export async function clearOtp({ email, purpose }) {
  const normalizedEmail = email.trim().toLowerCase();
  await verificationModel.deleteOne({ email: normalizedEmail, purpose });
}
