/**
 * Validates request payloads against a Joi schema and forwards normalized data.
 */
const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errorDetail = error.details.map((detail) => detail.message);
      return res.status(400).json({
        success: false,
        message: "Invalid inputs",
        error: errorDetail,
      });
    }

    req.body = value;
    return next();
  };
};

export default validate;
