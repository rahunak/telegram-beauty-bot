import { Update, Start, On, InjectBot, Action } from 'nestjs-telegraf';
import { Telegraf, Markup } from 'telegraf';
import { PrismaService } from '../prisma/prisma.service';
import type { BotContext } from '../common/interfaces/bot-context.interface';
import { ClientBotService } from './client-bot.service';
import { AdminBotService } from '../admin-bot/admin-bot.service';
import { Logger } from '@nestjs/common';

@Update()
export class ClientBotUpdate {
  private readonly logger = new Logger(ClientBotUpdate.name);

  constructor(
    @InjectBot('client')
    private readonly bot: Telegraf<BotContext>,
    private readonly prisma: PrismaService,
    private readonly clientBotService: ClientBotService,
    private readonly adminBotService: AdminBotService,
  ) {}

  @Start()
  async onStart(ctx: BotContext): Promise<void> {
    const telegramId = ctx.from?.id.toString();
    this.logger.log(`[START] User ${telegramId} (${ctx.from?.username}) started the bot`);

    if (!telegramId) return;

    let user = await this.prisma.user.findUnique({
      where: { telegramId },
    });

    if (!user) {
      this.logger.log(`[REGISTER] Creating new user: ${telegramId} (${ctx.from?.username})`);
      user = await this.prisma.user.create({
        data: {
          telegramId,
          username: ctx.from?.username,
          role: 'CLIENT',
        },
      });
      this.logger.log(`[REGISTER] User created successfully: ${user.id}`);
    } else {
      this.logger.log(`[START] Existing user: ${user.id} (${user.username})`);
    }

    await ctx.reply(
      '💅 Добро пожаловать в салон красоты!\n\nВыберите действие:',
      Markup.keyboard([
        ['📋 Услуги'],
        ['📅 Записаться', '📝 Мои записи'],
      ]).resize(),
    );
  }

  @On('text')
  async onText(ctx: BotContext): Promise<void> {
    const text = (ctx.message as { text: string }).text;
    const telegramId = ctx.from?.id.toString();
    this.logger.log(`[TEXT] User ${telegramId} sent: "${text}"`);

    if (text === '📋 Услуги') {
      this.logger.log(`[SERVICES] User ${telegramId} opened services list`);
      await this.showServices(ctx);
    } else if (text === '📅 Записаться') {
      this.logger.log(`[BOOKING] User ${telegramId} started booking process`);
      await this.startBooking(ctx);
    } else if (text === '📝 Мои записи') {
      this.logger.log(`[MY_BOOKINGS] User ${telegramId} opened bookings list`);
      await this.showMyBookings(ctx);
    } else if (ctx.session.bookingStep === 'adding_notes') {
      await this.handleBookingNotes(ctx, text);
    }
  }

  @On('contact')
  async onContact(ctx: BotContext): Promise<void> {
    const contact = (ctx.message as { contact: { phone_number: string } }).contact;
    const telegramId = ctx.from?.id.toString();
    this.logger.log(`[CONTACT] User ${telegramId} shared phone: ${contact.phone_number}`);

    if (telegramId) {
      await this.prisma.user.update({
        where: { telegramId },
        data: { phone: contact.phone_number },
      });
      this.logger.log(`[CONTACT] Phone saved for user ${telegramId}`);
    }

    await ctx.reply('✅ Телефон сохранен!', Markup.removeKeyboard());
    await this.continueBooking(ctx);
  }

  private async showServices(ctx: BotContext): Promise<void> {
    const services = await this.prisma.service.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });

    this.logger.log(`[SERVICES] Found ${services.length} active services`);

    if (services.length === 0) {
      await ctx.reply('К сожалению, услуги временно недоступны.');
      return;
    }

    let servicesText = '📋 Наши услуги:\n\n';

    for (const service of services) {
      servicesText += `💅 ${service.name}\n`;
      if (service.description) {
        servicesText += `   ${service.description}\n`;
      }
      servicesText += `   💰 ${service.price} BYN\n`;
      servicesText += `   ⏱ ${service.duration} мин.\n\n`;
    }

    await ctx.reply(servicesText);
  }

  private async startBooking(ctx: BotContext): Promise<void> {
    const telegramId = ctx.from?.id.toString();
    if (!telegramId) return;

    const user = await this.prisma.user.findUnique({
      where: { telegramId },
    });

    if (!user?.phone) {
      await ctx.reply(
        '📞 Для записи нам нужен ваш номер телефона.\n\nПоделитесь номером через кнопку ниже:',
        Markup.keyboard([
          [Markup.button.contactRequest('📱 Отправить номер')],
        ]).resize(),
      );
      return;
    }

    await this.showServicesForBooking(ctx);
  }

  private async continueBooking(ctx: BotContext): Promise<void> {
    await this.showServicesForBooking(ctx);
  }

  private async showServicesForBooking(ctx: BotContext): Promise<void> {
    const services = await this.prisma.service.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });

    if (services.length === 0) {
      await ctx.reply('К сожалению, услуги временно недоступны.');
      return;
    }

    await ctx.reply('Выберите услугу:');

    for (const service of services) {
      let text = `💅 ${service.name}\n`;
      if (service.description) {
        text += `${service.description}\n`;
      }
      text += `💰 ${service.price} BYN\n`;
      text += `⏱ ${service.duration} мин.`;

      const buttons = Markup.inlineKeyboard([
        [Markup.button.callback('📅 Записаться', `book_${service.id}`)],
      ]);

      await ctx.reply(text, buttons);
    }
  }

  private async showMyBookings(ctx: BotContext): Promise<void> {
    const telegramId = ctx.from?.id.toString();
    if (!telegramId) return;

    const user = await this.prisma.user.findUnique({
      where: { telegramId },
      include: {
        bookings: {
          orderBy: { dateTime: 'desc' },
          take: 10,
          include: {
            service: true,
          },
        },
      },
    });

    if (!user || user.bookings.length === 0) {
      await ctx.reply('У вас пока нет записей.');
      return;
    }

    let bookingsText = '📝 Ваши записи:\n\n';

    for (const booking of user.bookings) {
      const statusEmoji = {
        PENDING: '⏳',
        ACCEPTED: '✅',
        COMPLETED: '🎉',
        CANCELLED: '❌',
      }[booking.status];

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

      bookingsText += `${statusEmoji} ${booking.service.name}\n`;
      bookingsText += `📅 ${formattedDate} в ${formattedTime}\n`;
      bookingsText += `💰 ${booking.service.price} BYN\n`;
      if (booking.notes) {
        bookingsText += `📝 ${booking.notes}\n`;
      }
      bookingsText += '\n';
    }

    await ctx.reply(bookingsText);
  }

  @Action(/^book_/)
  async onBookService(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const serviceId = callbackQuery.data.replace('book_', '');
    const telegramId = ctx.from?.id.toString();

    this.logger.log(`[BOOKING] User ${telegramId} selected service ${serviceId}`);

    ctx.session.selectedServiceId = serviceId;
    ctx.session.bookingStep = 'selecting_date';

    await ctx.answerCbQuery();
    await ctx.reply(
      '📅 Выберите дату:\n\n(Для демонстрации используйте кнопки ниже)',
      Markup.inlineKeyboard([
        [
          Markup.button.callback('Сегодня', 'date_today'),
          Markup.button.callback('Завтра', 'date_tomorrow'),
        ],
        [
          Markup.button.callback('Послезавтра', 'date_after_tomorrow'),
        ],
      ]),
    );
  }

  @Action(/^date_/)
  async onSelectDate(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const dateOption = callbackQuery.data.replace('date_', '');
    const telegramId = ctx.from?.id.toString();

    const today = new Date();
    let selectedDate = new Date();

    if (dateOption === 'tomorrow') {
      selectedDate.setDate(today.getDate() + 1);
    } else if (dateOption === 'after_tomorrow') {
      selectedDate.setDate(today.getDate() + 2);
    }

    ctx.session.selectedDate = selectedDate.toISOString().split('T')[0];
    ctx.session.bookingStep = 'selecting_time';

    this.logger.log(`[BOOKING] User ${telegramId} selected date ${ctx.session.selectedDate}`);

    await ctx.answerCbQuery();
    await ctx.reply(
      '🕐 Выберите время:',
      Markup.inlineKeyboard([
        [
          Markup.button.callback('10:00', 'time_10:00'),
          Markup.button.callback('12:00', 'time_12:00'),
          Markup.button.callback('14:00', 'time_14:00'),
        ],
        [
          Markup.button.callback('16:00', 'time_16:00'),
          Markup.button.callback('18:00', 'time_18:00'),
        ],
      ]),
    );
  }

  @Action(/^time_/)
  async onSelectTime(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const time = callbackQuery.data.replace('time_', '');
    const telegramId = ctx.from?.id.toString();

    ctx.session.selectedTime = time;
    ctx.session.bookingStep = 'adding_notes';

    this.logger.log(`[BOOKING] User ${telegramId} selected time ${time}`);

    await ctx.answerCbQuery();
    await ctx.reply(
      '📝 Хотите добавить примечания к записи?\n\n' +
      'Напишите их или нажмите кнопку "Пропустить"',
      Markup.inlineKeyboard([
        [Markup.button.callback('⏭ Пропустить', 'skip_notes')],
      ]),
    );
  }

  @Action('skip_notes')
  async onSkipNotes(ctx: BotContext): Promise<void> {
    await ctx.answerCbQuery();
    await this.createBooking(ctx, null);
  }

  private async handleBookingNotes(ctx: BotContext, notes: string): Promise<void> {
    await this.createBooking(ctx, notes);
  }

  private async createBooking(ctx: BotContext, notes: string | null): Promise<void> {
    const telegramId = ctx.from?.id.toString();
    if (!telegramId) return;

    const { selectedServiceId, selectedDate, selectedTime } = ctx.session;

    if (!selectedServiceId || !selectedDate || !selectedTime) {
      this.logger.error(`[BOOKING] Missing booking data for user ${telegramId}`);
      await ctx.reply('Ошибка при создании записи. Попробуйте снова.');
      return;
    }

    const user = await this.prisma.user.findUnique({
      where: { telegramId },
    });

    if (!user) {
      this.logger.error(`[BOOKING] User ${telegramId} not found`);
      await ctx.reply('Пользователь не найден.');
      return;
    }

    try {
      const dateTime = new Date(`${selectedDate}T${selectedTime}:00`);

      const booking = await this.prisma.booking.create({
        data: {
          userId: user.id,
          serviceId: selectedServiceId,
          dateTime,
          notes: notes || undefined,
          status: 'PENDING',
        },
      });

      this.logger.log(`[BOOKING] Created booking ${booking.id} for user ${telegramId}`);

      // Clear session
      delete ctx.session.selectedServiceId;
      delete ctx.session.selectedDate;
      delete ctx.session.selectedTime;
      delete ctx.session.bookingStep;

      await this.clientBotService.sendBookingConfirmation(ctx.chat!.id, booking.id);
      await this.adminBotService.notifyNewBooking(booking.id);

      this.logger.log(`[BOOKING] Notifications sent for booking ${booking.id}`);

      await ctx.reply(
        '🏠 Вернуться в главное меню',
        Markup.keyboard([
          ['📋 Услуги'],
          ['📅 Записаться', '📝 Мои записи'],
        ]).resize(),
      );
    } catch (error) {
      this.logger.error(`[BOOKING] Failed to create booking for user ${telegramId}:`, error);
      await ctx.reply('Произошла ошибка при создании записи. Попробуйте позже.');
    }
  }
}
