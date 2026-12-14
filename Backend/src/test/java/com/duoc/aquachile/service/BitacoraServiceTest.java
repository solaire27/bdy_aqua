package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.BitacoraResponseDTO;
import com.duoc.aquachile.model.BitacoraSolicitud;
import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.TipoEventoBitacora;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.repository.BitacoraSolicitudRepository;
import com.duoc.aquachile.repository.UsuarioRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BitacoraServiceTest {

    @Mock private BitacoraSolicitudRepository bitacoraRepository;
    @Mock private UsuarioRepository usuarioRepository;

    @InjectMocks
    private BitacoraService bitacoraService;

    @AfterEach
    void limpiarSesion() {
        SecurityContextHolder.clearContext();
    }

    private void iniciarSesion(String correo) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                correo, null, List.of(new SimpleGrantedAuthority("ROLE_PSICOLOGO"))));
    }

    @Test
    void registrar_ConUsuarioAutenticado_GuardaResponsable() {
        Usuario psico = new Usuario();
        psico.setId(2L);
        psico.setNombre("Dra. Ana");
        iniciarSesion("psico@aquachile.cl");
        when(usuarioRepository.findByCorreo("psico@aquachile.cl")).thenReturn(Optional.of(psico));
        when(bitacoraRepository.save(any(BitacoraSolicitud.class))).thenAnswer(inv -> inv.getArgument(0));

        BitacoraSolicitud res = bitacoraService.registrar(10L, TipoEventoBitacora.CAMBIO_ESTADO,
                EstadoSolicitud.PENDIENTE, EstadoSolicitud.EN_PROCESO, "Kanban");

        assertEquals(10L, res.getSolicitudId());
        assertEquals(TipoEventoBitacora.CAMBIO_ESTADO, res.getTipoEvento());
        assertEquals("PENDIENTE", res.getEstadoAnterior());
        assertEquals("EN_PROCESO", res.getEstadoNuevo());
        assertEquals("Kanban", res.getObservacion());
        assertSame(psico, res.getUsuario());
    }

    @Test
    void registrar_SinSesionOAnonimo_QuedaComoSistema() {
        when(bitacoraRepository.save(any(BitacoraSolicitud.class))).thenAnswer(inv -> inv.getArgument(0));

        BitacoraSolicitud sinSesion = bitacoraService.registrar(10L, TipoEventoBitacora.CAMBIO_ESTADO,
                null, EstadoSolicitud.NUEVA_POSTULACION, "Portal");
        assertNull(sinSesion.getUsuario());
        assertNull(sinSesion.getEstadoAnterior());

        SecurityContextHolder.getContext().setAuthentication(new AnonymousAuthenticationToken(
                "key", "anonymousUser", List.of(new SimpleGrantedAuthority("ROLE_ANONYMOUS"))));
        BitacoraSolicitud anonimo = bitacoraService.registrar(10L, TipoEventoBitacora.AGENDAMIENTO, null, null, "x");
        assertNull(anonimo.getUsuario());
        verifyNoInteractions(usuarioRepository);
    }

    @Test
    void registrar_UsuarioNoExisteEnBd_QuedaNull() {
        iniciarSesion("borrado@aquachile.cl");
        when(usuarioRepository.findByCorreo("borrado@aquachile.cl")).thenReturn(Optional.empty());
        when(bitacoraRepository.save(any(BitacoraSolicitud.class))).thenAnswer(inv -> inv.getArgument(0));

        assertNull(bitacoraService.registrar(1L, TipoEventoBitacora.CIERRE, null, null, null).getUsuario());
    }

    @Test
    void listarPorSolicitud_MapeaADtoConNombreOSistema() {
        Usuario psico = new Usuario();
        psico.setId(2L);
        psico.setNombre("Dra. Ana");

        BitacoraSolicitud b1 = new BitacoraSolicitud();
        b1.setId(1L);
        b1.setTipoEvento(TipoEventoBitacora.CAMBIO_ESTADO);
        b1.setEstadoNuevo("NUEVA_POSTULACION");
        b1.setFechaRegistro(LocalDateTime.of(2026, 12, 10, 9, 0));

        BitacoraSolicitud b2 = new BitacoraSolicitud();
        b2.setId(2L);
        b2.setTipoEvento(TipoEventoBitacora.ASIGNACION);
        b2.setUsuario(psico);
        b2.setObservacion("Asignada a Dra. Ana");

        when(bitacoraRepository.findBySolicitudIdOrderByFechaRegistroAscIdAsc(10L)).thenReturn(List.of(b1, b2));

        List<BitacoraResponseDTO> res = bitacoraService.listarPorSolicitud(10L);

        assertEquals(2, res.size());
        assertEquals("Sistema", res.get(0).getNombreUsuario());
        assertNull(res.get(0).getUsuarioId());
        assertEquals("CAMBIO_ESTADO", res.get(0).getTipoEvento());
        assertEquals("Dra. Ana", res.get(1).getNombreUsuario());
        assertEquals(2L, res.get(1).getUsuarioId());
        assertEquals("Asignada a Dra. Ana", res.get(1).getObservacion());
    }
}
