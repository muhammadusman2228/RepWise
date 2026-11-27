import Joi from "joi";

const strongPasswordRule = Joi.string()
  .min(8)
  .max(128)
  .pattern(/[A-Z]/, "uppercase letter")
  .pattern(/[a-z]/, "lowercase letter")
  .pattern(/[0-9]/, "digit")
  .pattern(/[^A-Za-z0-9]/, "special character")
  .required()
  .messages({
    "string.min": "Password must be at least 8 characters long",
    "string.max": "Password must not exceed 128 characters",
    "string.pattern.name": "Password must include at least one {#name}",
    "string.empty": "Password is required",
  });

const otpRule = Joi.string()
  .trim()
  .pattern(/^\d{6}$/)
  .required()
  .messages({
    "string.pattern.base": "OTP must be a 6-digit numeric code",
    "string.empty": "OTP is required",
  });

const registerSchema = Joi.object({
  name: Joi.string().trim().min(3).max(50).required(),
  username: Joi.string().trim().alphanum().min(3).max(30).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: strongPasswordRule,
});

const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required().messages({
    "string.empty": "Password is required",
  }),
});

const verifyOtpSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  otp: otpRule,
});

const resendOtpSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  purpose: Joi.string().valid("email_verification", "password_reset").default("email_verification"),
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
});

const resetPasswordSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  otp: otpRule,
  newPassword: strongPasswordRule,
});

export {
  registerSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};
