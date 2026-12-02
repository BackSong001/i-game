import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Game } from "../game/state";

export const rooms = sqliteTable("rooms", {
  code: text("code").primaryKey(),
  revision: integer("revision").notNull(),
  game: text("game", { mode: "json" }).$type<Game>().notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (table) => [index("rooms_expiry").on(table.expiresAt)]);
