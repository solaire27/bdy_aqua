package com.duoc.aquachile.repository;

import com.duoc.aquachile.model.Reserva;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ReservaRepository extends JpaRepository<Reserva, Long> {
    Optional<Reserva> findBySolicitudId(Long solicitudId);
}