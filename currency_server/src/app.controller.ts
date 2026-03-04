//app.controller.ts

import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  getStatus() {
    return {
      status: 'ok',
      message: 'Currency Server API is running',
      timestamp: new Date().toISOString(),
    };
  }
}
