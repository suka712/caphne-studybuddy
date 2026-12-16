import assert from "node:assert/strict";
import { test } from "node:test";
import { startTestServer } from "./harness.js";

const { sql, createUser, createUserWithProfile, request } =
  await startTestServer();

const matchesBetween = async (a: number, b: number) => {
  const { rows } = await sql.query(
    `SELECT id FROM matches
     WHERE (user_id = $1 AND matched_user_id = $2)
        OR (user_id = $2 AND matched_user_id = $1)`,
    [a, b],
  );
  return rows.map((r) => r.id as number);
};

const like = (userId: number, targetUserId: number) =>
  request(userId, "POST", "/swipes", { targetUserId, decision: "like" });

test("liking the same person twice keeps one like and one match", async () => {
  const me = await createUserWithProfile();
  const them = await createUserWithProfile();

  const first = await like(me, them);
  const second = await like(me, them);

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(second.body.match.id, first.body.match.id);
  assert.deepEqual(await matchesBetween(me, them), [first.body.match.id]);

  const { rows } = await sql.query(
    "SELECT 1 FROM swipes WHERE user_id = $1 AND target_user_id = $2",
    [me, them],
  );
  assert.equal(rows.length, 1);
});

test("two people liking each other share one match", async () => {
  const a = await createUserWithProfile();
  const b = await createUserWithProfile();
  // Both batches are drawn before either likes, so each still has the other.
  await request(a, "GET", "/swipes");
  await request(b, "GET", "/swipes");

  const fromA = await like(a, b);
  const fromB = await like(b, a);

  assert.equal(fromB.status, 200);
  assert.equal(fromB.body.match.id, fromA.body.match.id);
  assert.equal((await matchesBetween(a, b)).length, 1);
});

test("concurrent likes and Discover chats create one match", async () => {
  const a = await createUserWithProfile();
  const b = await createUserWithProfile();
  await request(a, "GET", "/swipes");
  await request(b, "GET", "/swipes");

  const responses = await Promise.all([
    like(a, b),
    like(b, a),
    like(a, b),
    request(a, "POST", `/matches/${b}`),
    request(b, "POST", `/matches/${a}`),
  ]);

  for (const res of responses) assert.equal(res.status, 200);
  const ids = new Set(responses.map((res) => res.body.match.id));
  assert.equal(ids.size, 1);
  assert.deepEqual(await matchesBetween(a, b), [...ids]);
});

test("starter matches skip people who already matched the new user", async () => {
  await sql.query("DELETE FROM users");
  const existing = await createUserWithProfile();
  const other = await createUserWithProfile();
  const newcomer = await createUser();
  await sql.query(
    "INSERT INTO matches (user_id, matched_user_id) VALUES ($1, $2)",
    [existing, newcomer],
  );

  const created = await request(newcomer, "POST", "/profile", {
    displayName: "Newcomer",
    gender: "other",
    year: "year-1",
    major: "japanese",
    isPublic: false,
    goals: ["study-buddy"],
    vibes: ["Chill"],
    interests: ["Thesis"],
  });

  assert.equal(created.status, 201);
  assert.equal((await matchesBetween(existing, newcomer)).length, 1);
  assert.equal((await matchesBetween(other, newcomer)).length, 1);
});
