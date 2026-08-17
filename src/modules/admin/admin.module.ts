import { Module } from '@nestjs/common';
import { AdminController } from './interfaces/admin.controller';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { CredentialRotationService } from './application/credential-rotation.service';

@Module({
  imports: [DatabaseModule],
  controllers: [AdminController],
  providers: [CredentialRotationService],
})
export class AdminModule {}