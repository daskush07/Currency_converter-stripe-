import {
    Injectable,
    BadRequestException,
    UnauthorizedException,
    InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { Subscription } from '../entities/subscription.entity.js';
import { User } from '../entities/user.entity.js';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto.js';

@Injectable()
export class PaymentService {
    private stripe: Stripe;

    constructor(
        @InjectRepository(Subscription)
        private subRepo: Repository<Subscription>,

        @InjectRepository(User)
        private userRepo: Repository<User>,

        private configService: ConfigService,
    ) {
        this.stripe = new Stripe(
            this.configService.get<string>('STRIPE_SECRET_KEY')!,
        );
    }

    // ──────────────────────────────────────
    // PLAN CONFIG
    // ──────────────────────────────────────
    private getPlanAmount(plan: string): number {
        const prices: Record<string, number> = {
            monthly: 219,  // $2.19
            yearly: 2202,  // $22.02
        };
        return prices[plan] ?? 0;
    }

    private calculateExpiry(plan: string): Date {
        const now = new Date();
        const expiresAt = new Date(now);

        if (plan === 'monthly') {
            expiresAt.setMonth(expiresAt.getMonth() + 1);
        } else {
            expiresAt.setFullYear(expiresAt.getFullYear() + 1);
        }

        return expiresAt;
    }

    // ──────────────────────────────────────
    // CREATE CHECKOUT SESSION (EMBEDDED)
    // ──────────────────────────────────────
    async createCheckoutSession(userId: number, dto: CreateCheckoutSessionDto) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user) throw new UnauthorizedException('User not found');

        const existing = await this.getActiveSubscription(userId);
        if (existing) {
            throw new BadRequestException('Active subscription already exists');
        }

        const amount = this.getPlanAmount(dto.plan);
        if (!amount) {
            throw new BadRequestException('Invalid plan');
        }

        try {
            const session = await this.stripe.checkout.sessions.create({
                ui_mode: 'embedded',
                mode: 'payment',
                customer_email: user.email,

                line_items: [
                    {
                        price_data: {
                            currency: 'usd',
                            product_data: {
                                name: `Currency Converter — ${dto.plan}`,
                            },
                            unit_amount: amount,
                        },
                        quantity: 1,
                    },
                ],

                metadata: {
                    userId: String(userId),
                    plan: dto.plan,
                },

                return_url: `${this.configService.get<string>(
                    'FRONTEND_URL',
                )}?session_id={CHECKOUT_SESSION_ID}`,
            });

            return {
                clientSecret: session.client_secret,
                sessionId: session.id,
            };
        } catch (err) {
            console.error('Stripe session creation error:', err);
            throw new InternalServerErrorException('Failed to create session');
        }
    }

    // ──────────────────────────────────────
    // WEBHOOK HANDLER (SOURCE OF TRUTH)
    // ──────────────────────────────────────
    async handleWebhook(rawBody: Buffer, signature: string) {
        const webhookSecret =
            this.configService.get<string>('STRIPE_WEBHOOK_SECRET');

        let event: Stripe.Event;

        try {
            event = this.stripe.webhooks.constructEvent(
                rawBody,
                signature,
                webhookSecret!,
            );
        } catch (err: any) {
            throw new BadRequestException(
                `Webhook signature verification failed: ${err.message}`,
            );
        }

        if (event.type === 'checkout.session.completed') {
            const session = event.data.object as Stripe.Checkout.Session;

            // Ensure payment actually settled
            if (session.payment_status !== 'paid') return;

            const userId = Number(session.metadata?.userId);
            const plan = session.metadata?.plan;

            if (!userId || !plan) return;

            const expectedAmount = this.getPlanAmount(plan);

            if (session.amount_total !== expectedAmount) {
                console.error('Amount mismatch detected');
                return;
            }

            // Idempotency protection
            const existing = await this.subRepo.findOne({
                where: { stripeSessionId: session.id },
            });

            if (existing) return;

            const expiresAt = this.calculateExpiry(plan);

            const subscription = this.subRepo.create({
                userId,
                plan: plan as 'monthly' | 'yearly',
                amount: session.amount_total || 0,
                startedAt: new Date(),
                expiresAt,
                stripeSessionId: session.id,
                stripePaymentId: session.payment_intent as string,
            });

            await this.subRepo.save(subscription);
        }
    }

    // ──────────────────────────────────────
    // VERIFY & ACTIVATE (CALLED BY FRONTEND AFTER CHECKOUT)
    // ──────────────────────────────────────
    async verifyAndActivateSession(sessionId: string, userId: number) {
        // 1. Retrieve session directly from Stripe
        const session =
            await this.stripe.checkout.sessions.retrieve(sessionId);

        // 2. Ensure payment was actually successful
        if (session.status !== 'complete' || session.payment_status !== 'paid') {
            throw new BadRequestException('Payment not completed');
        }

        // 3. Verify userId from metadata matches the logged-in user
        const metaUserId = Number(session.metadata?.userId);
        if (metaUserId !== userId) {
            throw new UnauthorizedException('Session does not belong to you');
        }

        const plan = session.metadata?.plan;
        if (!plan) {
            throw new BadRequestException('Missing plan in session metadata');
        }

        // 4. Amount verification
        const expectedAmount = this.getPlanAmount(plan);
        if (session.amount_total !== expectedAmount) {
            throw new BadRequestException('Amount mismatch');
        }

        // 5. Idempotency — skip if already activated
        const existing = await this.subRepo.findOne({
            where: { stripeSessionId: session.id },
        });

        if (existing) {
            return {
                activated: true,
                alreadyExisted: true,
                subscription: {
                    plan: existing.plan,
                    startedAt: existing.startedAt,
                    expiresAt: existing.expiresAt,
                },
            };
        }

        // 6. Create subscription
        const expiresAt = this.calculateExpiry(plan);

        const subscription = this.subRepo.create({
            userId,
            plan: plan as 'monthly' | 'yearly',
            amount: session.amount_total || 0,
            startedAt: new Date(),
            expiresAt,
            stripeSessionId: session.id,
            stripePaymentId: session.payment_intent as string,
        });

        await this.subRepo.save(subscription);

        return {
            activated: true,
            alreadyExisted: false,
            subscription: {
                plan: subscription.plan,
                startedAt: subscription.startedAt,
                expiresAt: subscription.expiresAt,
            },
        };
    }

    // ──────────────────────────────────────
    // SESSION STATUS (FRONTEND DISPLAY ONLY)
    // ──────────────────────────────────────
    async getSessionStatus(sessionId: string, userId: number) {
        const session = await this.stripe.checkout.sessions.retrieve(sessionId);

        return {
            status: session.status,
            payment_status: session.payment_status,
        };
    }

    // ──────────────────────────────────────
    // GET ACTIVE SUBSCRIPTION
    // ──────────────────────────────────────
    async getSubscription(userId: number) {
        const subscription = await this.getActiveSubscription(userId);

        if (!subscription) {
            return { hasSubscription: false, subscription: null };
        }

        return {
            hasSubscription: true,
            subscription: {
                plan: subscription.plan,
                startedAt: subscription.startedAt,
                expiresAt: subscription.expiresAt,
            },
        };
    }

    private async getActiveSubscription(
        userId: number,
    ): Promise<Subscription | null> {
        const sub = await this.subRepo.findOne({
            where: { userId },
            order: { startedAt: 'DESC' },
        });

        if (!sub) return null;
        if (sub.expiresAt <= new Date()) return null;

        return sub;
    }
}