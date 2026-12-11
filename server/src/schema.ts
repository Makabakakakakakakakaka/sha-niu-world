// Drizzle schema for 傻妞的小世界.
//
// The whole game world lives in one JSON document row (furniture layouts per
// room, companion stats, pet state) plus an append-only event log the UI
// shows as the household diary. Migrations live in drizzle/ and must match
// this file.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const worldState = sqliteTable("world_state", {
  id: integer("id").primaryKey(),
  data: text("data").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const eventLog = sqliteTable("event_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  createdAt: integer("created_at").notNull(),
});
