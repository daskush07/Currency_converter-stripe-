// create-checkout-session.dto.ts

import { IsEnum } from 'class-validator';

export enum SubscriptionPlan {
  MONTHLY = 'monthly',
  YEARLY = 'yearly',
}

export class CreateCheckoutSessionDto {
  @IsEnum(SubscriptionPlan, {
    message: 'Plan must be either monthly or yearly',
  })
  plan: SubscriptionPlan;
}