import jwt from "jsonwebtoken";
import config from "../config/config.js";
import userModel from "../models/user.model.js";
import AppError from "../utils/AppError.js";

/**
 * Verifies the Bearer JWT access token and attaches the user profile to req.user.
 */
export async function protect(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError("Not authorized, no token provided", 401);
  }

  const token = authHeader.split(" ")[1];
  const decoded = jwt.verify(token, config.JWT_SECRETS);

  const user = await userModel.findById(decoded.id).select("-password");
  if (!user) {
    throw new AppError("Account no longer exists", 401);
  }

  req.user = user;
  next();
}
