package ec.fin.coacandes.socios.integration;

import ec.fin.coacandes.socios.exception.ServicioExternoNoDisponibleException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.util.Arrays;
import java.util.UUID;

@Service
public class CuentasClient {

    private final RestTemplate restTemplate;

    @Value("${cuentas.base-url:http://localhost:3000/cuentas}")
    private String baseUrl;

    public CuentasClient(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public boolean tieneCuentasActivas(UUID socioId) {
        String url = String.format("%s/socio/%s", baseUrl, socioId);

        try {
            ResponseEntity<CuentaResponseDTO[]> response = restTemplate.getForEntity(url, CuentaResponseDTO[].class);
            CuentaResponseDTO[] cuentas = response.getBody();

            if (cuentas == null) {
                return false;
            }

            return Arrays.stream(cuentas)
                    .filter(cuenta -> cuenta.getEstado() != null)
                    .anyMatch(cuenta -> "ACTIVA".equalsIgnoreCase(cuenta.getEstado()));
        } catch (HttpClientErrorException.NotFound ex) {
            return false;
        } catch (RestClientException ex) {
            throw new ServicioExternoNoDisponibleException("No se pudo validar cuentas activas", ex);
        }
    }
}
