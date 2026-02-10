package ec.fin.coacandes.socios.integration;

import lombok.Data;

@Data
public class CuentaResponseDTO {
    private String id;
    private String socioId;
    private String numeroCuenta;
    private Double saldo;
    private String estado;
    private Boolean activo;
}
