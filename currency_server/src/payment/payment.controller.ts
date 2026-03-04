import {
    Controller,
    Post,
    Get,
    Body,
    Query,
    Req,
    UseGuards,
    Headers,
    HttpCode,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { PaymentService } from './payment.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto.js';
import { SessionStatusQueryDto } from './dto/session-status-query.dto.js';
import { VerifySessionDto } from './dto/verify-session.dto.js';

@Controller('payment')
export class PaymentController {
    constructor(private readonly paymentService: PaymentService) { }

    // ──────────────────────────────────────
    // CREATE CHECKOUT SESSION (JWT PROTECTED)
    // ──────────────────────────────────────
    @UseGuards(JwtAuthGuard)
    @Post('create-checkout-session')
    async createCheckoutSession(
        @Req() req: any,
        @Body() dto: CreateCheckoutSessionDto,
    ) {
        return this.paymentService.createCheckoutSession(
            req.user.id,
            dto,
        );
    }

    // ──────────────────────────────────────
    // VERIFY & ACTIVATE SESSION (JWT PROTECTED)
    // Called by frontend after Stripe checkout completes
    // ──────────────────────────────────────
    @UseGuards(JwtAuthGuard)
    @Post('verify-session')
    async verifySession(
        @Req() req: any,
        @Body() dto: VerifySessionDto,
    ) {
        return this.paymentService.verifyAndActivateSession(
            dto.sessionId,
            req.user.id,
        );
    }

    // ──────────────────────────────────────
    // CHECK SESSION STATUS (JWT PROTECTED)
    // Used only for frontend UI display — not activation
    // ──────────────────────────────────────
    @UseGuards(JwtAuthGuard)
    @Get('session-status')
    async getSessionStatus(
        @Req() req: any,
        @Query() query: SessionStatusQueryDto,
    ) {
        return this.paymentService.getSessionStatus(
            query.session_id,
            req.user.id,
        );
    }

    // ──────────────────────────────────────
    // GET ACTIVE SUBSCRIPTION (JWT PROTECTED)
    // ──────────────────────────────────────
    @UseGuards(JwtAuthGuard)
    @Get('subscription')
    async getSubscription(@Req() req: any) {
        return this.paymentService.getSubscription(req.user.id);
    }

    // ──────────────────────────────────────
    // STRIPE WEBHOOK (PUBLIC — NO JWT)
    // ──────────────────────────────────────
    @Post('webhook')
    @HttpCode(200)
    async handleWebhook(
        @Headers('stripe-signature') signature: string,
        @Req() req: RawBodyRequest<Request>,
    ) {
        await this.paymentService.handleWebhook(
            req.rawBody as Buffer,
            signature,
        );

        return { received: true };
    }
}