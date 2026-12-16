import assert from "node:assert/strict";
import { test } from "node:test";
import { startTestServer } from "./harness.js";

const { createUserWithProfile, request } = await startTestServer();

test("swiping right on today's candidate starts a one-sided match", async () => {
  const me = await createUserWithProfile();
  const them = await createUserWithProfile();

  const batch = await request(me, "GET", "/swipes");
  assert.deepEqual(
    batch.body.profiles.map((p: { userId: number }) => p.userId),
    [them],
  );

  const like = await request(me, "POST", "/swipes", {
    targetUserId: them,
    decision: "like",
  });
  assert.equal(like.status, 200);
  assert.equal(like.body.matched, true);

  for (const user of [me, them]) {
    const { body } = await request(user, "GET", "/matches/count");
    assert.equal(body.matchCount, 1);
  }
});
