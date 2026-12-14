package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.EntraIdTokenResponseDTO;
import com.duoc.aquachile.model.RolUsuario;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EntraIdSimuladoServiceTest {

    private static final Instant AHORA = Instant.parse("2026-12-10T21:00:00Z");

    @Mock private UsuarioService usuarioService;
    @Mock private UsuarioRepository usuarioRepository;

    private EntraIdSimuladoService service;
    private Usuario ana;

    @BeforeEach
    void setUp() {
        service = new EntraIdSimuladoService(usuarioService, usuarioRepository, true,
                "tenant-test", "cliente-test", Clock.fixed(AHORA, ZoneOffset.UTC));
        ana = new Usuario();
        ana.setId(4L);
        ana.setNombre("Ana Soto");
        ana.setCorreo("ana.soto@aquachile.cl");
        ana.setRol(RolUsuario.PSICOLOGO);
    }

    private String payload(String jwt) {
        return new String(Base64.getUrlDecoder().decode(jwt.split("\\.")[1]), StandardCharsets.UTF_8);
    }

    @Test
    void flujoCompleto_autorizarYCanjear() {
        when(usuarioService.validarCredenciales("ana.soto@aquachile.cl", "clave")).thenReturn(ana);
        when(usuarioRepository.findByCorreo("ana.soto@aquachile.cl")).thenReturn(Optional.of(ana));

        EntraIdTokenResponseDTO resp = service.autorizar("  Ana.Soto@AquaChile.cl ", "clave", "n-123");

        assertEquals("id_token", resp.getTokenType());
        assertEquals(300, resp.getExpiresIn());
        assertEquals(EntraIdSimuladoService.PROVEEDOR, resp.getProveedor());
        String claims = payload(resp.getIdToken());
        assertTrue(claims.contains("\"iss\":\"https://login.microsoftonline.com/tenant-test/v2.0\""));
        assertTrue(claims.contains("\"aud\":\"cliente-test\""));
        assertTrue(claims.contains("\"preferred_username\":\"ana.soto@aquachile.cl\""));
        assertTrue(claims.contains("\"nonce\":\"n-123\""));
        assertTrue(claims.contains("\"oid\""));

        assertSame(ana, service.canjear(resp.getIdToken(), "n-123"));
        assertSame(ana, service.canjear(resp.getIdToken(), null));
    }

    @Test
    void autorizar_sinNonce_noLoIncluye() {
        when(usuarioService.validarCredenciales(anyString(), anyString())).thenReturn(ana);
        assertFalse(payload(service.autorizar("ana.soto@aquachile.cl", "clave", " ").getIdToken()).contains("nonce"));
    }

    @Test
    void autorizar_dominioNoCorporativo_400_sinValidarClave() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.autorizar("ana@gmail.com", "clave", null));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertThrows(ResponseStatusException.class, () -> service.autorizar("@aquachile.cl", "clave", null));
        assertThrows(ResponseStatusException.class, () -> service.autorizar(null, "clave", null));
        verifyNoInteractions(usuarioService);
    }

    @Test
    void autorizar_claveIncorrecta_propaga401() {
        when(usuarioService.validarCredenciales(anyString(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas"));
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.autorizar("ana.soto@aquachile.cl", "mal", null));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatusCode());
    }

    @Test
    void canjear_tokenAdulterado_vencido_oDeOtroEmisor_401() {
        when(usuarioService.validarCredenciales(anyString(), anyString())).thenReturn(ana);
        String token = service.autorizar("ana.soto@aquachile.cl", "clave", null).getIdToken();

        // Firma alterada
        String adulterado = token.substring(0, token.length() - 3) + "abc";
        assertEquals(HttpStatus.UNAUTHORIZED,
                assertThrows(ResponseStatusException.class, () -> service.canjear(adulterado, null)).getStatusCode());

        // Basura
        assertThrows(ResponseStatusException.class, () -> service.canjear("no-es-un-jwt", null));

        // Vencido: el mismo servicio 10 minutos después
        EntraIdSimuladoService despues = new EntraIdSimuladoService(usuarioService, usuarioRepository, true,
                "tenant-test", "cliente-test", Clock.fixed(AHORA.plus(Duration.ofMinutes(10)), ZoneOffset.UTC));
        assertThrows(ResponseStatusException.class, () -> despues.canjear(token, null));

        // Firmado por otro "proveedor" (otra clave privada, mismos emisor y audiencia)
        EntraIdSimuladoService otroProveedor = new EntraIdSimuladoService(usuarioService, usuarioRepository, true,
                "tenant-test", "cliente-test", Clock.fixed(AHORA, ZoneOffset.UTC));
        String ajeno = otroProveedor.autorizar("ana.soto@aquachile.cl", "clave", null).getIdToken();
        assertThrows(ResponseStatusException.class, () -> service.canjear(ajeno, null));
    }

    @Test
    void canjear_nonceDistinto_401() {
        when(usuarioService.validarCredenciales(anyString(), anyString())).thenReturn(ana);
        String token = service.autorizar("ana.soto@aquachile.cl", "clave", "n-1").getIdToken();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.canjear(token, "n-2"));
        assertTrue(ex.getReason().contains("nonce"));
    }

    @Test
    void canjear_cuentaNoRegistradaEnElPortal_403() {
        when(usuarioService.validarCredenciales(anyString(), anyString())).thenReturn(ana);
        when(usuarioRepository.findByCorreo("ana.soto@aquachile.cl")).thenReturn(Optional.empty());
        String token = service.autorizar("ana.soto@aquachile.cl", "clave", null).getIdToken();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.canjear(token, null));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void deshabilitado_404_yConfigLoInforma() {
        EntraIdSimuladoService apagado = new EntraIdSimuladoService(usuarioService, usuarioRepository, false, "t", "c");

        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> apagado.autorizar("ana.soto@aquachile.cl", "x", null)).getStatusCode());
        assertThrows(ResponseStatusException.class, () -> apagado.canjear("x", null));

        Map<String, Object> cfg = apagado.configuracion();
        assertEquals(false, cfg.get("habilitado"));
        assertEquals(true, cfg.get("simulado"));
        assertEquals("@aquachile.cl", cfg.get("dominioPermitido"));
        assertEquals("https://login.microsoftonline.com/t/v2.0", cfg.get("authority"));
    }
}
