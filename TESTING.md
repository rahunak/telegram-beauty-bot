# Telegram Beauty Bot - Testing Guide

## Overview

This guide demonstrates the complete flow from client booking to admin acceptance.

## Bot Credentials

- **Client Bot Token**: `7940727087:AAH15FRVPevCgn2SSczD0T7yS8W4RWqxPPs`
- **Admin Bot Token**: `8249150040:AAFFiV9Q2-zx2Sa1kyVn5yyGhoxuLWKYyJY`

## Prerequisites

1. Application is running (`npm run start:dev`)
2. Database is set up and seeded with sample services
3. Your Telegram ID is in `ADMIN_WHITELIST` in `.env`

## Test Scenario: Complete Booking Flow

### Step 1: Client Creates Booking

**Client Bot Actions:**

1. Open client bot in Telegram: `@your_client_bot_username`
2. Send `/start`
3. You'll see main menu:
   ```
   💅 Добро пожаловать в салон красоты!
   
   Выберите действие:
   [📋 Услуги]
   [📅 Записаться] [📝 Мои записи]
   ```

4. Click **"📅 Записаться"**

5. If first time, bot asks for phone:
   ```
   📞 Для записи нам нужен ваш номер телефона.
   
   Поделитесь номером через кнопку ниже:
   [📱 Отправить номер]
   ```

6. Click **"📱 Отправить номер"** or type phone manually

7. Bot shows available services:
   ```
   💅 Маникюр
   Классический маникюр с покрытием
   💰 35 BYN
   ⏱ 60 мин.
   [📅 Записаться]
   ```

8. Click **"📅 Записаться"** on any service

9. Select date:
   ```
   📅 Выберите дату:
   [Сегодня] [Завтра]
   [Послезавтра]
   ```

10. Select time:
    ```
    🕐 Выберите время:
    [10:00] [12:00] [14:00]
    [16:00] [18:00]
    ```

11. Add notes or skip:
    ```
    📝 Хотите добавить примечания к записи?
    
    Напишите их или нажмите кнопку "Пропустить"
    [⏭ Пропустить]
    ```

12. **✅ Booking created!** Client receives confirmation:
    ```
    ✅ Ваша запись успешно создана!
    
    📋 Услуга: Маникюр
    📅 Дата: 01.05.2026
    🕐 Время: 14:00
    💰 Стоимость: 35 BYN
    ⏱ Длительность: 60 мин.
    
    Ожидайте подтверждения от мастера.
    ```

### Step 2: Admin Receives Notification

**Admin Bot Actions:**

1. Admin bot automatically sends notification to all admins:
   ```
   🔔 Новая запись!
   
   👤 Клиент: @username
   📞 Телефон: +375291234567
   📋 Услуга: Маникюр
   📅 Дата: 01.05.2026
   🕐 Время: 14:00
   ⏱ Длительность: 60 мин.
   💰 Стоимость: 35 BYN
   
   [✅ Принять] [❌ Отменить]
   ```

2. Admin clicks **"✅ Принять"**

3. Admin sees confirmation:
   ```
   ✅ Запись принята
   ```

4. Buttons disappear from the message

### Step 3: Client Receives Confirmation

**Client Bot Actions:**

1. Client automatically receives notification:
   ```
   ✅ Ваша запись подтверждена мастером!
   ```

2. Client can view booking in "📝 Мои записи":
   ```
   📝 Ваши записи:
   
   ✅ Маникюр
   📅 01.05.2026 в 14:00
   💰 35 BYN
   ```

## Additional Test Scenarios

### Scenario 2: Admin Cancels Booking

1. Admin receives booking notification
2. Admin clicks **"❌ Отменить"**
3. Client receives: `❌ Ваша запись отменена мастером.`

### Scenario 3: Admin Completes Booking

1. Admin opens **"✅ Принятые записи"**
2. Sees accepted bookings with **"🎉 Завершить"** button
3. Clicks **"🎉 Завершить"**
4. Client receives: `🎉 Услуга выполнена! Спасибо за визит!`

### Scenario 4: Admin Adds New Service

1. Admin clicks **"➕ Добавить услугу"**
2. Enters name: `Массаж`
3. Enters description: `Расслабляющий массаж` (or skip)
4. Enters price: `60`
5. Enters duration: `90`
6. Service created and available for booking!

### Scenario 5: Admin Edits Service

1. Admin clicks **"✏️ Изменить услугу"**
2. Sees list of services with buttons:
   ```
   ✅ Маникюр
   💰 35 BYN
   ⏱ 60 мин.
   [💰 Цена] [⏱ Длительность]
   [❌ Деактивировать]
   ```
3. Clicks **"💰 Цена"**
4. Enters new price: `40`
5. Price updated!

## Expected Logs

When booking is created, you should see in console:

```
[ClientBotUpdate] [BOOKING] User 123456789 selected service abc-123
[ClientBotUpdate] [BOOKING] User 123456789 selected date 2026-05-01
[ClientBotUpdate] [BOOKING] User 123456789 selected time 14:00
[ClientBotUpdate] [BOOKING] Created booking def-456 for user 123456789
[ClientBotService] [BOOKING_CONFIRMATION] Sent confirmation to chat 123456789
[AdminBotService] [NEW_BOOKING] Sent notification to admin 987654321
```

When admin accepts:

```
[AdminBotUpdate] [BOOKING_ACTION] Admin 987654321 changed order def-456 status to ACCEPTED
[ClientBotService] [BOOKING_STATUS] Sent ACCEPTED notification to user 123456789
```

## Troubleshooting

### Client bot not responding
- Check `CLIENT_BOT_TOKEN` in `.env`
- Verify bot is started with BotFather
- Check application logs

### Admin bot access denied
- Add your Telegram ID to `ADMIN_WHITELIST`
- Get ID from @userinfobot
- Restart application

### Notification not received
- Check both bots are running (see logs: "Client bot started successfully")
- Verify database connection
- Check user exists in database

### Database errors
- Run migrations: `npx prisma migrate dev`
- Check `DATABASE_URL` in `.env`
- Verify PostgreSQL is running

## Success Criteria

✅ Client can book appointment  
✅ Admin receives notification with buttons  
✅ Admin can accept booking  
✅ Client receives confirmation  
✅ Booking status updates in database  
✅ Both bots work independently  
✅ Sessions persist across restarts  
✅ Hot reload works in development  

## Next Steps

After successful testing:

1. Deploy to production server
2. Configure production database
3. Set up monitoring and logging
4. Add more services via admin bot
5. Customize messages and buttons
6. Add payment integration (optional)
7. Add calendar integration (optional)
