import mongoose, { type Mongoose } from "mongoose";
import { getServerEnv } from "@/lib/env";

interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

declare global {
  var __mpgMongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__mpgMongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.__mpgMongooseCache = cached;

/**
 * Returns a single cached Mongoose connection reused across Next.js hot reloads
 * and serverless invocations. Reads MONGODB_URI lazily via lib/env.
 */
export async function connectToDatabase(uriOverride?: string): Promise<Mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  const uri = uriOverride ?? getServerEnv().MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not configured. Set it in .env.local or pass a URI explicitly.",
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5_000,
      })
      .catch((error: unknown) => {
        cached.promise = null;
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

/**
 * Closes the shared Mongoose connection and clears the cache.
 * Intended for standalone CLI scripts (seed, create-admin) and tests.
 */
export async function disconnectFromDatabase(): Promise<void> {
  if (cached.conn || mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  cached.conn = null;
  cached.promise = null;
}
