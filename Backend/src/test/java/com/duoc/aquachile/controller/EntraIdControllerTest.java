package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.AuthResponseDTO;
import com.duoc.aquachile.dto.EntraIdAuthorizeRequestDTO;
import com.duoc.aquachile.dto.EntraIdCallbackRequestDTO;
import com.duoc.aquachile.dto.EntraIdTokenResponseDTO;
import com.duoc.aquachile.model.RolUsuario;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.security.JwtService;
import com.duoc.aquachile.service.EntraIdSimuladoService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EntraIdControllerTest {

    @Mock private EntraIdSimuladoService entraIdService;
    @Mock private JwtService jwtService;
    @InjectMocks private EntraIdController controller;

    @Test
    void config_authorize_y_callback() {
        when(entraIdService.configuracion()).thenReturn(Map.of("habilitado", true));
        assertEquals(true, controller.config().getBody().get("habilitado"));

        EntraIdAuthorizeRequestDTO req = new EntraIdAuthorizeRequestDTO();
        req.setCorreo("ana@aquachile.cl");
        req.setPassword("x");
        req.setNonce("n");
        EntraIdTokenResponseDTO tok = new EntraIdTokenResponseDTO("id.tok.en", "id_token", 300, "P");
        when(entraIdService.autorizar("ana@aquachile.cl", "x", "n")).thenReturn(tok);
        assertSame(tok, controller.autorizar(req).getBody());

        Usuario u = new Usuario();
        u.setId(4L);
        u.setNombre("Ana");
        u.setCorreo("ana@aquachile.cl");
        u.setRol(RolUsuario.ANALISTA);
        EntraIdCallbackRequestDTO cb = new EntraIdCallbackRequestDTO();
        cb.setIdToken("id.tok.en");
        cb.setNonce("n");
        when(entraIdService.canjear("id.tok.en", "n")).thenReturn(u);
        when(jwtService.generarToken(u)).thenReturn("jwt-portal");

        AuthResponseDTO auth = controller.callback(cb).getBody();
        assertEquals("jwt-portal", auth.getToken());
        assertEquals(RolUsuario.ANALISTA, auth.getRol());
        assertEquals("ana@aquachile.cl", auth.getCorreo());
    }
}
