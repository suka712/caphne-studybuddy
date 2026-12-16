import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { db } from "../../db/db.js";
import { profiles } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import type { User } from "../../db/schema.js";
import { validateBody } from "../../middleware/validateBody.js";
import type { Static } from "typebox";
import { generateMatch } from "../matches/matches.services.js";
import { matchConfig } from "../../config/matchConfig.js";
import {
  createProfileSchema,
  profileMessages,
  rejectFutureBirthday,
  updateProfileSchema,
} from "./profile.validation.js";

export const profileRouter = Router();

profileRouter.get("/", requireAuth, async (req, res) => {
  const authUser = req.user as User;

  let profile;
  try {
    [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, authUser.id))
      .limit(1);
  } catch (e) {
    console.error(`Error getting profile for user ID ${authUser.id}:`, e);
    return res.status(500).json({ message: "Something went wrong" });
  }

  console.log(`User with ID ${authUser.id} fetched profile`);
  return res.json(profile || null);
});

// Drizzle wraps the Postgres error, so the code can sit on the cause.
const isUniqueViolation = (e: any) =>
  e?.code === "23505" || e?.cause?.code === "23505";

profileRouter.post(
  "/",
  requireAuth,
  validateBody(createProfileSchema, profileMessages),
  rejectFutureBirthday,
  async (req, res) => {
    const authUser = req.user as User;
    const {
      displayName,
      gender,
      birthday,
      year,
      major,
      bio,
      photoUrl,
      isPublic,
      goals,
      vibes,
      interests,
    } = req.body as Static<typeof createProfileSchema>;

    let created;
    try {
      [created] = await db
        .insert(profiles)
        .values({
          userId: authUser.id,
          displayName,
          gender,
          birthday,
          year,
          major,
          bio,
          photoUrl,
          isPublic,
          goals,
          vibes,
          interests,
        })
        .returning();
    } catch (e) {
      if (isUniqueViolation(e)) {
        console.error(
          `Duplicate Error creating profile for user ID ${authUser.id}:`,
          e,
        );
        return res.status(409).json({ message: "You already have a profile" });
      }
      console.error(`Error creating profile for user ID ${authUser.id}:`, e);
      return res.status(500).json({ message: "Something went wrong" });
    }

    console.log(`User with ID ${authUser.id} added profile`);

    // Three initial matches. The profile is already saved, so a failure here
    // must not be reported as a failed signup.
    try {
      for (let i = 0; i < matchConfig.initialMatch; i++) {
        await generateMatch(authUser.id);
      }
    } catch (e) {
      console.error(`Error creating matches for user ID ${authUser.id}:`, e);
    }

    return res.status(201).json(created);
  },
);

profileRouter.put(
  "/",
  requireAuth,
  validateBody(updateProfileSchema, profileMessages),
  rejectFutureBirthday,
  async (req, res) => {
    const authUser = req.user as User;
    const updates = req.body;

    let updated;
    try {
      updated = await db
        .update(profiles)
        .set(updates)
        .where(eq(profiles.userId, authUser.id))
        .returning();

      if (!updated.length) {
        return res.status(404).json({ message: "Profile not found" });
      }
    } catch (e) {
      console.error(`Error updating profile for user ID ${authUser.id}:`, e);
      return res.status(500).json({ message: "Something went wrong" });
    }

    console.log(`User with ID ${authUser.id} updated profile`);
    return res.json(updated[0]);
  },
);
