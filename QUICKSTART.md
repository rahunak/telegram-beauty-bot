# Quick Start Guide

## Prerequisites

- Node.js 18+
- PostgreSQL database
- Two Telegram bot tokens (already configured)

## Quick Setup

1. **Install dependencies and setup:**
```bash
./setup.sh
```

Or manually:

```bash
# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Setup database (if you have PostgreSQL running)
npx prisma migrate dev --name init

# Seed sample services
npx ts-node prisma/seed.ts
```

2. **Configure environment:**

Edit `.env` file:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/beauty_bot_db"
ADMIN_WHITELIST="YOUR_TELEGRAM_ID"
```

3. **Start the application:**
```bash
npm run start:dev
```

## Testing the Flow

### 1. Client Bot (7940727087:AAH15FRVPevCgn2SSczD0T7yS8W4RWqxPPs)

1. Open client bot in Telegram
2. Send `/start`
3. Click "📅 Записаться" (Book appointment)
4. Share your phone number
5. Select a service (e.g., "Маникюр")
6. Choose date (Today/Tomorrow/Day after tomorrow)
7. Choose time (10:00, 12:00, 14:00, 16:00, 18:00)
8. Add notes or skip
9. ✅ Booking created!

### 2. Admin Bot (8249150040:AAFFiV9Q2-zx2Sa1kyVn5yyGhoxuLWKYyJY)

1. Open admin bot in Telegram
2. Send `/start`
3. You'll receive a notification about the new booking with buttons:
   - ✅ Принять (Accept)
   - ❌ Отменить (Cancel)
4. Click "✅ Принять"
5. Client receives confirmation notification!

## Mock Buttons

### Client Bot:
- 📋 Услуги - View services catalog
- 📅 Записаться - Book appointment (triggers notification to admin)
- 📝 Мои записи - View booking history

### Admin Bot:
- 📋 Услуги - View all services
- ⏳ Ожидающие записи - View pending bookings with Accept/Cancel buttons
- ✅ Принятые записи - View accepted bookings with Complete button
- ➕ Добавить услугу - Add new service
- ✏️ Изменить услугу - Edit service price/duration

## Sample Services (after seeding)

1. **Маникюр** - 35 BYN, 60 min
2. **Педикюр** - 45 BYN, 90 min
3. **Стрижка** - 50 BYN, 60 min
4. **Окрашивание** - 80 BYN, 120 min
5. **Макияж** - 40 BYN, 45 min

## Troubleshooting

### Bot not responding
- Check bot tokens in `.env`
- Make sure application is running (`npm run start:dev`)
- Check logs for errors

### Database errors
- Verify `DATABASE_URL` in `.env`
- Make sure PostgreSQL is running
- Run migrations: `npx prisma migrate dev`

### Admin access denied
- Add your Telegram ID to `ADMIN_WHITELIST` in `.env`
- Get your ID from @userinfobot
- Restart the application

## Development

```bash
# Start with hot reload
npm run start:dev

# Build for production
npm run build

# Start production
npm run start:prod

# Run linter
npm run lint

# Format code
npm run format
```

## Architecture

- **Client Bot**: Handles customer bookings
- **Admin Bot**: Manages bookings and services
- **Database**: PostgreSQL with Prisma ORM
- **Sessions**: Stored in database (survives restarts)
- **Hot Reload**: Enabled in development mode
