// auth.module.ts
// Authentication module — JWT setup, signup, login, profile

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtStrategy } from './jwt.strategy.js';
import { User } from '../entities/user.entity.js';
import { Subscription } from '../entities/subscription.entity.js';
import { SubscriptionExpiryGuard } from './subscription-expiry.guard.js';

@Module({
    imports: [
        // User + Subscription entities (Subscription needed for SubscriptionExpiryGuard)
        TypeOrmModule.forFeature([User, Subscription]),

        PassportModule.register({ defaultStrategy: 'jwt' }),

        JwtModule.registerAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => {
                return {
                    secret: config.get('JWT_SECRET') || 'fallback_secret',
                    signOptions: {
                        expiresIn: config.get('JWT_EXPIRES_IN') || '7d',
                    },
                } as any;
            },
        }),
    ],
    controllers: [AuthController],
    providers: [AuthService, JwtStrategy, SubscriptionExpiryGuard],
    exports: [JwtStrategy, PassportModule, JwtModule, SubscriptionExpiryGuard],
})
export class AuthModule { }
