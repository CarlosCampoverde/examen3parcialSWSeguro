import { Injectable, ServiceUnavailableException } from '@nestjs/common';

type SocioResponse = {
  activo?: boolean;
};

@Injectable()
export class SociosClient {
  private readonly baseUrl = process.env.SOCIOS_BASE_URL ?? 'http://localhost:8080/api/socios';
  private readonly timeoutMs = Number(process.env.SOCIOS_TIMEOUT_MS ?? 200);

  async obtenerSocio(socioId: string): Promise<SocioResponse | null> {
    const url = `${this.baseUrl}/${socioId}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, { signal: controller.signal });

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        throw new ServiceUnavailableException('No se pudo consultar el microservicio de socios');
      }

      return (await response.json()) as SocioResponse;
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        throw new ServiceUnavailableException('Tiempo de espera agotado al consultar socios');
      }

      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      throw new ServiceUnavailableException('Error al consultar el microservicio de socios');
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
