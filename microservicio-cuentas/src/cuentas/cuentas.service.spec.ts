import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { CuentasService } from './cuentas.service';
import { Cuenta } from './entities/cuenta.entity';
import { SociosClient } from '../integration/socios.client';
import { CuentaRequestDto } from './dto/cuenta-request.dto';

const buildCuenta = (overrides: Partial<Cuenta> = {}): Cuenta => {
  const cuenta = new Cuenta();
  Object.assign(cuenta, {
    id: 'cuenta-1',
    socioId: 'socio-1',
    numeroCuenta: '0001',
    saldo: 100,
    estado: 'ACTIVA',
    tipoCuenta: 'AHORROS',
    fechaCreacion: new Date(),
    fechaActualizacion: new Date(),
    activo: true,
    ...overrides,
  });
  return cuenta;
};

describe('CuentasService', () => {
  let service: CuentasService;
  let repo: jest.Mocked<Repository<Cuenta>>;
  let sociosClient: jest.Mocked<SociosClient>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CuentasService,
        {
          provide: getRepositoryToken(Cuenta),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
          },
        },
        {
          provide: SociosClient,
          useValue: {
            obtenerSocio: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(CuentasService);
    repo = module.get(getRepositoryToken(Cuenta));
    sociosClient = module.get(SociosClient);
  });

  const requestBase: CuentaRequestDto = {
    socioId: 'socio-1',
    numeroCuenta: '0001',
    saldo: 10,
    tipoCuenta: 'AHORROS',
  };

  it('rechaza crear cuenta si el socio no existe', async () => {
    sociosClient.obtenerSocio.mockResolvedValue(null);

    await expect(service.crearCuenta(requestBase)).rejects.toThrow(NotFoundException);
  });

  it('rechaza crear cuenta si el socio esta inactivo', async () => {
    sociosClient.obtenerSocio.mockResolvedValue({ activo: false });

    await expect(service.crearCuenta(requestBase)).rejects.toThrow(ConflictException);
  });

  it('rechaza crear cuenta si el numero ya existe', async () => {
    sociosClient.obtenerSocio.mockResolvedValue({ activo: true });
    repo.findOne.mockResolvedValue(buildCuenta());

    await expect(service.crearCuenta(requestBase)).rejects.toThrow(ConflictException);
  });

  it('crea cuenta cuando el socio esta activo', async () => {
    sociosClient.obtenerSocio.mockResolvedValue({ activo: true });
    repo.findOne.mockResolvedValue(null);
    repo.create.mockReturnValue(buildCuenta());
    repo.save.mockResolvedValue(buildCuenta());

    const result = await service.crearCuenta(requestBase);

    expect(result.socioId).toBe(requestBase.socioId);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('falla si no puede comunicarse con socios', async () => {
    sociosClient.obtenerSocio.mockRejectedValue(new ServiceUnavailableException('fallo'));

    await expect(service.crearCuenta(requestBase)).rejects.toThrow(ServiceUnavailableException);
  });

  it('actualiza cuenta y valida socio si cambia el socioId', async () => {
    const cuenta = buildCuenta({ socioId: 'socio-1', numeroCuenta: '0001' });
    repo.findOne.mockResolvedValueOnce(cuenta);
    repo.findOne.mockResolvedValueOnce(null);
    sociosClient.obtenerSocio.mockResolvedValue({ activo: true });
    repo.save.mockResolvedValue(buildCuenta({ socioId: 'socio-2', numeroCuenta: '0002' }));

    await service.actualizarCuenta('cuenta-1', {
      ...requestBase,
      socioId: 'socio-2',
      numeroCuenta: '0002',
    });

    expect(sociosClient.obtenerSocio).toHaveBeenCalledWith('socio-2');
  });

  it('rechaza actualizacion si la cuenta no existe', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(service.actualizarCuenta('cuenta-1', requestBase)).rejects.toThrow(NotFoundException);
  });

  it('rechaza actualizacion si el numero ya esta en uso', async () => {
    repo.findOne.mockResolvedValueOnce(buildCuenta({ numeroCuenta: '0001' }));
    repo.findOne.mockResolvedValueOnce(buildCuenta({ numeroCuenta: '0002' }));

    await expect(
      service.actualizarCuenta('cuenta-1', { ...requestBase, numeroCuenta: '0002' })
    ).rejects.toThrow(ConflictException);
  });

  it('permite dos retiros concurrentes sin bloqueo', async () => {
    const cuenta1 = buildCuenta({ saldo: 100 });
    const cuenta2 = buildCuenta({ saldo: 100 });

    repo.findOne.mockResolvedValueOnce(cuenta1).mockResolvedValueOnce(cuenta2);
    repo.save.mockResolvedValue(buildCuenta({ saldo: 20 }));

    await Promise.all([
      service.realizarRetiro('cuenta-1', 80),
      service.realizarRetiro('cuenta-1', 80),
    ]);

    expect(repo.save).toHaveBeenCalledTimes(2);
  });
});
