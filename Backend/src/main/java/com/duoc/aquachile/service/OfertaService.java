package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.OfertaRequestDTO;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.model.EstadoOferta;
import com.duoc.aquachile.model.Oferta;
import com.duoc.aquachile.repository.OfertaRepository;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Gestión de ofertas con estados BORRADOR / PUBLICADA / CERRADA (EFT-E06).
 *
 * Reglas:
 * - Solo se puede PUBLICAR una oferta con cupos > 0.
 * - Si los cupos quedan en 0 (al editar o por un dictamen "Apto"), la oferta pasa a CERRADA.
 * - El portal público solo muestra PUBLICADA con cupos > 0.
 */
@Service
public class OfertaService {

    private final OfertaRepository ofertaRepository;

    public OfertaService(OfertaRepository ofertaRepository) {
        this.ofertaRepository = ofertaRepository;
    }

    public Oferta crearOferta(OfertaRequestDTO dto) {
        Oferta oferta = new Oferta();
        mapearCampos(oferta, dto);
        // Sin estado explícito se publica directo, como hacía el front antes del Borrador
        EstadoOferta inicial = dto.getEstado() != null ? dto.getEstado() : EstadoOferta.PUBLICADA;
        aplicarEstado(oferta, inicial);
        return ofertaRepository.save(oferta);
    }

    // Para el Dashboard del Admin (ve todo: borradores, publicadas y cerradas)
    public List<Oferta> obtenerTodas() {
        return ofertaRepository.findAll();
    }

    // Para el portal público: solo PUBLICADA y con cupos disponibles
    public List<Oferta> obtenerPublicadas() {
        return ofertaRepository.findByEstadoAndCuposDisponiblesGreaterThan(EstadoOferta.PUBLICADA, 0);
    }

    public Oferta actualizarOferta(Long id, OfertaRequestDTO dto) {
        Oferta oferta = buscar(id);
        mapearCampos(oferta, dto);
        aplicarEstado(oferta, dto.getEstado() != null ? dto.getEstado() : oferta.getEstado());
        return ofertaRepository.save(oferta);
    }

    /** Publicar, despublicar (volver a borrador), cerrar o reabrir una oferta sin borrarla. */
    public Oferta cambiarEstado(Long id, EstadoOferta nuevoEstado) {
        if (nuevoEstado == null) {
            throw new IllegalArgumentException("Debes indicar el estado: BORRADOR, PUBLICADA o CERRADA.");
        }
        Oferta oferta = buscar(id);
        aplicarEstado(oferta, nuevoEstado);
        return ofertaRepository.save(oferta);
    }

    public void eliminarOferta(Long id) {
        ofertaRepository.delete(buscar(id));
    }

    private Oferta buscar(Long id) {
        return ofertaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Oferta no encontrada con ID: " + id));
    }

    /**
     * Aplica el estado pedido respetando las reglas de cupos:
     * - Sin cupos, una oferta no puede quedar PUBLICADA: si se pide publicar es un error (400);
     *   si ya estaba publicada y se le bajaron los cupos a 0, se cierra sola.
     */
    private void aplicarEstado(Oferta oferta, EstadoOferta solicitado) {
        boolean sinCupos = oferta.getCuposDisponibles() == null || oferta.getCuposDisponibles() <= 0;
        if (solicitado == EstadoOferta.PUBLICADA && sinCupos) {
            if (oferta.getEstado() == EstadoOferta.PUBLICADA) {
                oferta.setEstado(EstadoOferta.CERRADA);
                return;
            }
            throw new IllegalArgumentException("No se puede publicar una oferta sin cupos disponibles.");
        }
        oferta.setEstado(solicitado);
    }

    private void mapearCampos(Oferta oferta, OfertaRequestDTO dto) {
        oferta.setTituloCargo(dto.getTituloCargo());
        oferta.setFamiliaCargo(dto.getFamiliaCargo());
        oferta.setUbicacion(dto.getUbicacion());
        oferta.setModalidad(dto.getModalidad());
        oferta.setDescripcion(dto.getDescripcion());
        oferta.setFuncionesPrincipales(dto.getFuncionesPrincipales());
        oferta.setRequisitos(dto.getRequisitos());
        oferta.setBeneficios(dto.getBeneficios());
        oferta.setRangoSalarial(dto.getRangoSalarial());
        oferta.setCuposDisponibles(dto.getCuposDisponibles());
    }
}
