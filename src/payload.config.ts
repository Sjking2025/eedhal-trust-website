import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter, type PostgresAdapterArgs } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { buildConfig } from 'payload';
import sharp from 'sharp';
import { MediaAlbums } from './collections/MediaAlbums';
import { MediaItems } from './collections/MediaItems';
import { TourStops } from './collections/TourStops';
import { Users } from './collections/Users';
import { registerLedgerSchema } from './db/ledgerSchema';
import { assertDatabaseUrlConfigured, validateServerEnv } from './lib/env';
import { migrations } from './migrations';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export function ensurePayloadRuntimeEnv(): void {
  assertDatabaseUrlConfigured();
  validateServerEnv();
}

export const postgresAdapterOptions: PostgresAdapterArgs = {
  push: false,
  migrationDir: path.resolve(dirname, 'migrations'),
  prodMigrations: migrations,
  beforeSchemaInit: [registerLedgerSchema],
  pool: {
    connectionString: process.env.DATABASE_URL || '',
  },
};

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, TourStops, MediaAlbums, MediaItems],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter(postgresAdapterOptions),
  onInit: async () => {
    ensurePayloadRuntimeEnv();
  },
  sharp,
});
