import type { NextFunction, Request, Response } from "express";
import { Type } from "typebox";

export const createProfileSchema = Type.Object({
  displayName: Type.String({ pattern: "\\S", maxLength: 50 }),
  gender: Type.String({ minLength: 1 }),
  birthday: Type.Optional(
    Type.Union([Type.String({ format: "date" }), Type.Null()]),
  ),
  year: Type.String({ minLength: 1, maxLength: 20 }),
  major: Type.String({ minLength: 1 }),
  bio: Type.Optional(Type.String({ maxLength: 200 })),
  photoUrl: Type.Optional(
    Type.Union([
      Type.String({ pattern: "^https?://", maxLength: 2048 }),
      Type.Null(),
    ]),
  ),
  isPublic: Type.Boolean(),
  notificationsEnabled: Type.Optional(Type.Boolean()),
  goals: Type.Array(Type.String({ minLength: 1 }), { minItems: 1 }),
  vibes: Type.Array(Type.String({ minLength: 1 }), { minItems: 1 }),
  interests: Type.Array(Type.String({ minLength: 1 }), { minItems: 1 }),
});

export const updateProfileSchema = Type.Partial(createProfileSchema);

const BIRTHDAY_MESSAGE = "Enter a real date that isn't in the future";

export const profileMessages: Record<string, string> = {
  displayName: "Enter a name of up to 50 characters",
  gender: "Pick your gender",
  birthday: BIRTHDAY_MESSAGE,
  year: "Select your year",
  major: "Select your major",
  bio: "Keep your bio to 200 characters",
  photoUrl: "Use a photo link that starts with http:// or https://",
  goals: "Pick at least one goal",
  vibes: "Pick at least one vibe",
  interests: "Pick at least one interest",
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Runs after the schema check, so birthday is a valid YYYY-MM-DD or absent.
// The extra day covers users whose local date is ahead of UTC.
export const rejectFutureBirthday = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const latest = new Date(Date.now() + DAY_MS).toISOString().slice(0, 10);
  if (req.body.birthday && req.body.birthday > latest) {
    return res.status(400).json({
      message: BIRTHDAY_MESSAGE,
      fieldErrors: { birthday: BIRTHDAY_MESSAGE },
    });
  }
  next();
};
