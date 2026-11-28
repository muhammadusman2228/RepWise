import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import userModel from "../models/user.model.js";
import config from "../config/config.js";
import { sendPasswordResetOtpEmail, sendVerificationOtpEmail } from "../config/mailer.js";
import { clearOtp, issueOtp, verifyStoredOtp } from "../services/otp.service.js";
import AppError from "../utils/AppError.js";

function issueAuthTokens(userId) {
  const refreshToken = jwt.sign({ id: userId }, config.JWT_SECRETS, {
    expiresIn: "7d",
  });
  const accessToken = jwt.sign({ id: userId }, config.JWT_SECRETS, {
    expiresIn: "15m",
  });

  return { accessToken, refreshToken };
}

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

/**
 * Registers a new user and dispatches a 6-digit verification OTP via Nodemailer.
 */
export async function registerUser(req, res) {
  const { name, username, email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username.trim();

  const existingEmail = await userModel.findOne({ email: normalizedEmail });
  if (existingEmail) {
    if (!existingEmail.isVerified) {
      throw new AppError(
        "This email is already registered but not verified yet. Please verify with your OTP.",
        409,
        { code: "EMAIL_NOT_VERIFIED", email: existingEmail.email },
      );
    }
    throw new AppError("An account with this email already exists", 409);
  }

  const existingUsername = await userModel.findOne({ username: normalizedUsername });
  if (existingUsername) {
    throw new AppError("This username is already taken", 409);
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await userModel.create({
    name: name.trim(),
    username: normalizedUsername,
    email: normalizedEmail,
    password: hashedPassword,
  });

  const otp = await issueOtp({
    userId: user._id,
    email: user.email,
    purpose: "email_verification",
  });

  let emailSent = true;
  let mailCode;
  try {
    await sendVerificationOtpEmail(user.email, user.name, otp);
  } catch (emailErr) {
    emailSent = false;
    mailCode = emailErr.mailCode || "MAIL_DELIVERY_FAILED";
    await clearOtp({ email: user.email, purpose: "email_verification" });
    console.error("Verification OTP email delivery failed:", mailCode, emailErr.message);
  }

  res.status(201).json({
    success: true,
    emailSent,
    ...(mailCode ? { mailCode } : {}),
    message: emailSent
      ? "Account created. Please enter the 6-digit OTP sent to your email."
      : "Account created, but we could not deliver the OTP email right now. Please try Resend OTP.",
    name: user.name,
    email: user.email,
  });
}

/**
 * Verifies a newly registered user's email using the 6-digit OTP and issues auth tokens.
 */
export async function verifyOtp(req, res) {
  const { email, otp } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await userModel.findOne({ email: normalizedEmail });
  if (!user) {
    throw new AppError("No account found for this email", 404);
  }

  if (user.isVerified) {
    throw new AppError("This account is already verified. Please sign in.", 400);
  }

  await verifyStoredOtp({
    email: normalizedEmail,
    otp,
    purpose: "email_verification",
  });

  user.isVerified = true;
  await user.save();

  const { accessToken, refreshToken } = issueAuthTokens(user._id);
  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

  res.status(200).json({
    success: true,
    message: "Email verified successfully. Welcome to RepWise!",
    accessToken,
    user: {
      _id: user._id,
      name: user.name,
      username: user.username,
      email: user.email,
      isVerified: user.isVerified,
    },
  });
}

/**
 * Re-sends a fresh 6-digit OTP for email verification or password reset after cooldown.
 */
export async function resendOtp(req, res) {
  const { email, purpose } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await userModel.findOne({ email: normalizedEmail });

  if (!user) {
    if (purpose === "password_reset") {
      return res.status(200).json({
        success: true,
        message: "If an account exists for that email, a reset OTP has been sent.",
      });
    }
    throw new AppError("No account found for this email", 404);
  }

  if (purpose === "email_verification" && user.isVerified) {
    throw new AppError("This account is already verified. Please sign in.", 400);
  }

  const otp = await issueOtp({
    userId: user._id,
    email: user.email,
    purpose,
    enforceCooldown: true,
  });

  try {
    if (purpose === "password_reset") {
      await sendPasswordResetOtpEmail(user.email, user.name, otp);
    } else {
      await sendVerificationOtpEmail(user.email, user.name, otp);
    }
  } catch (emailErr) {
    await clearOtp({ email: user.email, purpose });
    console.error("Resend OTP email delivery failed:", emailErr.mailCode || "UNKNOWN", emailErr.message);
    throw new AppError(
      "Unable to send the verification email right now. Please try again shortly.",
      503,
      { mailCode: emailErr.mailCode || "MAIL_DELIVERY_FAILED" },
    );
  }

  res.status(200).json({
    success: true,
    message: `A fresh 6-digit OTP has been sent to ${user.email}.`,
  });
}

/**
 * Initiates password recovery by mailing a 6-digit OTP when the account exists.
 */
export async function forgotPassword(req, res) {
  const normalizedEmail = req.body.email.trim().toLowerCase();
  const user = await userModel.findOne({ email: normalizedEmail });

  if (user) {
    const otp = await issueOtp({
      userId: user._id,
      email: user.email,
      purpose: "password_reset",
      enforceCooldown: true,
    });

    try {
      await sendPasswordResetOtpEmail(user.email, user.name, otp);
    } catch (emailErr) {
      await clearOtp({ email: user.email, purpose: "password_reset" });
      console.error("Password reset OTP email delivery failed:", emailErr.mailCode || "UNKNOWN", emailErr.message);
      throw new AppError(
        "Unable to send the reset code right now. Please verify email delivery settings and try again.",
        503,
        { mailCode: emailErr.mailCode || "MAIL_DELIVERY_FAILED" },
      );
    }
  }

  res.status(200).json({
    success: true,
    message: "If an account exists with this email, a 6-digit reset OTP has been sent.",
  });
}

/**
 * Verifies the password reset OTP and updates the user's password securely.
 */
export async function resetPassword(req, res) {
  const { email, otp, newPassword } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await userModel.findOne({ email: normalizedEmail });
  if (!user) {
    throw new AppError("OTP is invalid or has expired", 400);
  }

  await verifyStoredOtp({
    email: normalizedEmail,
    otp,
    purpose: "password_reset",
  });

  user.password = await bcrypt.hash(newPassword, 10);
  if (!user.isVerified) {
    user.isVerified = true;
  }
  await user.save();

  res.status(200).json({
    success: true,
    message: "Your password has been reset successfully. You can now sign in.",
  });
}

/**
 * Authenticates a verified user and sets the HTTP-only refresh cookie plus JWT access token.
 */
export async function login(req, res) {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await userModel.findOne({ email: normalizedEmail });
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new AppError("Invalid email or password", 401);
  }

  if (!user.isVerified) {
    throw new AppError(
      "Your email is not verified yet. Please verify it with your 6-digit OTP.",
      403,
      { code: "EMAIL_NOT_VERIFIED", email: user.email },
    );
  }

  const { accessToken, refreshToken } = issueAuthTokens(user._id);
  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

  res.status(200).json({
    success: true,
    message: `${user.name} signed in successfully`,
    accessToken,
  });
}

/**
 * Rotates a short-lived JWT access token from the HTTP-only refresh token cookie.
 */
export async function refresh(req, res) {
  const token = req.cookies?.refreshToken;
  if (!token) {
    throw new AppError("Refresh token is missing. Please sign in again.", 401);
  }

  const decoded = jwt.verify(token, config.JWT_SECRETS);
  const user = await userModel.findById(decoded.id).select("-password");
  if (!user) {
    throw new AppError("User account no longer exists", 401);
  }

  const accessToken = jwt.sign({ id: user._id }, config.JWT_SECRETS, {
    expiresIn: "15m",
  });

  res.status(200).json({
    success: true,
    message: "Access token refreshed",
    accessToken,
  });
}

/**
 * Clears the HTTP-only refresh token cookie to log the user out cleanly.
 */
export async function logout(_req, res) {
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
  });

  res.status(200).json({
    success: true,
    message: "Signed out successfully",
  });
}

/**
 * Returns the authenticated user's sanitized profile.
 */
export async function me(req, res) {
  res.status(200).json({
    success: true,
    user: req.user,
  });
}
