package ec.fin.coacandes.socios.service.impl;

import ec.fin.coacandes.socios.dto.SocioRequestDTO;
import ec.fin.coacandes.socios.dto.SocioResponseDTO;
import ec.fin.coacandes.socios.entity.Socio;
import ec.fin.coacandes.socios.exception.CuentasActivasException;
import ec.fin.coacandes.socios.exception.ServicioExternoNoDisponibleException;
import ec.fin.coacandes.socios.integration.CuentasClient;
import ec.fin.coacandes.socios.repository.SocioRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.modelmapper.ModelMapper;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SocioServiceImplTest {

    @Mock
    private SocioRepository socioRepository;

    @Mock
    private ModelMapper modelMapper;

    @Mock
    private CuentasClient cuentasClient;

    @InjectMocks
    private SocioServiceImpl socioService;

    @Test
    void crearSocio_fallaSiIdentificacionExiste() {
        SocioRequestDTO request = new SocioRequestDTO();
        request.setIdentificacion("1712345678");

        when(socioRepository.existsByIdentificacion("1712345678")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> socioService.crearSocio(request));
    }

    @Test
    void crearSocio_exitoso() {
        SocioRequestDTO request = new SocioRequestDTO();
        request.setIdentificacion("1712345678");

        Socio socio = new Socio();
        socio.setIdentificacion("1712345678");

        SocioResponseDTO response = new SocioResponseDTO();
        response.setIdentificacion("1712345678");

        when(socioRepository.existsByIdentificacion("1712345678")).thenReturn(false);
        when(modelMapper.map(request, Socio.class)).thenReturn(socio);
        when(socioRepository.save(socio)).thenReturn(socio);
        when(modelMapper.map(socio, SocioResponseDTO.class)).thenReturn(response);

        SocioResponseDTO result = socioService.crearSocio(request);

        assertEquals("1712345678", result.getIdentificacion());
    }

    @Test
    void eliminarSocio_fallaSiNoExiste() {
        UUID socioId = UUID.randomUUID();
        when(socioRepository.findById(socioId)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class, () -> socioService.eliminarSocio(socioId));
    }

    @Test
    void eliminarSocio_fallaSiTieneCuentasActivas() {
        UUID socioId = UUID.randomUUID();
        when(socioRepository.findById(socioId)).thenReturn(Optional.of(new Socio()));
        when(cuentasClient.tieneCuentasActivas(socioId)).thenReturn(true);

        assertThrows(CuentasActivasException.class, () -> socioService.eliminarSocio(socioId));
        verify(socioRepository, never()).deleteById(any());
    }

    @Test
    void eliminarSocio_fallaSiNoSePuedeValidarCuentas() {
        UUID socioId = UUID.randomUUID();
        when(socioRepository.findById(socioId)).thenReturn(Optional.of(new Socio()));
        when(cuentasClient.tieneCuentasActivas(socioId))
                .thenThrow(new ServicioExternoNoDisponibleException("fallo", new RuntimeException()));

        assertThrows(ServicioExternoNoDisponibleException.class, () -> socioService.eliminarSocio(socioId));
    }

    @Test
    void eliminarSocio_exitoso() {
        UUID socioId = UUID.randomUUID();
        when(socioRepository.findById(socioId)).thenReturn(Optional.of(new Socio()));
        when(cuentasClient.tieneCuentasActivas(socioId)).thenReturn(false);

        socioService.eliminarSocio(socioId);

        verify(socioRepository).deleteById(eq(socioId));
    }
}
