import mongoose from "mongoose";
import workoutModel from "../models/workout.model.js";
import AppError from "../utils/AppError.js";

async function findOwnedWorkout(workoutId, userId, action) {
  if (!mongoose.isValidObjectId(workoutId)) {
    throw new AppError("Invalid workout ID format", 400);
  }

  const foundWorkout = await workoutModel.findById(workoutId);
  if (!foundWorkout) {
    throw new AppError("Workout not found", 404);
  }

  if (foundWorkout.userId.toString() !== userId.toString()) {
    throw new AppError(`You are not authorized to ${action} this workout`, 403);
  }

  return foundWorkout;
}

/**
 * Creates a new workout log belonging to the authenticated user.
 */
export async function createWorkout(req, res) {
  const { name, duration, date, exercises } = req.body;

  const createdWorkout = await workoutModel.create({
    userId: req.user._id,
    name,
    duration,
    date,
    exercises,
  });

  res.status(201).json({
    success: true,
    workout: createdWorkout,
  });
}

/**
 * Fetches all logged workouts for the authenticated user, ordered newest first.
 */
export async function getWorkouts(req, res) {
  const workouts = await workoutModel
    .find({ userId: req.user._id })
    .sort({ date: -1, createdAt: -1 });

  res.status(200).json({
    success: true,
    workouts,
  });
}

/**
 * Fetches a single workout log after verifying ownership.
 */
export async function getWorkoutById(req, res) {
  const foundWorkout = await findOwnedWorkout(req.params.id, req.user._id, "view");

  res.status(200).json({
    success: true,
    workout: foundWorkout,
  });
}

/**
 * Updates an existing workout log owned by the authenticated user.
 */
export async function updateWorkout(req, res) {
  const existingWorkout = await findOwnedWorkout(req.params.id, req.user._id, "update");

  const { name, duration, date, exercises } = req.body;
  existingWorkout.name = name;
  existingWorkout.duration = duration;
  existingWorkout.date = date;
  existingWorkout.exercises = exercises;

  await existingWorkout.save();

  res.status(200).json({
    success: true,
    workout: existingWorkout,
  });
}

/**
 * Deletes an existing workout log owned by the authenticated user.
 */
export async function deleteWorkout(req, res) {
  await findOwnedWorkout(req.params.id, req.user._id, "delete");
  await workoutModel.findByIdAndDelete(req.params.id);

  res.status(200).json({
    success: true,
    message: "Workout deleted successfully",
  });
}

/**
 * Aggregates lifetime workout metrics for the user using MongoDB aggregation.
 */
export async function getWorkoutStats(req, res) {
  const summary = await workoutModel.aggregate([
    { $match: { userId: req.user._id } },
    {
      $project: {
        duration: { $ifNull: ["$duration", 0] },
        exercises: { $ifNull: ["$exercises", []] },
      },
    },
    {
      $addFields: {
        sessionSets: {
          $sum: {
            $map: {
              input: "$exercises",
              as: "ex",
              in: { $size: { $ifNull: ["$$ex.sets", []] } },
            },
          },
        },
        sessionVolume: {
          $sum: {
            $map: {
              input: "$exercises",
              as: "ex",
              in: {
                $sum: {
                  $map: {
                    input: { $ifNull: ["$$ex.sets", []] },
                    as: "s",
                    in: {
                      $multiply: [
                        { $ifNull: ["$$s.weight", 0] },
                        { $ifNull: ["$$s.reps", 0] },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    {
      $group: {
        _id: null,
        totalWorkouts: { $sum: 1 },
        totalDuration: { $sum: "$duration" },
        totalSets: { $sum: "$sessionSets" },
        totalVolume: { $sum: "$sessionVolume" },
      },
    },
  ]);

  const stats = summary[0] || {
    totalWorkouts: 0,
    totalDuration: 0,
    totalSets: 0,
    totalVolume: 0,
  };

  res.status(200).json({
    success: true,
    stats: {
      totalWorkouts: stats.totalWorkouts,
      totalDuration: stats.totalDuration,
      totalSets: stats.totalSets,
      totalVolume: stats.totalVolume,
    },
  });
}
