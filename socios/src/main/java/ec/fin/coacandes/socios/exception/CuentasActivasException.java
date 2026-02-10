package ec.fin.coacandes.socios.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

@ResponseStatus(HttpStatus.CONFLICT)
public class CuentasActivasException extends RuntimeException {
    public CuentasActivasException(String message) {
        super(message);
    }
}
