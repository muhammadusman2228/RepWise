import { Router } from "express";
import {
  createExercise,
  deleteExercise,
  getExercises,
} from "../controller/exercise.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import validate from "../middleware/validation.middleware.js";
import { exerciseSchema } from "../validator/exercise.validator.js";

const route = Router();

route.get("/", protect, getExercises);
route.post("/", protect, validate(exerciseSchema), createExercise);
route.delete("/:id", protect, deleteExercise);

export default route;
