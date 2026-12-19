import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './modules/health/health.module';

// Milestone 1 modular monolith baseline.
// Additional modules reserved for Milestones 2–6:
// auth, users, profiles, follows, posts, media, feed, comments, likes,
// bookmarks, search, notifications, messaging, privacy, reports, moderation, admin, audit.
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    HealthModule,
  ],
})
export class AppModule {}
