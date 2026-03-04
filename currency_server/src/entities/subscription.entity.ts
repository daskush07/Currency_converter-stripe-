// subscription.entity.ts
// Maps to the "subscriptions" table in PostgreSQL
// Stores subscription details along with Stripe payment info

import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { User } from './user.entity.js';

@Entity('subscriptions')
export class Subscription {
    @PrimaryGeneratedColumn()
    id: number;

    // Foreign key → users.id  (indexed for fast lookups)
    @Index()
    @Column({ name: 'user_id' })
    userId: number;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: User;

    // Plan type — restricted to known values
    @Column({ type: 'enum', enum: ['monthly', 'yearly'], default: 'monthly' })
    plan: 'monthly' | 'yearly';

    // Amount paid in smallest currency unit (e.g. 199 = $1.99) — for audit trail
    @Column({ type: 'integer', default: 0 })
    amount: number;

    // When the subscription started
    @Column({ name: 'started_at', type: 'timestamp', default: () => 'NOW()' })
    startedAt: Date;

    // When it expires
    @Column({ name: 'expires_at', type: 'timestamp' })
    expiresAt: Date;

    // ──── Stripe Payment Tracking ────
    @Column({ name: 'stripe_session_id', nullable: true })
    stripeSessionId: string;

    @Column({ name: 'stripe_payment_id', nullable: true, unique: true })
    stripePaymentId: string;

    // Check if subscription is currently active based on expiry date
    get isActive(): boolean {
        return this.expiresAt ? this.expiresAt > new Date() : false;
    }
}
