package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.BitacoraResponseDTO;
import com.duoc.aquachile.model.BitacoraSolicitud;
import com.duoc.aquachile.model.TipoEventoBitacora;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.repository.BitacoraSolicitudRepository;
import com.duoc.aquachile.repository.UsuarioRepository;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Registra la bitácora de trazabilidad (EFT-E10). Corre dentro de la misma transacción que el cambio
 * que registra: si el cambio se revierte, su registro de bitácora también.
 */
@Service
public class BitacoraService {

    private final BitacoraSolicitudRepository bitacoraRepository;
    private final UsuarioRepository usuarioRepository;

    public BitacoraService(BitacoraSolicitudRepository bitacoraRepository, UsuarioRepository usuarioRepository) {
        this.bitacoraRepository = bitacoraRepository;
        this.usuarioRepository = usuarioRepository;
    }

    /**
     * Guarda un evento. El responsable es el usuario autenticado (correo del JWT);
     * si no hay sesión (postulación desde el portal público) queda null = "Sistema".
     */
    public BitacoraSolicitud registrar(Long solicitudId,
                                       TipoEventoBitacora tipo,
                                       Enum<?> estadoAnterior,
                                       Enum<?> estadoNuevo,
                                       String observacion) {
        BitacoraSolicitud registro = new BitacoraSolicitud();
        registro.setSolicitudId(solicitudId);
        registro.setTipoEvento(tipo);
        registro.setEstadoAnterior(estadoAnterior != null ? estadoAnterior.name() : null);
        registro.setEstadoNuevo(estadoNuevo != null ? estadoNuevo.name() : null);
        registro.setObservacion(observacion);
        registro.setUsuario(usuarioActual());
        return bitacoraRepository.save(registro);
    }

    public List<BitacoraResponseDTO> listarPorSolicitud(Long solicitudId) {
        return bitacoraRepository.findBySolicitudIdOrderByFechaRegistroAscIdAsc(solicitudId).stream()
                .map(b -> new BitacoraResponseDTO(
                        b.getId(),
                        b.getTipoEvento() != null ? b.getTipoEvento().name() : null,
                        b.getEstadoAnterior(),
                        b.getEstadoNuevo(),
                        b.getObservacion(),
                        b.getFechaRegistro(),
                        b.getUsuario() != null ? b.getUsuario().getId() : null,
                        b.getUsuario() != null ? b.getUsuario().getNombre() : "Sistema"))
                .toList();
    }

    private Usuario usuarioActual() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken
                || auth.getName() == null) {
            return null;
        }
        return usuarioRepository.findByCorreo(auth.getName()).orElse(null);
    }
}
