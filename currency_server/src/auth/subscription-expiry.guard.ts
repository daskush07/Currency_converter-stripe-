// subscription-expiry.guard.ts
// Guard that checks if the user's subscription is still active (not expired)
// Use with @UseGuards(SubscriptionExpiryGuard) on routes that need active subscription

import {
    CanActivate,
    ExecutionContext,
    Injectable,
    ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subscription } from '../entities/subscription.entity.js';

@Injectable()
export class SubscriptionExpiryGuard implements CanActivate {
    constructor(
        @InjectRepository(Subscription)
        private subRepo: Repository<Subscription>,
    ) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const userId = request.user?.id;

        if (!userId) {
            throw new ForbiddenException('User not authenticated');
        }

        // Get the most recent subscription
        const subscription = await this.subRepo.findOne({
            where: { userId },
            order: { startedAt: 'DESC' },
        });

        if (!subscription) {
            throw new ForbiddenException('No subscription found — please subscribe first');
        }

        // Dynamic expiry check via the entity getter
        if (!subscription.isActive) {
            throw new ForbiddenException('Your subscription has expired — please renew');
        }

        return true;
    }
}
