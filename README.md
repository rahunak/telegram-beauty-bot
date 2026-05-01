# Telegram Beauty Bot

Telegram bot for beauty salon booking system with dual bot architecture (client + admin).

## Features

### Client Bot
- 📋 View available services
- 📅 Book appointments with date/time selection
- 📝 View booking history
- 🔔 Receive booking status notifications

### Admin Bot
- ⏳ View pending bookings
- ✅ Accept/reject bookings
- 🎉 Mark bookings as completed
- ➕ Add new services
- ✏️ Edit service prices and duration
- 📋 Manage service catalog

## Tech Stack

- **Backend**: NestJS + TypeScript
- **Database**: PostgreSQL + Prisma ORM
- **Bot Framework**: Telegraf (nestjs-telegraf)
- **Session Storage**: PostgreSQL (database sessions)

## Setup

### Prerequisites

- Node.js 18+
- PostgreSQL database
- Two Telegram bot tokens (client + admin)

### Installation

1. Clone the repository
2. Install dependencies:
```bash
npm install
```

3. Copy `.env.example` to `.env` and configure:
```bash
cp .env.example .env
```

4. Update `.env` with your values:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/beauty_bot_db"
CLIENT_BOT_TOKEN="your_client_bot_token"
ADMIN_BOT_TOKEN="your_admin_bot_token"
ADMIN_WHITELIST="your_telegram_id"
```

5. Run Prisma migrations:
```bash
npx prisma migrate dev
```

6. (Optional) Seed database with sample services:
```bash
npx prisma db seed
```

### Development

Start in development mode with hot reload:
```bash
npm run start:dev
```

### Production

Build and start:
```bash
npm run build
npm run start:prod
```

## Bot Tokens

- **Client Bot**: `7940727087:AAH15FRVPevCgn2SSczD0T7yS8W4RWqxPPs`
- **Admin Bot**: `8249150040:AAFFiV9Q2-zx2Sa1kyVn5yyGhoxuLWKYyJY`

## Architecture

This project follows the dual bot architecture pattern:

- **Client Bot**: Handles customer interactions (booking, viewing services)
- **Admin Bot**: Handles master/admin operations (managing bookings, services)
- **Shared Services**: Common business logic and database access
- **Session Middleware**: PostgreSQL-based session storage for both bots

### Key Components

```
src/
├── client-bot/          # Client bot handlers and services
├── admin-bot/           # Admin bot handlers and services
├── common/
│   ├── services/        # Bot launcher service
│   ├── middleware/      # Session middleware
│   └── interfaces/      # Shared TypeScript interfaces
└── prisma/              # Database service
```

## Database Schema

- **User**: Stores user information (clients and admins)
- **Service**: Beauty services catalog
- **Booking**: Appointment bookings
- **Session**: Bot session data

## Testing Flow

1. Start the application
2. Open client bot in Telegram
3. Click "📅 Записаться" (Book appointment)
4. Select service, date, and time
5. Admin bot receives notification with buttons
6. Admin clicks "✅ Принять" (Accept)
7. Client receives confirmation notification

## License

UNLICENSED
# telegram-beauty-bot
