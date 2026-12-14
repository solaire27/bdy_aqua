package com.duoc.aquachile.security;

import com.duoc.aquachile.model.RolUsuario;
import com.duoc.aquachile.model.Usuario;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    @Test
    void generarToken_RetornaJwtValido() {
        JwtService jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "secretKey", "ClaveDePruebaParaTestsUnitariosConMasDe32Bytes!");

        Usuario u = new Usuario();
        u.setCorreo("admin@aquachile.cl");
        u.setRol(RolUsuario.ADMIN);

        String token = jwtService.generarToken(u);

        assertNotNull(token);
        assertEquals(3, token.split("\\.").length);
    }
}