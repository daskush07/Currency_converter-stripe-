// app.module.ts
// Root module — wires up database, auth, and payment modules

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { PaymentModule } from './payment/payment.module.js';
import { AppController } from './app.controller.js';
import { User } from './entities/user.entity.js';
import { Subscription } from './entities/subscription.entity.js';

@Module({
  imports: [
    // Load .env
    ConfigModule.forRoot({ isGlobal: true }),

    // PostgreSQL connection
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5432),
        username: config.get<string>('DB_USERNAME', 'postgres'),
        password: config.get<string>('DB_PASSWORD', 'root'),
        database: config.get<string>('DB_NAME', 'currency_app'),
        entities: [User, Subscription],
        synchronize: true,  // Auto-sync new columns (disable in production)
      }),
    }),

    // Feature modules
    AuthModule,
    PaymentModule,
  ],
  controllers: [AppController],
})
export class AppModule { }
