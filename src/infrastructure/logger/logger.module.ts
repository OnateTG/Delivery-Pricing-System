import { Module } from '@nestjs/common';
import { LoggerModule as NestLoggerModule } from '@nestjs/core';

@Module({
  imports: [NestLoggerModule],
  exports: [NestLoggerModule],
})
export class LoggerModule {}