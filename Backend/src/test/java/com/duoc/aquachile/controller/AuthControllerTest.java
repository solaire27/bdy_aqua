package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.AuthResponseDTO;
import com.duoc.aquachile.dto.UsuarioLoginDTO;
import com.duoc.aquachile.dto.UsuarioRegistroDTO;
import com.duoc.aquachile.model.RolUsuario;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.security.JwtService;
import com.duoc.aquachile.service.UsuarioService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock private UsuarioService usuarioService;
    @Mock private JwtService jwtService;

    @InjectMocks
    private AuthController authController;

    @Test
    void login_CredencialesValidas_RetornaTokenYDatos() {
        UsuarioLoginDTO dto = new UsuarioLoginDTO();
        dto.setCorreo("admin@aquachile.cl");
        dto.setPassword("123456");

        Usuario u = new Usuario();
        u.setId(1L);
        u.setNombre("Admin");
        u.setCorreo("admin@aquachile.cl");
        u.setRol(RolUsuario.ADMIN);

        when(usuarioService.validarCredenciales("admin@aquachile.cl", "123456")).thenReturn(u);
        when(jwtService.generarToken(u)).thenReturn("jwt-token-123");

        ResponseEntity<AuthResponseDTO> response = authController.login(dto);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("jwt-token-123", response.getBody().getToken());
        assertEquals("Admin", response.getBody().getNombre());
    }

    @Test
    void registrarInterno_RetornaCreated() {
        UsuarioRegistroDTO dto = new UsuarioRegistroDTO();
        dto.setNombre("Psicólogo");
        dto.setCorreo("psico@aquachile.cl");

        Usuario creado = new Usuario();
        creado.setId(2L);
        creado.setNombre("Psicólogo");

        when(usuarioService.crearUsuario(dto)).thenReturn(creado);

        ResponseEntity<Usuario> response = authController.registrarInterno(dto);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertEquals(2L, response.getBody().getId());
    }
}