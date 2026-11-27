import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import config from "./config/config.js";
import route from "./routes/register.route.js";
import exercise from "./routes/exercise.route.js";
import workout from "./routes/workout.route.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";

const app = express();

const allowedOrigins = config.CLIENT_URL.split(",").map((origin) => origin.trim());

app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);

app.use(express.json());
app.use(morgan("dev"));
app.use(cookieParser());

app.use("/api", route);
app.use("/api/exercises", exercise);
app.use("/api/workouts", workout);
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "RepWise API is healthy",
  });
});

app.use("/api", notFoundHandler);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicPath = path.join(__dirname, "public");
const frontendIndexPath = path.join(publicPath, "index.html");

app.use(express.static(publicPath));

if (fs.existsSync(frontendIndexPath)) {
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(frontendIndexPath);
  });
} else {
  app.get("/", (_req, res) => {
    res.status(200).json({
      message: "RepWise API is running",
    });
  });
}

app.use(errorHandler);

export default app;
