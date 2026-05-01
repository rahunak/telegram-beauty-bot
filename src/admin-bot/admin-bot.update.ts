import { Update, Start, Command, On, InjectBot, Action } from 'nestjs-telegraf';
import { Telegraf, Markup } from 'telegraf';
import { PrismaService } from '../prisma/prisma.service';
import type { BotContext } from '../common/interfaces/bot-context.interface';
import { AdminBotService } from './admin-bot.service';
import { ClientBotService } from '../client-bot/client-bot.service';
import { Injectable, Logger } from '@nestjs/common';

@Update()
export class AdminBotUpdate {
  private readonly logger = new Logger(AdminBotUpdate.name);

  constructor(
    @InjectBot('admin')
    private readonly bot: Telegraf<BotContext>,
    private readonly prisma: PrismaService,
    private readonly adminBotService: AdminBotService,
    private readonly clientBotService: ClientBotService,
  ) {}

  @Start()
  async onStart(ctx: BotContext): Promise<void> {
    const telegramId = ctx.from?.id.toString();
    this.logger.log(`[START] Admin ${telegramId} (${ctx.from?.username}) started admin bot`);

    if (!telegramId) return;

    let user = await this.prisma.user.findUnique({
      where: { telegramId },
    });

    // Check whitelist
    const adminWhitelist = process.env.ADMIN_WHITELIST?.split(',').map(id => id.trim()) || [];
    const isInWhitelist = adminWhitelist.includes(telegramId);

    if (!user) {
      if (!isInWhitelist) {
        this.logger.warn(`[ACCESS_DENIED] User ${telegramId} not in whitelist`);
        await ctx.reply('❌ У вас нет доступа к админ-панели.\n\nДля получения доступа обратитесь к администратору.');
        return;
      }

      this.logger.log(`[REGISTER] Creating new admin from whitelist: ${telegramId}`);
      user = await this.prisma.user.create({
        data: {
          telegramId,
          username: ctx.from?.username,
          role: 'ADMIN',
        },
      });
      this.logger.log(`[REGISTER] Admin created successfully: ${user.id}`);
    }

    if (user.role !== 'ADMIN') {
      this.logger.warn(`[ACCESS_DENIED] User ${telegramId} tried to access admin panel without ADMIN role`);
      await ctx.reply('❌ У вас нет доступа к админ-панели.');
      return;
    }

    this.logger.log(`[START] Admin ${telegramId} accessed admin panel`);
    await ctx.reply(
      '🔧 Админ-панель салона красоты\n\nВыберите действие:',
      Markup.keyboard([
        ['📋 Услуги'],
        ['⏳ Ожидающие записи', '✅ Принятые записи'],
        ['➕ Добавить услугу', '✏️ Изменить услугу'],
      ]).resize(),
    );
  }

  @On('text')
  async onText(ctx: BotContext): Promise<void> {
    const telegramId = ctx.from?.id.toString();
    if (!telegramId) return;

    const user = await this.prisma.user.findUnique({
      where: { telegramId },
    });

    if (!user || user.role !== 'ADMIN') {
      this.logger.warn(`[ACCESS_DENIED] User ${telegramId} tried to access admin panel`);
      await ctx.reply('❌ У вас нет доступа к админ-панели.');
      return;
    }

    const text = (ctx.message as { text: string }).text;
    this.logger.log(`[TEXT] Admin ${telegramId} sent: "${text}"`);

    if (ctx.session.addingService) {
      await this.handleServiceAdd(ctx, text);
      return;
    }

    if (ctx.session.editingService && ctx.session.editingServiceField) {
      await this.handleServiceEdit(ctx, text);
      return;
    }

    if (text === '📋 Услуги') {
      this.logger.log(`[SERVICES] Admin ${telegramId} opened services list`);
      await this.showServices(ctx);
    } else if (text === '⏳ Ожидающие записи') {
      this.logger.log(`[BOOKINGS] Admin ${telegramId} opened pending bookings`);
      await this.showPendingBookings(ctx);
    } else if (text === '✅ Принятые записи') {
      this.logger.log(`[BOOKINGS] Admin ${telegramId} opened accepted bookings`);
      await this.showAcceptedBookings(ctx);
    } else if (text === '➕ Добавить услугу') {
      this.logger.log(`[SERVICE] Admin ${telegramId} started adding service`);
      await this.startAddingService(ctx);
    } else if (text === '✏️ Изменить услугу') {
      this.logger.log(`[SERVICE] Admin ${telegramId} opened service edit menu`);
      await this.showServicesForEdit(ctx);
    } else if (text === '🔙 Назад в меню') {
      this.logger.log(`[MENU] Admin ${telegramId} returned to main menu`);
      await ctx.reply(
        '🔧 Админ-панель салона красоты\n\nВыберите действие:',
        Markup.keyboard([
          ['📋 Услуги'],
          ['⏳ Ожидающие записи', '✅ Принятые записи'],
          ['➕ Добавить услугу', '✏️ Изменить услугу'],
        ]).resize(),
      );
    }
  }

  private async showServices(ctx: BotContext): Promise<void> {
    const services = await this.prisma.service.findMany({
      orderBy: { name: 'asc' },
    });

    if (services.length === 0) {
      await ctx.reply('Услуги отсутствуют.');
      return;
    }

    let servicesText = '📋 Услуги:\n\n';

    for (const service of services) {
      const status = service.isActive ? '✅' : '❌';
      servicesText += `${status} ${service.name}\n`;
      if (service.description) {
        servicesText += `   ${service.description}\n`;
      }
      servicesText += `   💰 ${service.price} BYN\n`;
      servicesText += `   ⏱ ${service.duration} мин.\n\n`;
    }

    await ctx.reply(servicesText);
  }

  private async showPendingBookings(ctx: BotContext): Promise<void> {
    const bookings = await this.prisma.booking.findMany({
      where: { status: 'PENDING' },
      include: {
        user: true,
        service: true,
      },
      orderBy: { dateTime: 'asc' },
      take: 10,
    });

    if (bookings.length === 0) {
      await ctx.reply('Нет ожидающих записей.');
      return;
    }

    for (const booking of bookings) {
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

      let bookingText = `⏳ Запись #${booking.id.slice(0, 8)}\n`;
      bookingText += `👤 Клиент: ${booking.user.username || 'Без имени'}\n`;
      bookingText += `📞 Телефон: ${booking.user.phone || 'Не указан'}\n`;
      bookingText += `📋 Услуга: ${booking.service.name}\n`;
      bookingText += `📅 Дата: ${formattedDate}\n`;
      bookingText += `🕐 Время: ${formattedTime}\n`;
      bookingText += `⏱ Длительность: ${booking.service.duration} мин.\n`;
      bookingText += `💰 Стоимость: ${booking.service.price} BYN`;

      if (booking.notes) {
        bookingText += `\n\n📝 Примечания: ${booking.notes}`;
      }

      const buttons = Markup.inlineKeyboard([
        [
          Markup.button.callback('✅ Принять', `accept_${booking.id}`),
          Markup.button.callback('❌ Отменить', `cancel_${booking.id}`),
        ],
      ]);

      await ctx.reply(bookingText, buttons);
    }
  }

  private async showAcceptedBookings(ctx: BotContext): Promise<void> {
    const bookings = await this.prisma.booking.findMany({
      where: { status: 'ACCEPTED' },
      include: {
        user: true,
        service: true,
      },
      orderBy: { dateTime: 'asc' },
      take: 10,
    });

    if (bookings.length === 0) {
      await ctx.reply('Нет принятых записей.');
      return;
    }

    for (const booking of bookings) {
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

      let bookingText = `✅ Запись #${booking.id.slice(0, 8)}\n`;
      bookingText += `👤 Клиент: ${booking.user.username || 'Без имени'}\n`;
      bookingText += `📞 Телефон: ${booking.user.phone || 'Не указан'}\n`;
      bookingText += `📋 Услуга: ${booking.service.name}\n`;
      bookingText += `📅 Дата: ${formattedDate}\n`;
      bookingText += `🕐 Время: ${formattedTime}\n`;
      bookingText += `⏱ Длительность: ${booking.service.duration} мин.\n`;
      bookingText += `💰 Стоимость: ${booking.service.price} BYN`;

      if (booking.notes) {
        bookingText += `\n\n📝 Примечания: ${booking.notes}`;
      }

      const buttons = Markup.inlineKeyboard([
        [Markup.button.callback('🎉 Завершить', `complete_${booking.id}`)],
      ]);

      await ctx.reply(bookingText, buttons);
    }
  }

  private async startAddingService(ctx: BotContext): Promise<void> {
    ctx.session.addingService = {
      step: 'name',
    };

    await ctx.reply(
      '➕ Добавление новой услуги\n\n' +
      'Шаг 1/4: Введите название услуги (например: Маникюр):',
      Markup.keyboard([['❌ Отменить']]).resize(),
    );
  }

  private async handleServiceAdd(ctx: BotContext, input: string): Promise<void> {
    const telegramId = ctx.from?.id.toString();

    if (input === '❌ Отменить') {
      this.logger.log(`[SERVICE_ADD] Admin ${telegramId} cancelled service addition`);
      delete ctx.session.addingService;
      await ctx.reply(
        '❌ Добавление услуги отменено.',
        Markup.keyboard([
          ['📋 Услуги'],
          ['⏳ Ожидающие записи', '✅ Принятые записи'],
          ['➕ Добавить услугу', '✏️ Изменить услугу'],
        ]).resize(),
      );
      return;
    }

    const addingService = ctx.session.addingService;
    if (!addingService) return;

    if (addingService.step === 'name') {
      if (input.trim().length < 2) {
        await ctx.reply('❌ Название слишком короткое. Введите минимум 2 символа:');
        return;
      }

      addingService.name = input.trim();
      addingService.step = 'description';
      this.logger.log(`[SERVICE_ADD] Admin ${telegramId} set service name: "${input.trim()}"`);

      await ctx.reply('Шаг 2/4: Введите описание услуги (или нажмите "Пропустить"):',
        Markup.keyboard([['⏭ Пропустить', '❌ Отменить']]).resize(),
      );
    } else if (addingService.step === 'description') {
      if (input === '⏭ Пропустить') {
        addingService.description = undefined;
      } else {
        addingService.description = input.trim();
      }
      addingService.step = 'price';
      this.logger.log(`[SERVICE_ADD] Admin ${telegramId} set service description`);

      await ctx.reply('Шаг 3/4: Введите стоимость услуги в BYN (например: 50):',
        Markup.keyboard([['❌ Отменить']]).resize(),
      );
    } else if (addingService.step === 'price') {
      const price = parseFloat(input);
      if (isNaN(price) || price <= 0) {
        await ctx.reply('❌ Неверный формат цены. Введите число больше 0:');
        return;
      }

      addingService.price = price;
      addingService.step = 'duration';
      this.logger.log(`[SERVICE_ADD] Admin ${telegramId} set service price: ${price} BYN`);

      await ctx.reply('Шаг 4/4: Введите длительность услуги в минутах (например: 60):');
    } else if (addingService.step === 'duration') {
      const duration = parseInt(input, 10);
      if (isNaN(duration) || duration <= 0) {
        await ctx.reply('❌ Неверный формат длительности. Введите целое число больше 0:');
        return;
      }

      addingService.duration = duration;
      this.logger.log(`[SERVICE_ADD] Admin ${telegramId} set service duration: ${duration} min`);

      // Create service
      const service = await this.prisma.service.create({
        data: {
          name: addingService.name!,
          description: addingService.description,
          price: addingService.price!,
          duration: addingService.duration!,
          isActive: true,
        },
      });

      this.logger.log(`[SERVICE_ADD] Admin ${telegramId} created service ${service.id}: "${service.name}"`);
      delete ctx.session.addingService;

      await ctx.reply(
        `✅ Услуга успешно добавлена!\n\n` +
        `📋 ${service.name}\n` +
        (service.description ? `${service.description}\n` : '') +
        `💰 Стоимость: ${service.price} BYN\n` +
        `⏱ Длительность: ${service.duration} мин.\n` +
        `Статус: ✅ Активна`,
        Markup.keyboard([
          ['📋 Услуги'],
          ['⏳ Ожидающие записи', '✅ Принятые записи'],
          ['➕ Добавить услугу', '✏️ Изменить услугу'],
        ]).resize(),
      );
    }
  }

  private async showServicesForEdit(ctx: BotContext): Promise<void> {
    const services = await this.prisma.service.findMany({
      orderBy: { name: 'asc' },
    });

    if (services.length === 0) {
      await ctx.reply('Услуги отсутствуют.');
      return;
    }

    await ctx.reply('Выберите услугу для редактирования:');

    for (const service of services) {
      const status = service.isActive ? '✅' : '❌';
      let serviceText = `${status} ${service.name}\n`;
      if (service.description) {
        serviceText += `${service.description}\n`;
      }
      serviceText += `💰 ${service.price} BYN\n`;
      serviceText += `⏱ ${service.duration} мин.`;

      const buttons = Markup.inlineKeyboard([
        [
          Markup.button.callback('💰 Цена', `edit_price_${service.id}`),
          Markup.button.callback('⏱ Длительность', `edit_duration_${service.id}`),
        ],
        [
          Markup.button.callback(
            service.isActive ? '❌ Деактивировать' : '✅ Активировать',
            `toggle_${service.id}`,
          ),
        ],
      ]);

      await ctx.reply(serviceText, buttons);
    }
  }

  private async handleServiceEdit(ctx: BotContext, input: string): Promise<void> {
    const serviceId = ctx.session.editingService;
    const field = ctx.session.editingServiceField;
    const telegramId = ctx.from?.id.toString();

    if (!serviceId || !field) return;

    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) {
      await ctx.reply('❌ Услуга не найдена.');
      delete ctx.session.editingService;
      delete ctx.session.editingServiceField;
      return;
    }

    if (field === 'price') {
      const price = parseFloat(input);
      if (isNaN(price) || price <= 0) {
        await ctx.reply('❌ Неверный формат цены. Введите число больше 0:');
        return;
      }

      await this.prisma.service.update({
        where: { id: serviceId },
        data: { price },
      });

      this.logger.log(`[SERVICE_EDIT] Admin ${telegramId} updated price for service ${serviceId}: ${price} BYN`);
      await ctx.reply(`✅ Цена услуги "${service.name}" обновлена: ${price} BYN`);
    } else if (field === 'duration') {
      const duration = parseInt(input, 10);
      if (isNaN(duration) || duration <= 0) {
        await ctx.reply('❌ Неверный формат длительности. Введите целое число больше 0:');
        return;
      }

      await this.prisma.service.update({
        where: { id: serviceId },
        data: { duration },
      });

      this.logger.log(`[SERVICE_EDIT] Admin ${telegramId} updated duration for service ${serviceId}: ${duration} min`);
      await ctx.reply(`✅ Длительность услуги "${service.name}" обновлена: ${duration} мин.`);
    }

    delete ctx.session.editingService;
    delete ctx.session.editingServiceField;
  }

  @Action(/^accept_/)
  async onAcceptBooking(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const bookingId = callbackQuery.data.replace('accept_', '');
    await this.handleBookingAction(ctx, bookingId, 'ACCEPTED');
  }

  @Action(/^cancel_/)
  async onCancelBooking(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const bookingId = callbackQuery.data.replace('cancel_', '');
    await this.handleBookingAction(ctx, bookingId, 'CANCELLED');
  }

  @Action(/^complete_/)
  async onCompleteBooking(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const bookingId = callbackQuery.data.replace('complete_', '');
    await this.handleBookingAction(ctx, bookingId, 'COMPLETED');
  }

  @Action(/^toggle_/)
  async onToggleService(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const serviceId = callbackQuery.data.replace('toggle_', '');
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) {
      await ctx.answerCbQuery('Услуга не найдена');
      return;
    }

    await this.prisma.service.update({
      where: { id: serviceId },
      data: { isActive: !service.isActive },
    });

    await ctx.answerCbQuery(service.isActive ? '❌ Услуга деактивирована' : '✅ Услуга активирована');
  }

  @Action(/^edit_price_/)
  async onEditPrice(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const serviceId = callbackQuery.data.replace('edit_price_', '');
    ctx.session.editingService = serviceId;
    ctx.session.editingServiceField = 'price';

    await ctx.answerCbQuery();
    await ctx.reply('💰 Введите новую цену (например: 50):');
  }

  @Action(/^edit_duration_/)
  async onEditDuration(ctx: BotContext): Promise<void> {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;

    const serviceId = callbackQuery.data.replace('edit_duration_', '');
    ctx.session.editingService = serviceId;
    ctx.session.editingServiceField = 'duration';

    await ctx.answerCbQuery();
    await ctx.reply('⏱ Введите новую длительность в минутах (например: 60):');
  }

  private async handleBookingAction(
    ctx: BotContext,
    bookingId: string,
    newStatus: 'ACCEPTED' | 'CANCELLED' | 'COMPLETED',
  ): Promise<void> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true },
    });

    if (!booking) {
      await ctx.answerCbQuery('Запись не найдена');
      return;
    }

    await this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: newStatus },
    });

    const statusText = {
      ACCEPTED: '✅ Запись принята',
      CANCELLED: '❌ Запись отменена',
      COMPLETED: '🎉 Запись завершена',
    }[newStatus];

    await ctx.answerCbQuery(statusText);
    await ctx.editMessageReplyMarkup({ inline_keyboard: [] });

    await this.clientBotService.sendBookingStatusUpdate(
      Number(booking.user.telegramId),
      booking.id,
      newStatus,
    );

    this.logger.log(`[BOOKING_ACTION] Notification sent to client ${booking.user.telegramId} for booking ${bookingId}`);
  }
}
