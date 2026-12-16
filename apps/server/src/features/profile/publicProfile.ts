import type { profiles } from "../../db/schema.js";

type Profile = typeof profiles.$inferSelect;

// Whole years between a YYYY-MM-DD birthday and `now`, in UTC.
export const ageOn = (birthday: string | null, now: Date): number | null => {
  if (!birthday) return null;

  const [year, month, day] = birthday.split("-").map(Number);
  const hadBirthdayThisYear =
    now.getUTCMonth() + 1 > month ||
    (now.getUTCMonth() + 1 === month && now.getUTCDate() >= day);
  const age = now.getUTCFullYear() - year - (hadBirthdayThisYear ? 0 : 1);

  return age >= 0 ? age : null;
};

// What other people may see. Fields are listed one by one so that a new
// profiles column stays private until someone adds it here.
export const toPublicProfile = (profile: Profile) => ({
  id: profile.id,
  userId: profile.userId,
  displayName: profile.displayName,
  gender: profile.gender,
  age: ageOn(profile.birthday, new Date()),
  year: profile.year,
  major: profile.major,
  bio: profile.bio,
  photoUrl: profile.photoUrl,
  goals: profile.goals,
  vibes: profile.vibes,
  interests: profile.interests,
});
