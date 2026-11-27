import exerciseModel from "../models/exercise.model.js";

const DEFAULT_EXERCISES = [
  { name: "Barbell Bench Press", category: "chest" },
  { name: "Incline Dumbbell Press", category: "chest" },
  { name: "Cable Chest Fly", category: "chest" },
  { name: "Push-Up", category: "chest" },
  { name: "Barbell Back Squat", category: "leg" },
  { name: "Romanian Deadlift", category: "leg" },
  { name: "Leg Press", category: "leg" },
  { name: "Walking Lunges", category: "leg" },
  { name: "Standing Calf Raise", category: "leg" },
  { name: "Deadlift", category: "back" },
  { name: "Lat Pulldown", category: "back" },
  { name: "Barbell Bent-Over Row", category: "back" },
  { name: "Seated Cable Row", category: "back" },
  { name: "Pull-Up", category: "back" },
  { name: "Overhead Barbell Press", category: "shoulder" },
  { name: "Dumbbell Lateral Raise", category: "shoulder" },
  { name: "Face Pull", category: "shoulder" },
  { name: "Barbell Bicep Curl", category: "arms" },
  { name: "Hammer Curl", category: "arms" },
  { name: "Triceps Rope Pushdown", category: "arms" },
  { name: "Overhead Dumbbell Extension", category: "arms" },
  { name: "Plank Hold", category: "core" },
  { name: "Hanging Leg Raise", category: "core" },
  { name: "Cable Crunch", category: "core" },
  { name: "Treadmill Run", category: "cardio" },
  { name: "Stationary Cycling", category: "cardio" },
  { name: "Rowing Machine", category: "cardio" },
  { name: "Power Clean", category: "olympics" },
  { name: "Barbell Snatch", category: "olympics" },
];

/**
 * Ensures the global default exercise library (creatorId: null) exists once in MongoDB.
 */
export async function seedDefaultExercises() {
  const existingGlobalCount = await exerciseModel.countDocuments({ creatorId: null });
  if (existingGlobalCount > 0) {
    return;
  }

  await exerciseModel.insertMany(
    DEFAULT_EXERCISES.map((item) => ({ ...item, creatorId: null })),
  );
}
