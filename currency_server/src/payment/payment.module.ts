import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentService } from './payment.service.js';
import { PaymentController } from './payment.controller.js';
import { Subscription } from '../entities/subscription.entity.js';
import { User } from '../entities/user.entity.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Subscription, User]),
    AuthModule, // for JwtAuthGuard
  ],
  controllers: [PaymentController],
  providers: [PaymentService],
  exports: [PaymentService],
})
export class PaymentModule {}