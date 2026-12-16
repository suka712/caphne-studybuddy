import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  boolean,
  date,
  uuid,
  pgEnum,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  googleId: text("google_id").unique(),
  githubId: text("github_id").unique(),
  oauthPhotoUrl: text("oauth_user_photo"),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }),
});

export type User = typeof users.$inferSelect;

export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  gender: text("gender").notNull(), // 'male' | 'female' | 'other'
  birthday: date("birthday"),
  year: text("year").notNull(), // 'year-1' | 'year-2' | ... | 'alumni' | 'other'
  major: text("major").notNull(),
  bio: text("bio").notNull().default(""),
  photoUrl: text("photo_url"),
  isPublic: boolean("is_public").notNull().default(false),
  notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
  goals: text("goals").array().notNull(), // ['study-buddy', 'project-teammate', ...]
  vibes: text("vibes").array().notNull(), // ['introvert', 'night-owl', ...]
  interests: text("interests").array().notNull(), // ['Programming', 'Web Dev', ...]
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const emailCollection = pgTable("email_collection", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  collectedAt: timestamp("collected_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const swipeDecision = pgEnum("swipe_decision", ["like", "pass"]);
export type SwipeDecision = typeof swipeDecision.enumValues[number];

export const swipes = pgTable(
  "swipes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetUserId: integer("target_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    decision: swipeDecision("decision").notNull(),
  },
  (t) => [unique("swipes_unique").on(t.userId, t.targetUserId)],
);

export const dailyBatches = pgTable(
  "daily_batches",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    batchDate: date("batch_date").notNull(),
    candidateUserIds: integer("candidate_user_ids").array().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("daily_batches_user_date_unique").on(t.userId, t.batchDate)],
);

export const matches = pgTable(
  "matches",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    matchedUserId: integer("matched_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  },
  // One match per pair of people, whichever of them started it.
  (t) => [
    uniqueIndex("matches_pair_unique").on(
      sql`LEAST(${t.userId}, ${t.matchedUserId})`,
      sql`GREATEST(${t.userId}, ${t.matchedUserId})`,
    ),
  ],
);

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id")
    .notNull()
    .references(() => matches.id, { onDelete: "cascade" }),
  senderId: integer("sender_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  readAt: timestamp("read_at", { withTimezone: true }),
});
