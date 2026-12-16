export type OnboardingAnswers = {
  gender: string;
  // YYYY-MM-DD, or null when skipped
  birthday: string | null;
  displayName: string;
  year: string;
  major: string;
  goals: string[];
  vibes: string[];
  interests: string[];
  photoUrl: string;
  bio: string;
};

export type OnboardingField = keyof OnboardingAnswers;
export type OnboardingErrors = Partial<Record<OnboardingField, string>>;

export const NAME_MAX_LENGTH = 50;
export const BIO_MAX_LENGTH = 200;

const stepFields: Record<number, OnboardingField[]> = {
  1: ["gender", "birthday"],
  2: ["displayName", "year", "major"],
  3: ["goals", "vibes"],
  4: ["interests"],
  5: ["photoUrl", "bio"],
};

const checks: Record<
  OnboardingField,
  (answers: OnboardingAnswers, today: string) => string | false
> = {
  gender: (a) => !a.gender && "Pick your gender",
  birthday: (a, today) =>
    !!a.birthday && a.birthday > today && "Your birthday can't be in the future",
  displayName: (a) => {
    const name = a.displayName.trim();
    if (!name) return "Enter your name";
    return (
      name.length > NAME_MAX_LENGTH &&
      `Keep your name to ${NAME_MAX_LENGTH} characters`
    );
  },
  year: (a) => !a.year && "Select your year",
  major: (a) => !a.major && "Select your major",
  goals: (a) => a.goals.length === 0 && "Pick at least one goal",
  vibes: (a) => a.vibes.length === 0 && "Pick at least one vibe",
  interests: (a) =>
    a.interests.length === 0 && "Pick at least one interest, or add your own",
  photoUrl: (a) => {
    const url = a.photoUrl.trim();
    return (
      !!url &&
      !/^https?:\/\//.test(url) &&
      "Use a link that starts with http:// or https://"
    );
  },
  bio: (a) =>
    a.bio.trim().length > BIO_MAX_LENGTH &&
    `Keep your bio to ${BIO_MAX_LENGTH} characters`,
};

export const validateStep = (
  step: number,
  answers: OnboardingAnswers,
  today: string,
): OnboardingErrors => {
  const errors: OnboardingErrors = {};
  for (const field of stepFields[step] ?? []) {
    const message = checks[field](answers, today);
    if (message) errors[field] = message;
  }
  return errors;
};

// The first step holding one of these errors, so we can take the user there.
export const firstStepWithError = (errors: OnboardingErrors): number | null => {
  const step = Object.keys(stepFields)
    .map(Number)
    .find((s) => stepFields[s]!.some((field) => errors[field]));
  return step ?? null;
};

export type SubmitFailure =
  | { kind: "profile-exists" }
  | { kind: "signed-out" }
  | { kind: "invalid"; errors: OnboardingErrors }
  | { kind: "retry"; message: string };

// Turns a failed POST /profile ($fetch error) into what onboarding does next.
export const describeSubmitFailure = (error: unknown): SubmitFailure => {
  const { statusCode, data } = (error ?? {}) as {
    statusCode?: number;
    data?: { message?: string; fieldErrors?: OnboardingErrors };
  };

  if (statusCode === 409) return { kind: "profile-exists" };
  if (statusCode === 401) return { kind: "signed-out" };
  if (
    statusCode === 400 &&
    data?.fieldErrors &&
    firstStepWithError(data.fieldErrors)
  ) {
    return { kind: "invalid", errors: data.fieldErrors };
  }
  if (statusCode === 429) {
    return {
      kind: "retry",
      message: "Too many tries. Wait a minute, then tap Finish again.",
    };
  }
  if (!statusCode) {
    return {
      kind: "retry",
      message: "Couldn't reach Caphne. Check your connection and try again.",
    };
  }
  return {
    kind: "retry",
    message: "We couldn't save your profile. Please try again.",
  };
};
