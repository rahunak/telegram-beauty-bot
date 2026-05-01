import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL || 'postgresql://beauty_user:beauty_pass_2026@localhost:5433/beauty_bot_db';
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding database...');

  // Create sample services
  const manicure = await prisma.service.create({
    data: {
      name: 'Маникюр',
      description: 'Классический маникюр с покрытием',
      price: 35,
      duration: 60,
      isActive: true,
    },
  });

  const pedicure = await prisma.service.create({
    data: {
      name: 'Педикюр',
      description: 'Классический педикюр с покрытием',
      price: 45,
      duration: 90,
      isActive: true,
    },
  });

  const haircut = await prisma.service.create({
    data: {
      name: 'Стрижка',
      description: 'Женская стрижка',
      price: 50,
      duration: 60,
      isActive: true,
    },
  });

  const coloring = await prisma.service.create({
    data: {
      name: 'Окрашивание',
      description: 'Окрашивание волос',
      price: 80,
      duration: 120,
      isActive: true,
    },
  });

  const makeup = await prisma.service.create({
    data: {
      name: 'Макияж',
      description: 'Вечерний макияж',
      price: 40,
      duration: 45,
      isActive: true,
    },
  });

  console.log('Created services:', {
    manicure,
    pedicure,
    haircut,
    coloring,
    makeup,
  });

  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
