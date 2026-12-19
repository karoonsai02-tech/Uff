import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

export interface DependencyHealth {
  status: 'up' | 'down' | 'unconfigured';
  latencyMs?: number;
}

export interface HealthReport {
  status: 'ok' | 'degraded';
  service: string;
  milestone: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  dependencies: {
    database: DependencyHealth;
    redis: DependencyHealth;
    objectStorage: DependencyHealth;
    pushNotifications: DependencyHealth;
  };
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getHealth(): Promise<HealthReport> {
    const [database, redis] = await Promise.all([
      this.prisma.ping(),
      this.redis.ping(),
    ]);

    const objectStorage: DependencyHealth =
      process.env.S3_ENDPOINT && process.env.S3_BUCKET
        ? { status: 'unconfigured' } // Direct S3 probe activates in Milestone 3
        : { status: 'unconfigured' };

    const pushNotifications: DependencyHealth = process.env.FCM_PROJECT_ID
      ? { status: 'unconfigured' } // FCM dry-run check activates in Milestone 4
      : { status: 'unconfigured' };

    const ready = database.status === 'up' && redis.status === 'up';

    return {
      status: ready ? 'ok' : 'degraded',
      service: 'aevora-api',
      milestone: 'M1-foundation',
      environment: process.env.NODE_ENV ?? 'development',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      dependencies: {
        database,
        redis,
        objectStorage,
        pushNotifications,
      },
    };
  }
}
