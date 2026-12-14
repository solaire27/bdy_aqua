package com.duoc.aquachile.exception;

import com.duoc.aquachile.dto.ErrorResponseDTO;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.UncategorizedSQLException;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;

import java.sql.SQLException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler handler;
    private HttpServletRequest request;

    @BeforeEach
    void setUp() {
        handler = new GlobalExceptionHandler();
        request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn("/api/test");
    }

    @Test
    void handleResourceNotFoundException_Retorna404() {
        ResourceNotFoundException ex = new ResourceNotFoundException("Candidato no encontrado");

        ResponseEntity<ErrorResponseDTO> response = handler.handleResourceNotFoundException(ex, request);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(404, response.getBody().getStatus());
        assertEquals("Candidato no encontrado", response.getBody().getMessage());
        assertEquals("/api/test", response.getBody().getPath());
    }

    @Test
    void handleConflictException_Retorna409() {
        ConflictException ex = new ConflictException("El correo ya está registrado");

        ResponseEntity<ErrorResponseDTO> response = handler.handleConflictException(ex, request);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(409, response.getBody().getStatus());
        assertEquals("El correo ya está registrado", response.getBody().getMessage());
        assertEquals("/api/test", response.getBody().getPath());
    }

    @Test
    void handleDataIntegrityViolation_Retorna409ConMensajeGenerico() {
        DataIntegrityViolationException ex = new DataIntegrityViolationException("Duplicate entry");

        ResponseEntity<ErrorResponseDTO> response = handler.handleDataIntegrityViolation(ex, request);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(409, response.getBody().getStatus());
        assertEquals("No se puede completar la operación: el dato ya existe o el registro está en uso por otros datos.", response.getBody().getMessage());
        assertEquals("/api/test", response.getBody().getPath());
    }

    @Test
    void handleDataAccess_Ora20001DelTrigger_Retorna409ConLaPrimeraLinea() {
        SQLException ora = new SQLException(
                "ORA-20001: La entrevista no tiene las 3 competencias evaluadas\nORA-06512: en \"TRG_VALIDAR_EVALUACION\"",
                "72000", 20001);
        UncategorizedSQLException ex = new UncategorizedSQLException("UPDATE Entrevista", "UPDATE Entrevista", ora);

        ResponseEntity<ErrorResponseDTO> response = handler.handleDataAccess(ex, request);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals("ORA-20001: La entrevista no tiene las 3 competencias evaluadas", response.getBody().getMessage());
    }

    @Test
    void handleDataAccess_OtroErrorDeBd_Retorna500() {
        UncategorizedSQLException ex = new UncategorizedSQLException("x", "x", new SQLException("ORA-00942", "42000", 942));

        ResponseEntity<ErrorResponseDTO> response = handler.handleDataAccess(ex, request);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void handleValidationExceptions_Retorna400ConCamposConcatenados() {
        MethodArgumentNotValidException ex = mock(MethodArgumentNotValidException.class);
        BindingResult bindingResult = mock(BindingResult.class);
        FieldError error1 = new FieldError("candidatoDTO", "rut", "El RUT es obligatorio");
        FieldError error2 = new FieldError("candidatoDTO", "email", "Formato inválido");

        when(ex.getBindingResult()).thenReturn(bindingResult);
        when(bindingResult.getFieldErrors()).thenReturn(List.of(error1, error2));

        ResponseEntity<ErrorResponseDTO> response = handler.handleValidationExceptions(ex, request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().getStatus());
        assertEquals("rut: El RUT es obligatorio, email: Formato inválido", response.getBody().getMessage());
        assertEquals("/api/test", response.getBody().getPath());
    }

    @Test
    void handleGlobalException_Retorna500() {
        Exception ex = new RuntimeException("Fallo inesperado");

        ResponseEntity<ErrorResponseDTO> response = handler.handleGlobalException(ex, request);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(500, response.getBody().getStatus());
        assertEquals("Ocurrió un error inesperado en el servidor", response.getBody().getMessage());
        assertEquals("/api/test", response.getBody().getPath());
    }

    @Test
    void handleAccessDenied_Retorna403() {
        ResponseEntity<ErrorResponseDTO> response =
                handler.handleAccessDenied(new AccessDeniedException("Access Denied"), request);

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(403, response.getBody().getStatus());
        assertEquals("/api/test", response.getBody().getPath());
    }

    @Test
    void handleIllegalArgument_Retorna400ConMensaje() {
        ResponseEntity<ErrorResponseDTO> response =
                handler.handleIllegalArgument(new IllegalArgumentException("Formato no permitido"), request);
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Formato no permitido", response.getBody().getMessage());
    }

    @Test
    void handleMaxUpload_Retorna413() {
        ResponseEntity<ErrorResponseDTO> response = handler.handleMaxUpload(
                new org.springframework.web.multipart.MaxUploadSizeExceededException(10), request);
        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, response.getStatusCode());
    }

    @Test
    void handleResponseStatus_RespetaElCodigo() {
        ResponseEntity<ErrorResponseDTO> response = handler.handleResponseStatus(
                new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado"), request);
        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertEquals("Usuario no encontrado", response.getBody().getMessage());

        ResponseEntity<ErrorResponseDTO> raro = handler.handleResponseStatus(
                new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatusCode.valueOf(599), "x"), request);
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, raro.getStatusCode());
    }
}
