import { MongoClient, type Db } from 'mongodb';

const DEFAULT_DB_NAME = 'paramount_place';

declare global {
  // eslint-disable-next-line no-var
  var __paramountMongoClientPromise: Promise<MongoClient> | undefined;
}

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;

  if (!globalThis.__paramountMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    globalThis.__paramountMongoClientPromise = client.connect().catch((err) => {
      globalThis.__paramountMongoClientPromise = undefined;
      throw err;
    });
  }

  const client = await globalThis.__paramountMongoClientPromise;
  const dbName = process.env.MONGODB_DB?.trim() || DEFAULT_DB_NAME;
  return client.db(dbName);
}
