export interface ValidatedEnv {
  NODE_ENV: 'development' | 'staging' | 'production' | 'test';
  API_PORT: number;
  DATABASE_URL: string;
  REDIS_URL: string;
  CORS_ALLOWED_ORIGINS: string;
  S3_ENDPOINT?: string;
  S3_BUCKET?: string;
  FCM_PROJECT_ID?: string;
}

export function validateEnv(config: Record<string, unknown>): ValidatedEnv {
  const nodeEnv = String(config.NODE_ENV ?? 'development');
  if (!['development', 'staging', 'production', 'test'].includes(nodeEnv)) {
    throw new Error(`Invalid NODE_ENV: ${nodeEnv}`);
  }

  const port = Number(config.API_PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid API_PORT: ${String(config.API_PORT)}`);
  }

  const databaseUrl = String(config.DATABASE_URL ?? '');
  const redisUrl = String(config.REDIS_URL ?? '');

  if (nodeEnv === 'production') {
    if (!databaseUrl.startsWith('postgres://') && !databaseUrl.startsWith('postgresql://')) {
      throw new Error('DATABASE_URL must be configured with a PostgreSQL connection string in production.');
    }
    if (!redisUrl.startsWith('redis://') && !redisUrl.startsWith('rediss://')) {
      throw new Error('REDIS_URL must be configured with a Redis connection string in production.');
    }
  }

  return {
    NODE_ENV: nodeEnv as ValidatedEnv['NODE_ENV'],
    API_PORT: port,
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
    CORS_ALLOWED_ORIGINS: String(config.CORS_ALLOWED_ORIGINS ?? 'http://localhost:3000'),
    S3_ENDPOINT: config.S3_ENDPOINT ? String(config.S3_ENDPOINT) : undefined,
    S3_BUCKET: config.S3_BUCKET ? String(config.S3_BUCKET) : undefined,
    FCM_PROJECT_ID: config.FCM_PROJECT_ID ? String(config.FCM_PROJECT_ID) : undefined,
  };
}
