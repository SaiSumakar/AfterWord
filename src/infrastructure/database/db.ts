
import * as SQLite from "expo-sqlite";
import { drizzle, type ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";

import migrations from "./migrations/migrations";

// Database configuration
const DATABASE_NAME = "afterword.db";

// Database instance type
export type Database = ExpoSQLiteDatabase & { $client: SQLite.SQLiteDatabase };

// Singleton database instance
let db: Database | null = null;

// Prevent multiple simultaneous initializations
let initializationPromise: Promise<Database> | null = null;

/**
 * Initialize and return the application database.
 *
 * - Opens the SQLite database
 * - Configures SQLite PRAGMAs
 * - Initializes Drizzle ORM
 * - Applies pending migrations
 */
export async function initializeDatabase(): Promise<Database> {
  if (db) {
    return db;
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    const sqlite = await SQLite.openDatabaseAsync(DATABASE_NAME);

    // SQLite configuration
    await sqlite.execAsync(`
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;
    `);

    // Initialize Drizzle without relational schema configuration
    const database = drizzle(sqlite);

    // Apply pending migrations
    await migrate(database, migrations);

    db = database;

    return database;
  })();

  try {
    return await initializationPromise;
  } catch (error) {
    initializationPromise = null;
    throw error;
  }
}

/**
 * Get the initialized database instance.
 *
 * Throws an error if the database hasn't been initialized.
 */
export function getDatabase(): Database {
  if (!db) {
    throw new Error(
      "Database not initialized. Call initializeDatabase() first."
    );
  }

  return db;
}
