import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  check,
} from "drizzle-orm/sqlite-core";

export const tags = sqliteTable(
  "tags",
  {
    id: text("id").primaryKey(),

    name: text("name")
      .notNull(),

    // Optional user-selected color in hex format
    color: text("color"),

    createdAt: integer("created_at", {
      mode: "timestamp",
    })
      .notNull()
      .default(sql`(unixepoch())`),

    updatedAt: integer("updated_at", {
      mode: "timestamp",
    })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    // Tag names must be unique
    uniqueIndex("tags_name_unique").on(table.name),

    // Validate hex color format (#RGB or #RRGGBB)
    check(
      "tags_color_check",
      sql`${table.color} IS NULL OR ${table.color} GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]' OR ${table.color} GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'`,
    ),

    // Prevent empty or whitespace-only names
    check(
      "tags_name_check",
      sql`length(trim(${table.name})) > 0`,
    ),
  ],
);

// Inferred types
export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;
