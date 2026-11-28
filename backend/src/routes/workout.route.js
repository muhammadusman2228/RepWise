import { Router } from "express";
import {
  createWorkout,
  deleteWorkout,
  getWorkoutById,
  getWorkouts,
  getWorkoutStats,
  updateWorkout,
} from "../controller/workout.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import validate from "../middleware/validation.middleware.js";
import { workoutSchema } from "../validator/workout.validator.js";

const route = Router();

route.get("/stats", protect, getWorkoutStats);
route.post("/", protect, validate(workoutSchema), createWorkout);
route.get("/", protect, getWorkouts);
route.get("/:id", protect, getWorkoutById);
route.put("/:id", protect, validate(workoutSchema), updateWorkout);
route.delete("/:id", protect, deleteWorkout);

export default route;
