package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.UsuarioRegistroDTO;
import com.duoc.aquachile.dto.UsuarioResponseDTO;
import com.duoc.aquachile.dto.UsuarioUpdateDTO;
import com.duoc.aquachile.exception.ConflictException;
import com.duoc.aquachile.model.RolUsuario;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.repository.SolicitudRepository;
import com.duoc.aquachile.repository.UsuarioRepository;
import com.duoc.aquachile.service.integration.EmailService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UsuarioServiceTest {

    @Mock private UsuarioRepository usuarioRepository;
    @Mock private SolicitudRepository solicitudRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private EmailService emailService;

    @InjectMocks
    private UsuarioService usuarioService;

    @Test
    void listarUsuarios_RetornaDTOs() {
        Usuario u = new Usuario();
        u.setId(1L);
        u.setNombre("Admin");
        u.setCorreo("admin@aquachile.cl");
        u.setRol(RolUsuario.ADMIN);

        when(usuarioRepository.findAll(any(Sort.class))).thenReturn(List.of(u));

        List<UsuarioResponseDTO> lista = usuarioService.listarUsuarios();
        assertEquals(1, lista.size());
        assertEquals("Admin", lista.get(0).getNombre());
    }

    @Test
    void crearUsuario_ExitosoYEnviaCorreo() {
        UsuarioRegistroDTO dto = new UsuarioRegistroDTO();
        dto.setNombre("Psicólogo");
        dto.setCorreo("psico@aquachile.cl");
        dto.setPassword("123456");
        dto.setRol(RolUsuario.ADMIN);
        dto.setCorreoNotificacion("personal@gmail.com");

        when(usuarioRepository.findByCorreo("psico@aquachile.cl")).thenReturn(Optional.empty());
        when(passwordEncoder.encode("123456")).thenReturn("hash123");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> inv.getArgument(0));

        Usuario creado = usuarioService.crearUsuario(dto);

        assertEquals("hash123", creado.getPassword());
        verify(emailService).enviarCredencialesNuevoUsuario(any(), any(), any(), any(), any());
    }

    @Test
    void crearUsuario_CorreoDuplicado_LanzaConflict() {
        UsuarioRegistroDTO dto = new UsuarioRegistroDTO();
        dto.setCorreo("admin@aquachile.cl");
        when(usuarioRepository.findByCorreo("admin@aquachile.cl")).thenReturn(Optional.of(new Usuario()));

        assertThrows(ConflictException.class, () -> usuarioService.crearUsuario(dto));
    }

    @Test
    void actualizarUsuario_Exitoso() {
        Usuario existente = new Usuario();
        existente.setId(1L);
        existente.setCorreo("viejo@aquachile.cl");

        UsuarioUpdateDTO dto = new UsuarioUpdateDTO();
        dto.setNombre("Nuevo Nombre");
        dto.setCorreo("nuevo@aquachile.cl");
        dto.setRol(RolUsuario.ADMIN);
        dto.setPassword("nuevaPass");

        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(usuarioRepository.findByCorreo("nuevo@aquachile.cl")).thenReturn(Optional.empty());
        when(passwordEncoder.encode("nuevaPass")).thenReturn("hashNuevo");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> inv.getArgument(0));

        UsuarioResponseDTO res = usuarioService.actualizarUsuario(1L, dto);
        assertEquals("Nuevo Nombre", res.getNombre());
    }

    @Test
    void eliminarUsuario_DesvinculaSolicitudesYValidaAutoEliminacion() {
        Usuario admin = new Usuario();
        admin.setId(1L);
        admin.setCorreo("admin@aquachile.cl");

        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(admin));
        assertThrows(ConflictException.class, () -> usuarioService.eliminarUsuario(1L, "admin@aquachile.cl"));

        SolicitudEvaluacion sol = new SolicitudEvaluacion();
        sol.setResponsable(admin);
        when(solicitudRepository.findByResponsableId(1L)).thenReturn(List.of(sol));

        usuarioService.eliminarUsuario(1L, "otro@aquachile.cl");
        assertNull(sol.getResponsable());
        verify(usuarioRepository).delete(admin);
    }

    @Test
    void validarCredenciales_ExitosoYFallido() {
        Usuario u = new Usuario();
        u.setCorreo("admin@aquachile.cl");
        u.setPassword("hash");

        when(usuarioRepository.findByCorreo("admin@aquachile.cl")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("ok", "hash")).thenReturn(true);
        when(passwordEncoder.matches("mal", "hash")).thenReturn(false);

        assertEquals(u, usuarioService.validarCredenciales("admin@aquachile.cl", "ok"));
        assertThrows(RuntimeException.class, () -> usuarioService.validarCredenciales("admin@aquachile.cl", "mal"));
    }
    @Test
    void crearUsuario_CorreoConMayusculasYEspacios_NormalizaYGuarda() {
        UsuarioRegistroDTO dto = new UsuarioRegistroDTO();
        dto.setNombre("Ana Gómez");
        dto.setCorreo("  Ana.Gomez@AquaChile.CL  ");
        dto.setPassword("123456");
        dto.setRol(RolUsuario.ADMIN);

        when(usuarioRepository.findByCorreo("ana.gomez@aquachile.cl")).thenReturn(Optional.empty());
        when(passwordEncoder.encode("123456")).thenReturn("hash123");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> inv.getArgument(0));

        Usuario creado = usuarioService.crearUsuario(dto);

        assertEquals("ana.gomez@aquachile.cl", creado.getCorreo());
        verify(usuarioRepository).save(any(Usuario.class));
    }

    @Test
    void crearUsuario_DominioExterno_LanzaBadRequest() {
        UsuarioRegistroDTO dto = new UsuarioRegistroDTO();
        dto.setNombre("Usuario Externo");
        dto.setCorreo("externo@gmail.com");
        dto.setPassword("123456");
        dto.setRol(RolUsuario.ADMIN);

        org.springframework.web.server.ResponseStatusException ex = assertThrows(
                org.springframework.web.server.ResponseStatusException.class,
                () -> usuarioService.crearUsuario(dto)
        );
        assertEquals(org.springframework.http.HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason().contains("@aquachile.cl"));
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void actualizarUsuario_DominioExterno_LanzaBadRequest() {
        Usuario existente = new Usuario();
        existente.setId(1L);
        existente.setCorreo("analista@aquachile.cl");

        UsuarioUpdateDTO dto = new UsuarioUpdateDTO();
        dto.setNombre("Analista");
        dto.setCorreo("analista@aquachile.com");
        dto.setRol(RolUsuario.ADMIN);

        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(existente));

        assertThrows(
                org.springframework.web.server.ResponseStatusException.class,
                () -> usuarioService.actualizarUsuario(1L, dto)
        );
        verify(usuarioRepository, never()).save(any());
    }
}