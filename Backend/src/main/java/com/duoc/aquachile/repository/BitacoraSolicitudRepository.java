package com.duoc.aquachile.repository;

import com.duoc.aquachile.model.BitacoraSolicitud;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BitacoraSolicitudRepository extends JpaRepository<BitacoraSolicitud, Long> {
    List<BitacoraSolicitud> findBySolicitudIdOrderByFechaRegistroAscIdAsc(Long solicitudId);
}
