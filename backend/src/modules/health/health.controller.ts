import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthReport, HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Aggregate API and dependency health check' })
  @ApiResponse({ status: 200, description: 'Health report returned.' })
  async getHealth(): Promise<HealthReport> {
    return this.healthService.getHealth();
  }

  @Get('live')
  @ApiOperation({ summary: 'Process liveness probe' })
  getLive(): { status: 'ok'; timestamp: string } {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe requiring PostgreSQL and Redis' })
  async getReady(): Promise<HealthReport> {
    const report = await this.healthService.getHealth();
    if (report.status !== 'ok') {
      throw new ServiceUnavailableException(report);
    }
    return report;
  }
}
