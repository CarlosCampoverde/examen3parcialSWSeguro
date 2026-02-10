import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CuentasController } from './cuentas.controller';
import { CuentasService } from './cuentas.service';
import { Cuenta } from './entities/cuenta.entity';
import { SociosClient } from '../integration/socios.client';

@Module({
  imports: [
    TypeOrmModule.forFeature([Cuenta]),
  ],
  controllers: [CuentasController],
  providers: [CuentasService, SociosClient],
  exports: [CuentasService],
})
export class CuentasModule {}