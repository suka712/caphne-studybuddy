import assert from "node:assert/strict";
import { test } from "node:test";
import { startTestServer } from "./harness.js";

const { sql, createUser, createUserWithProfile, request } =
  await startTestServer();

const validProfile = {
  displayName: "Linh",
  gender: "female",
  birthday: "2005-06-15",
  year: "year-1",
  major: "japanese",
  bio: "",
  photoUrl: null,
  isPublic: false,
  notificationsEnabled: true,
  goals: ["study-buddy"],
  vibes: ["Chill"],
  interests: ["Thesis"],
};

test("a valid profile is created", async () => {
  const user = await createUser();
  const res = await request(user, "POST", "/profile", validProfile);
  assert.equal(res.status, 201);
  assert.equal(res.body.displayName, "Linh");
});

const tomorrowPlusOne = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);

const badValues: [field: string, value: unknown, message: RegExp][] = [
  ["displayName", "   ", /name/],
  ["displayName", "x".repeat(51), /50 characters/],
  ["gender", "", /gender/],
  ["birthday", tomorrowPlusOne, /future/],
  ["birthday", "2005-02-31", /real date/],
  ["year", "", /year/],
  ["major", undefined, /major/],
  ["bio", "x".repeat(201), /200 characters/],
  ["photoUrl", "javascript:alert(1)", /http/],
  ["goals", [], /at least one goal/],
  ["vibes", [], /at least one vibe/],
  ["interests", [], /at least one interest/],
];

for (const [field, value, message] of badValues) {
  test(`${field} = ${JSON.stringify(value)?.slice(0, 24)} is explained`, async () => {
    const user = await createUser();
    const res = await request(user, "POST", "/profile", {
      ...validProfile,
      [field]: value,
    });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.fieldErrors), [field]);
    assert.match(res.body.fieldErrors[field], message);
    assert.equal(res.body.message, res.body.fieldErrors[field]);
  });
}

test("every missing field is reported at once", async () => {
  const user = await createUser();
  const res = await request(user, "POST", "/profile", {});
  assert.equal(res.status, 400);
  for (const field of ["displayName", "gender", "year", "major", "goals"]) {
    assert.ok(res.body.fieldErrors[field], field);
  }
});

test("creating a second profile says you already have one", async () => {
  const user = await createUserWithProfile();
  const res = await request(user, "POST", "/profile", validProfile);
  assert.equal(res.status, 409);
  assert.match(res.body.message, /already have a profile/);
});

test("edits use the same rules and still accept clearing the photo", async () => {
  const user = await createUserWithProfile();

  const bad = await request(user, "PUT", "/profile", { photoUrl: "nope" });
  assert.equal(bad.status, 400);
  assert.match(bad.body.message, /http/);

  const cleared = await request(user, "PUT", "/profile", { photoUrl: null });
  assert.equal(cleared.status, 200);
});

test("signup succeeds even if starter matches fail", async () => {
  await createUserWithProfile();
  const user = await createUser();
  await sql.query("ALTER TABLE matches RENAME TO matches_hidden");
  try {
    const res = await request(user, "POST", "/profile", validProfile);
    assert.equal(res.status, 201);
  } finally {
    await sql.query("ALTER TABLE matches_hidden RENAME TO matches");
  }
});
