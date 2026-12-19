import { HealthService } from './health.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

describe('HealthService', () => {
  it('returns ok when database and redis are up', async () => {
    const prisma = { ping: jest.fn().mockResolvedValue({ status: 'up', latencyMs: 2 }) } as unknown as PrismaService;
    const redis = { ping: jest.fn().mockResolvedValue({ status: 'up', latencyMs: 1 }) } as unknown as RedisService;

    const service = new HealthService(prisma, redis);
    const report = await service.getHealth();

    expect(report.status).toBe('ok');
    expect(report.service).toBe('aevora-api');
    expect(report.dependencies.database.status).toBe('up');
    expect(report.dependencies.redis.status).toBe('up');
  });

  it('returns degraded when database is down or unconfigured', async () => {
    const prisma = { ping: jest.fn().mockResolvedValue({ status: 'down', latencyMs: 10 }) } as unknown as PrismaService;
    const redis = { ping: jest.fn().mockResolvedValue({ status: 'up', latencyMs: 1 }) } as unknown as RedisService;

    const service = new HealthService(prisma, redis);
    const report = await service.getHealth();

    expect(report.status).toBe('degraded');
    expect(report.dependencies.database.status).toBe('down');
  });
});
