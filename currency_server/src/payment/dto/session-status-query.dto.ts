// session-status-query.dto.ts

import { IsString, IsNotEmpty } from 'class-validator';

export class SessionStatusQueryDto {
  @IsString()
  @IsNotEmpty()
  session_id: string;
}