package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.UsuarioRegistroDTO;
import com.duoc.aquachile.dto.UsuarioResponseDTO;
import com.duoc.aquachile.dto.UsuarioUpdateDTO;
import com.duoc.aquachile.model.RolUsuario;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.service.UsuarioService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UsuarioControllerTest {

    @Mock private UsuarioService usuarioService;

    @InjectMocks
    private UsuarioController usuarioController;

    @Test
    void endpointsUsuarios_Exitosos() {
        Usuario u = new Usuario();
        u.setId(1L);
        u.setNombre("Admin");
        u.setCorreo("admin@aquachile.cl");
        u.setRol(RolUsuario.ADMIN);

        UsuarioRegistroDTO regDto = new UsuarioRegistroDTO();
        UsuarioUpdateDTO updDto = new UsuarioUpdateDTO();

        when(usuarioService.listarUsuarios()).thenReturn(List.of(UsuarioResponseDTO.fromEntity(u)));
        when(usuarioService.crearUsuario(regDto)).thenReturn(u);
        when(usuarioService.actualizarUsuario(1L, updDto)).thenReturn(UsuarioResponseDTO.fromEntity(u));

        assertEquals(1, usuarioController.listarUsuarios().getBody().size());
        assertEquals(HttpStatus.CREATED, usuarioController.crearUsuario(regDto).getStatusCode());
        assertEquals(HttpStatus.OK, usuarioController.actualizarUsuario(1L, updDto).getStatusCode());

        var auth = new UsernamePasswordAuthenticationToken("admin@aquachile.cl", null);
        assertEquals(HttpStatus.NO_CONTENT, usuarioController.eliminarUsuario(1L, auth).getStatusCode());
        verify(usuarioService).eliminarUsuario(1L, "admin@aquachile.cl");
    }
}