import mongoose from "mongoose";

const exerciseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: ["chest", "shoulder", "cardio", "back", "leg", "arms", "core", "olympics", "others"],
      default: "others",
    },
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

exerciseSchema.index({ creatorId: 1, category: 1 });

const exerciseModel = mongoose.model("Exercise", exerciseSchema);
export default exerciseModel;
