import { Router } from "express";
import {
  forgotPassword,
  login,
  logout,
  me,
  refresh,
  registerUser,
  resendOtp,
  resetPassword,
  verifyOtp,
} from "../controller/auth.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import validate from "../middleware/validation.middleware.js";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from "../validator/auth.validator.js";

const route = Router();

route.post("/register", validate(registerSchema), registerUser);
route.post("/verify-otp", validate(verifyOtpSchema), verifyOtp);
route.post("/resend-otp", validate(resendOtpSchema), resendOtp);
route.post("/forgot-password", validate(forgotPasswordSchema), forgotPassword);
route.post("/reset-password", validate(resetPasswordSchema), resetPassword);
route.post("/login", validate(loginSchema), login);
route.get("/refresh", refresh);
route.post("/logout", logout);
route.get("/me", protect, me);

export default route;
