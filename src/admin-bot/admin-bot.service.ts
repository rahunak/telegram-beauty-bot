import { Injectable, Logger } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf, Markup } from 'telegraf';
import { BotContext } from '../common/interfaces/bot-context.interface';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminBotService {
  private readonly logger = new Logger(AdminBotService.name);

  constructor(
    @InjectBot('admin')
    private readonly bot: Telegraf<BotContext>,
    private readonly prisma: PrismaService,
  ) {}

  async notifyNewBooking(bookingId: string): Promise<void> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        user: true,
        service: true,
      },
    });

    if (!booking) {
      this.logger.error(`[NEW_BOOKING] Booking ${bookingId} not found`);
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

    let message = `🔔 Новая запись!\n\n`;
    message += `👤 Клиент: ${booking.user.username || 'Без имени'}\n`;
    message += `📞 Телефон: ${booking.user.phone || 'Не указан'}\n`;
    message += `📋 Услуга: ${booking.service.name}\n`;
    message += `📅 Дата: ${formattedDate}\n`;
    message += `🕐 Время: ${formattedTime}\n`;
    message += `⏱ Длительность: ${booking.service.duration} мин.\n`;
    message += `💰 Стоимость: ${booking.service.price} BYN\n`;

    if (booking.notes) {
      message += `\n📝 Примечания: ${booking.notes}`;
    }

    const buttons = Markup.inlineKeyboard([
      [
        Markup.button.callback('✅ Принять', `accept_${bookingId}`),
        Markup.button.callback('❌ Отменить', `cancel_${bookingId}`),
      ],
    ]);

    const admins = await this.prisma.user.findMany({
      where: { role: 'ADMIN' },
    });

    for (const admin of admins) {
      try {
        await this.bot.telegram.sendMessage(admin.telegramId, message, buttons);
        this.logger.log(`[NEW_BOOKING] Sent notification to admin ${admin.telegramId} for booking ${bookingId}`);
      } catch (error) {
        this.logger.error(`[NEW_BOOKING] Failed to send notification to admin ${admin.telegramId}:`, error);
      }
    }
  }
}
