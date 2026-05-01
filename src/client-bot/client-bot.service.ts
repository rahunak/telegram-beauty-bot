import { Injectable, Logger } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';
import { BotContext } from '../common/interfaces/bot-context.interface';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ClientBotService {
  private readonly logger = new Logger(ClientBotService.name);

  constructor(
    @InjectBot('client')
    private readonly bot: Telegraf<BotContext>,
    private readonly prisma: PrismaService,
  ) {}

  async sendBookingConfirmation(chatId: number, bookingId: string): Promise<void> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: true,
      },
    });

    if (!booking) {
      this.logger.error(`[BOOKING_CONFIRMATION] Booking ${bookingId} not found`);
      return;
    }

    const dateTime = new Date(booking.dateTime);
    const formattedDate = dateTime.toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const formattedTime = dateTime.toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const message = `✅ Ваша запись успешно создана!\n\n` +
      `📋 Услуга: ${booking.service.name}\n` +
      `📅 Дата: ${formattedDate}\n` +
      `🕐 Время: ${formattedTime}\n` +
      `💰 Стоимость: ${booking.service.price} BYN\n` +
      `⏱ Длительность: ${booking.service.duration} мин.\n\n` +
      `Ожидайте подтверждения от мастера.`;

    try {
      await this.bot.telegram.sendMessage(chatId, message);
      this.logger.log(`[BOOKING_CONFIRMATION] Sent confirmation to chat ${chatId} for booking ${bookingId}`);
    } catch (error) {
      this.logger.error(`[BOOKING_CONFIRMATION] Failed to send confirmation to chat ${chatId}:`, error);
    }
  }

  async sendBookingStatusUpdate(
    userId: number,
    bookingId: string,
    status: 'ACCEPTED' | 'CANCELLED' | 'COMPLETED',
  ): Promise<void> {
    const statusMessages = {
      ACCEPTED: '✅ Ваша запись подтверждена мастером!',
      CANCELLED: '❌ Ваша запись отменена мастером.',
      COMPLETED: '🎉 Услуга выполнена! Спасибо за визит!',
    };

    const message = statusMessages[status];

    try {
      await this.bot.telegram.sendMessage(userId, message);
      this.logger.log(`[BOOKING_STATUS] Sent ${status} notification to user ${userId} for booking ${bookingId}`);
    } catch (error) {
      this.logger.error(`[BOOKING_STATUS] Failed to send notification to user ${userId}:`, error);
    }
  }
}
