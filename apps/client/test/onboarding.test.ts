import assert from "node:assert/strict";
import { test } from "node:test";
import {
  describeSubmitFailure,
  firstStepWithError,
  validateStep,
  type OnboardingAnswers,
} from "../app/utils/onboarding.ts";

const TODAY = "2026-06-15";

const empty: OnboardingAnswers = {
  gender: "",
  birthday: null,
  displayName: "",
  year: "",
  major: "",
  goals: [],
  vibes: [],
  interests: [],
  photoUrl: "",
  bio: "",
};

const complete: OnboardingAnswers = {
  gender: "female",
  birthday: "2005-06-15",
  displayName: "Linh",
  year: "year-1",
  major: "japanese",
  goals: ["study-buddy"],
  vibes: ["Chill"],
  interests: ["Thesis"],
  photoUrl: "https://example.com/me.jpg",
  bio: "Hi",
};

test("each step names exactly what is missing", () => {
  const missing = [1, 2, 3, 4, 5, 6].map((step) =>
    Object.keys(validateStep(step, empty, TODAY)),
  );
  assert.deepEqual(missing, [
    ["gender"],
    ["displayName", "year", "major"],
    ["goals", "vibes"],
    ["interests"],
    [],
    [],
  ]);
});

test("complete answers pass every step", () => {
  for (const step of [1, 2, 3, 4, 5, 6]) {
    assert.deepEqual(validateStep(step, complete, TODAY), {});
  }
});

test("bad values are explained", () => {
  const errorFor = (
    step: number,
    field: keyof OnboardingAnswers,
    value: string,
  ) => validateStep(step, { ...complete, [field]: value }, TODAY)[field] ?? "";

  assert.match(errorFor(1, "birthday", "2026-06-16"), /future/);
  assert.equal(errorFor(1, "birthday", TODAY), "");
  assert.match(errorFor(2, "displayName", "   "), /Enter your name/);
  assert.match(errorFor(2, "displayName", "x".repeat(51)), /50 characters/);
  assert.match(errorFor(5, "photoUrl", "my-photo.jpg"), /http/);
  assert.match(errorFor(5, "bio", "x".repeat(201)), /200 characters/);
});

test("server errors lead back to the earliest step involved", () => {
  assert.equal(firstStepWithError({ photoUrl: "x", major: "y" }), 2);
  assert.equal(firstStepWithError({}), null);
});

test("every submit failure has a clear next step", () => {
  assert.equal(describeSubmitFailure({ statusCode: 409 }).kind, "profile-exists");
  assert.equal(describeSubmitFailure({ statusCode: 401 }).kind, "signed-out");
  assert.deepEqual(
    describeSubmitFailure({
      statusCode: 400,
      data: { fieldErrors: { major: "Select your major" } },
    }),
    { kind: "invalid", errors: { major: "Select your major" } },
  );

  const messageFor = (error: unknown) => {
    const failure = describeSubmitFailure(error);
    assert.equal(failure.kind, "retry");
    return failure.kind === "retry" ? failure.message : "";
  };
  assert.match(messageFor({ statusCode: 429 }), /Wait a minute/);
  assert.match(messageFor(new TypeError("Failed to fetch")), /connection/);
  assert.match(messageFor({ statusCode: 500 }), /try again/);
  // A field onboarding doesn't show must not strand the user on no step.
  assert.match(
    messageFor({ statusCode: 400, data: { fieldErrors: { isPublic: "bad" } } }),
    /try again/,
  );
});
