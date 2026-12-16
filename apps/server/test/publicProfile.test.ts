import assert from "node:assert/strict";
import { test } from "node:test";
import { startTestServer } from "./harness.js";

const { createUserWithProfile, request } = await startTestServer();
const { ageOn } = await import("../src/features/profile/publicProfile.js");

const today = new Date();
const year = today.getUTCFullYear() - 20;
// 1 January has always passed (or is today), so this person is exactly 20.
const birthday = `${year}-01-01`;

const PUBLIC_FIELDS = [
  "age",
  "bio",
  "displayName",
  "gender",
  "goals",
  "id",
  "interests",
  "major",
  "photoUrl",
  "userId",
  "vibes",
  "year",
];

for (const path of ["/discover", "/swipes"]) {
  test(`GET ${path} returns an age, never a birthday`, async () => {
    const me = await createUserWithProfile({ birthday: "1999-12-31" });
    const them = await createUserWithProfile({ birthday });

    const res = await request(me, "GET", path);

    assert.equal(res.status, 200);
    const profile = res.body.profiles.find(
      (p: { userId: number }) => p.userId === them,
    );
    assert.equal(profile.age, 20);
    assert.deepEqual(Object.keys(profile).sort(), PUBLIC_FIELDS);
    assert.ok(!res.text.includes(birthday));
    assert.ok(!res.text.includes("birthday"));
  });
}

test("other responses about other people carry no birthday", async () => {
  const me = await createUserWithProfile();
  const them = await createUserWithProfile({ birthday });

  const match = await request(me, "POST", `/matches/${them}`);
  const list = await request(me, "GET", "/matches");

  assert.equal(list.body.matches.length, 1);
  for (const res of [match, list]) assert.ok(!res.text.includes("birthday"));
});

test("you still get your own full birthday", async () => {
  const me = await createUserWithProfile({ birthday });
  const res = await request(me, "GET", "/profile");
  assert.equal(res.body.birthday, birthday);
});

test("Discover paging still works", async () => {
  const me = await createUserWithProfile();
  for (let i = 0; i < 12; i++) await createUserWithProfile();

  const first = await request(me, "GET", "/discover");
  assert.equal(first.body.profiles.length, 10);

  const { updatedAt, id } = first.body.nextCursor;
  const second = await request(
    me,
    "GET",
    `/discover?updatedAt=${encodeURIComponent(updatedAt)}&id=${id}`,
  );
  assert.ok(second.body.profiles.length > 0);

  const ids = [...first.body.profiles, ...second.body.profiles].map(
    (p: { id: number }) => p.id,
  );
  assert.equal(new Set(ids).size, ids.length);
});

test("age changes on the birthday itself", () => {
  assert.equal(ageOn("2005-06-15", new Date("2026-06-14T12:00Z")), 20);
  assert.equal(ageOn("2005-06-15", new Date("2026-06-15T12:00Z")), 21);
  assert.equal(ageOn("2004-02-29", new Date("2026-02-28T12:00Z")), 21);
  assert.equal(ageOn("2004-02-29", new Date("2026-03-01T12:00Z")), 22);
});

test("age is unknown without a usable birthday", () => {
  const now = new Date("2026-06-15T12:00Z");
  assert.equal(ageOn(null, now), null);
  assert.equal(ageOn("2030-01-01", now), null);
});
