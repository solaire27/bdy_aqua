package com.duoc.aquachile.repository;

import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SolicitudRepository extends JpaRepository<SolicitudEvaluacion, Long> {
    List<SolicitudEvaluacion> findByEstado(EstadoSolicitud estado);

    boolean existsByCandidatoIdAndCargoIgnoreCase(Long candidatoId, String cargo);

    boolean existsByCandidatoId(Long candidatoId);

    Optional<SolicitudEvaluacion> findFirstByCandidatoNombreIgnoreCaseAndCandidatoCorreoIgnoreCaseOrderByFechaSolicitudDesc(
            String nombre, String correo);

    Optional<SolicitudEvaluacion> findFirstByCandidatoRutIgnoreCaseAndCandidatoCorreoIgnoreCaseOrderByFechaSolicitudDesc(
            String rut, String correo);

    List<SolicitudEvaluacion> findByCandidatoCorreoIgnoreCaseOrderByFechaSolicitudDesc(String correo);

    List<SolicitudEvaluacion> findByResponsableId(Long responsableId);

    List<SolicitudEvaluacion> findByCandidatoNombreContainingIgnoreCaseOrderByFechaSolicitudDesc(String nombre);
}