package com.duoc.aquachile.repository;

import com.duoc.aquachile.model.EstadoOferta;
import com.duoc.aquachile.model.Oferta;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.List;

public interface OfertaRepository extends JpaRepository<Oferta, Long> {

    // Portal público: solo ofertas PUBLICADAS que aún tienen cupos (EFT-E06)
    List<Oferta> findByEstadoAndCuposDisponiblesGreaterThan(EstadoOferta estado, Integer cupos);

    // Para evitar duplicados al precargar las ofertas base en DataInitializer
    boolean existsByTituloCargoIgnoreCase(String tituloCargo);

    // Dictamen "Apto": descuenta el cupo de la oferta publicada de ese cargo
    Optional<Oferta> findFirstByTituloCargoIgnoreCaseAndEstado(String tituloCargo, EstadoOferta estado);
}