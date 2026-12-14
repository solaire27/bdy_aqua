package com.duoc.aquachile.security;

import com.duoc.aquachile.model.RolUsuario;
import com.duoc.aquachile.model.Usuario;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class JwtFilterTest {

    private static final String TEST_SECRET = "ClaveDePruebaParaTestsUnitariosConMasDe32Bytes!";

    @AfterEach
    void limpiarContexto() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void doFilterInternal_TokenValido_AutenticaEnContexto() throws Exception {
        JwtService jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "secretKey", TEST_SECRET);

        Usuario u = new Usuario();
        u.setCorreo("psico@aquachile.cl");
        u.setRol(RolUsuario.PSICOLOGO);
        String token = jwtService.generarToken(u);

        JwtFilter filter = new JwtFilter();
        ReflectionTestUtils.setField(filter, "secretKey", TEST_SECRET);

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilterInternal(request, response, chain);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        assertNotNull(auth);
        assertEquals("psico@aquachile.cl", auth.getName());
        assertTrue(auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_PSICOLOGO")));
        verify(chain).doFilter(request, response);
    }

    @Test
    void doFilterInternal_TokenInvalido_LimpiaContextoYContinua() throws Exception {
        JwtFilter filter = new JwtFilter();
        ReflectionTestUtils.setField(filter, "secretKey", TEST_SECRET);

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer token.falso.manipulado");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilterInternal(request, response, chain);

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verify(chain).doFilter(request, response);
    }

    @Test
    void doFilterInternal_SinHeaderAuthorization_ContinuaSinAutenticar() throws Exception {
        JwtFilter filter = new JwtFilter();
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilterInternal(request, response, chain);

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verify(chain).doFilter(request, response);
    }
}