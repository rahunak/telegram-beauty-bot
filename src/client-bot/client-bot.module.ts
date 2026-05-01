import { Module } from '@nestjs/common';
import { ClientBotUpdate } from './client-bot.update';
import { ClientBotService } from './client-bot.service';
import { AdminBotService } from '../admin-bot/admin-bot.service';

@Module({
  providers: [ClientBotUpdate, ClientBotService, AdminBotService],
  exports: [ClientBotService],
})
export class ClientBotModule {}
