import assert from "node:assert/strict";
import { after, test } from "node:test";
import { applyMigrations, createTestDatabase } from "./harness.js";

const UNIQUE_MATCH_PAIRS = 16;

const { client: sql, drop } = await createTestDatabase();
after(drop);

test("existing duplicate matches are merged without losing messages", async () => {
  await applyMigrations(sql, 0, UNIQUE_MATCH_PAIRS);
  await sql.query(`
    INSERT INTO users (id, email) VALUES (1, 'a@x'), (2, 'b@x'), (3, 'c@x');
    INSERT INTO matches (id, user_id, matched_user_id, last_message_at) VALUES
      (10, 1, 2, '2026-01-01Z'),
      (11, 2, 1, '2026-03-01Z'),
      (12, 1, 2, NULL),
      (13, 1, 3, NULL);
    INSERT INTO messages (id, match_id, sender_id, content) VALUES
      (1, 10, 1, 'first'), (2, 11, 2, 'second'), (3, 12, 1, 'third'), (4, 13, 3, 'other chat');
  `);

  await applyMigrations(sql, UNIQUE_MATCH_PAIRS, UNIQUE_MATCH_PAIRS + 1);

  const matches = await sql.query(
    "SELECT id, last_message_at FROM matches ORDER BY id",
  );
  assert.deepEqual(matches.rows, [
    { id: 10, last_message_at: new Date("2026-03-01Z") },
    { id: 13, last_message_at: null },
  ]);

  const messages = await sql.query(
    "SELECT id, match_id FROM messages ORDER BY id",
  );
  assert.deepEqual(
    messages.rows.map((m) => [m.id, m.match_id]),
    [[1, 10], [2, 10], [3, 10], [4, 13]],
  );

  await assert.rejects(
    sql.query("INSERT INTO matches (user_id, matched_user_id) VALUES (3, 1)"),
    { code: "23505" },
  );
});
