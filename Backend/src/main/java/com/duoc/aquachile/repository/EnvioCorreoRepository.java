package com.duoc.aquachile.repository;

import com.duoc.aquachile.model.EnvioCorreo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EnvioCorreoRepository extends JpaRepository<EnvioCorreo, Long> {
    List<EnvioCorreo> findBySolicitudIdOrderByFechaEnvioDesc(Long solicitudId);
}
