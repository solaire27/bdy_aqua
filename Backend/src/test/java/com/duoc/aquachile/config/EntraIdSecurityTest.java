package com.duoc.aquachile.config;

import com.duoc.aquachile.controller.EntraIdController;
import com.duoc.aquachile.dto.EntraIdTokenResponseDTO;
import com.duoc.aquachile.repository.UsuarioRepository;
import com.duoc.aquachile.security.JwtFilter;
import com.duoc.aquachile.security.JwtService;
import com.duoc.aquachile.service.EntraIdSimuladoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Los endpoints de Entra ID son públicos (sin JWT), validan el body y respetan los códigos HTTP.
 */
@WebMvcTest(controllers = EntraIdController.class)
@Import({SecurityConfig.class, CorsConfig.class, JwtFilter.class})
@TestPropertySource(properties = "jwt.secret=clave-de-prueba-solo-para-tests-0123456789abcdef")
class EntraIdSecurityTest {

    @Autowired private MockMvc mockMvc;
    @MockBean private EntraIdSimuladoService entraIdService;
    @MockBean private JwtService jwtService;
    @MockBean private UsuarioRepository usuarioRepository;

    @Test
    void sinToken_puedeIniciarElFlujo() throws Exception {
        when(entraIdService.configuracion()).thenReturn(Map.of("habilitado", true));
        when(entraIdService.autorizar(any(), any(), any()))
                .thenReturn(new EntraIdTokenResponseDTO("a.b.c", "id_token", 300, "P"));

        mockMvc.perform(get("/api/auth/entra-id/config")).andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/entra-id/simulado/authorize").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"ana@aquachile.cl\",\"password\":\"x\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idToken").value("a.b.c"));
    }

    @Test
    void bodyInvalido_400_yTokenInvalido_401() throws Exception {
        mockMvc.perform(post("/api/auth/entra-id/simulado/authorize").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"no-es-correo\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest());

        when(entraIdService.canjear("malo", null))
                .thenThrow(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "id_token inválido"));
        mockMvc.perform(post("/api/auth/entra-id/callback").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\":\"malo\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("id_token inválido"));
    }
}
