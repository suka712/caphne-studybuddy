-- Two people could end up with several matches. Merge each set into its oldest
-- match, keeping every message, then let the index prevent new duplicates.
LOCK TABLE "matches", "messages" IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint
UPDATE "messages" SET "match_id" = "pairs"."keep_id"
FROM (
	SELECT "id", MIN("id") OVER (PARTITION BY LEAST("user_id", "matched_user_id"), GREATEST("user_id", "matched_user_id")) AS "keep_id"
	FROM "matches"
) AS "pairs"
WHERE "messages"."match_id" = "pairs"."id" AND "pairs"."id" <> "pairs"."keep_id";--> statement-breakpoint
UPDATE "matches" SET "last_message_at" = "pairs"."last_message_at"
FROM (
	SELECT MIN("id") AS "keep_id", MAX("last_message_at") AS "last_message_at"
	FROM "matches"
	GROUP BY LEAST("user_id", "matched_user_id"), GREATEST("user_id", "matched_user_id")
	HAVING COUNT(*) > 1
) AS "pairs"
WHERE "matches"."id" = "pairs"."keep_id";--> statement-breakpoint
DELETE FROM "matches" USING "matches" AS "older"
WHERE LEAST("matches"."user_id", "matches"."matched_user_id") = LEAST("older"."user_id", "older"."matched_user_id")
	AND GREATEST("matches"."user_id", "matches"."matched_user_id") = GREATEST("older"."user_id", "older"."matched_user_id")
	AND "older"."id" < "matches"."id";--> statement-breakpoint
CREATE UNIQUE INDEX "matches_pair_unique" ON "matches" USING btree (LEAST("user_id", "matched_user_id"),GREATEST("user_id", "matched_user_id"));
