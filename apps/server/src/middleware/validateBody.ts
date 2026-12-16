import { NextFunction, Request, Response } from "express";
import { TSchema } from "typebox";
import Compile from "typebox/compile";

// `messages` maps a top-level field to what the user should read when it is
// missing or invalid. Failures come back as { message, fieldErrors }.
export function validateBody(
  schema: TSchema,
  messages: Record<string, string> = {},
) {
  const validator = Compile(schema);

  return (req: Request, res: Response, next: NextFunction) => {
    if (validator.Check(req.body)) return next();

    const fieldErrors: Record<string, string> = {};
    for (const error of validator.Errors(req.body)) {
      const fields =
        error.keyword === "required"
          ? error.params.requiredProperties
          : [error.instancePath.split("/")[1]];
      for (const field of fields) {
        if (field) fieldErrors[field] ??= messages[field] ?? error.message;
      }
    }

    return res.status(400).json({
      message: Object.values(fieldErrors)[0] ?? "Invalid request body",
      fieldErrors,
    });
  };
}
