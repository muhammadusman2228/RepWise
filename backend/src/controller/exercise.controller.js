import mongoose from "mongoose";
import exerciseModel from "../models/exercise.model.js";
import { seedDefaultExercises } from "../utils/exerciseSeed.js";
import AppError from "../utils/AppError.js";

/**
 * Lists global seeded exercises along with exercises created by the authenticated user.
 */
export async function getExercises(req, res) {
  await seedDefaultExercises();

  const exercises = await exerciseModel
    .find({
      $or: [{ creatorId: null }, { creatorId: req.user._id }],
    })
    .sort({ category: 1, name: 1 });

  res.status(200).json({
    success: true,
    exercises,
  });
}

/**
 * Creates a custom exercise scoped to the authenticated user.
 */
export async function createExercise(req, res) {
  const { name, category } = req.body;

  const created = await exerciseModel.create({
    name,
    category,
    creatorId: req.user._id,
  });

  res.status(201).json({
    success: true,
    exercise: created,
    Exercise: created,
  });
}

/**
 * Deletes a user-owned custom exercise while protecting global seeded exercises.
 */
export async function deleteExercise(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid exercise ID format", 400);
  }

  const exercise = await exerciseModel.findById(id);
  if (!exercise) {
    throw new AppError("Exercise not found", 404);
  }

  if (!exercise.creatorId || exercise.creatorId.toString() !== req.user._id.toString()) {
    throw new AppError("You can only delete your own custom exercises", 403);
  }

  await exerciseModel.findByIdAndDelete(id);

  res.status(200).json({
    success: true,
    message: "Custom exercise deleted",
  });
}
