import { Module } from '@nestjs/common';
import { AdminBotUpdate } from './admin-bot.update';
import { AdminBotService } from './admin-bot.service';
import { ClientBotService } from '../client-bot/client-bot.service';

@Module({
  providers: [AdminBotUpdate, AdminBotService, ClientBotService],
  exports: [AdminBotService],
})
export class AdminBotModule {}
