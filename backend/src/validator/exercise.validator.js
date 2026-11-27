import Joi from "joi";

const exerciseCategories = [
  "chest",
  "shoulder",
  "cardio",
  "back",
  "leg",
  "arms",
  "core",
  "olympics",
  "others",
];

const exerciseSchema = Joi.object({
  name: Joi.string().required().trim().min(2).max(50),
  category: Joi.string()
    .required()
    .valid(...exerciseCategories),
});

export { exerciseSchema, exerciseCategories };
