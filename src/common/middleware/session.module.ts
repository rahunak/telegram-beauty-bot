import { Module, Global } from '@nestjs/common';
import { SessionMiddleware } from './session.middleware';
import { PrismaModule } from '../../prisma/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [SessionMiddleware],
  exports: [SessionMiddleware],
})
export class SessionModule {}
