package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.CargaEvaluadorDTO;
import com.duoc.aquachile.dto.CasoPlazoDTO;
import com.duoc.aquachile.dto.PlazosResumenDTO;
import com.duoc.aquachile.model.*;
import com.duoc.aquachile.repository.BitacoraSolicitudRepository;
import com.duoc.aquachile.repository.SolicitudRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.*;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlazoServiceTest {

    private static final LocalDateTime AHORA = LocalDateTime.of(2026, 12, 10, 12, 0);

    @Mock private SolicitudRepository solicitudRepository;
    @Mock private BitacoraSolicitudRepository bitacoraRepository;

    private PlazoService service;
    private Usuario psicologa;
    private long idBitacora = 1;

    @BeforeEach
    void setUp() {
        Clock fijo = Clock.fixed(AHORA.atZone(ZoneId.systemDefault()).toInstant(), ZoneId.systemDefault());
        service = new PlazoService(solicitudRepository, bitacoraRepository, 2, 5, 7, fijo);
        psicologa = new Usuario();
        psicologa.setId(10L);
        psicologa.setNombre("Dra. Soto");
        psicologa.setRol(RolUsuario.PSICOLOGO);
    }

    @Test
    void constructorSpring_usaRelojDelSistema() {
        PlazoService real = new PlazoService(solicitudRepository, bitacoraRepository, 2, 5, 7);
        when(solicitudRepository.findAll()).thenReturn(List.of());
        when(bitacoraRepository.findAll()).thenReturn(List.of());

        PlazosResumenDTO r = real.calcular(null);

        assertNotNull(r.getCalculadoEn());
        assertEquals(0, r.getTotalAbiertas());
        assertEquals(0.0, r.getPorcentajeAtrasadas());
        assertEquals(5, r.getPlazosDias().get("PENDIENTE"));
        assertNull(r.getPromedioDiasPorEtapa().get("EN_PROCESO"));
    }

    @Test
    void calcular_detectaAtrasoSegunUltimoCambioDeEtapaEnBitacora() {
        // Postuló hace 10 días; pasó a EN_PROCESO hace 8 días (plazo 7) → atrasada 1 día
        SolicitudEvaluacion s = solicitud(1L, EstadoSolicitud.EN_PROCESO, AHORA.minusDays(10), psicologa);
        List<BitacoraSolicitud> bitacora = List.of(
                evento(1L, null, "NUEVA_POSTULACION", AHORA.minusDays(10)),
                evento(1L, "NUEVA_POSTULACION", "PENDIENTE", AHORA.minusDays(9)),
                evento(1L, null, null, AHORA.minusDays(8).minusHours(1)), // ASIGNACION sin estado: se ignora
                evento(1L, "PENDIENTE", "EN_PROCESO", AHORA.minusDays(8)));
        when(solicitudRepository.findAll()).thenReturn(List.of(s));
        when(bitacoraRepository.findAll()).thenReturn(bitacora);

        PlazosResumenDTO r = service.calcular(null);

        assertEquals(1, r.getTotalAbiertas());
        assertEquals(1, r.getTotalAtrasadas());
        assertEquals(100.0, r.getPorcentajeAtrasadas());
        CasoPlazoDTO caso = r.getCasos().get(0);
        assertEquals("EN_PROCESO", caso.getEstado());
        assertEquals(AHORA.minusDays(8), caso.getInicioEtapa());
        assertEquals(8.0, caso.getDiasEnEtapa());
        assertEquals(7, caso.getPlazoDias());
        assertEquals(1.0, caso.getDiasAtraso());
        assertTrue(caso.isAtrasada());
        assertEquals("Ana Pérez", caso.getCandidatoNombre());
        assertEquals("Dra. Soto", caso.getResponsableNombre());
        assertEquals(1L, r.getAtrasadasPorEtapa().get("EN_PROCESO"));
        // Etapas terminadas: NUEVA_POSTULACION duró 1 día y PENDIENTE 1 día
        assertEquals(1.0, r.getPromedioDiasPorEtapa().get("NUEVA_POSTULACION"));
        assertEquals(1.0, r.getPromedioDiasPorEtapa().get("PENDIENTE"));
        assertNull(r.getPromedioDiasPorEtapa().get("EN_PROCESO"));
    }

    @Test
    void calcular_dentroDelPlazo_noEsAtrasada() {
        SolicitudEvaluacion s = solicitud(2L, EstadoSolicitud.PENDIENTE, AHORA.minusDays(3), psicologa);
        when(solicitudRepository.findAll()).thenReturn(List.of(s));
        when(bitacoraRepository.findAll()).thenReturn(List.of(
                evento(2L, null, "PENDIENTE", AHORA.minusDays(3))));

        PlazosResumenDTO r = service.calcular(null);

        CasoPlazoDTO caso = r.getCasos().get(0);
        assertFalse(caso.isAtrasada());
        assertEquals(0.0, caso.getDiasAtraso());
        assertEquals(0, r.getTotalAtrasadas());
    }

    @Test
    void calcular_sinBitacora_usaFechaSolicitud_yAgrupaSinAsignar() {
        // Solicitud antigua (antes de la bitácora): NUEVA_POSTULACION hace 4 días, plazo 2 → atrasada
        SolicitudEvaluacion antigua = solicitud(3L, EstadoSolicitud.NUEVA_POSTULACION, AHORA.minusDays(4), null);
        antigua.setCandidato(null);
        // Sin fecha de solicitud: se considera recién ingresada
        SolicitudEvaluacion sinFecha = solicitud(4L, EstadoSolicitud.NUEVA_POSTULACION, null, null);
        when(solicitudRepository.findAll()).thenReturn(List.of(sinFecha, antigua));
        when(bitacoraRepository.findAll()).thenReturn(List.of());

        PlazosResumenDTO r = service.calcular(null);

        assertEquals(2, r.getTotalAbiertas());
        assertEquals(1, r.getTotalAtrasadas());
        assertEquals(50.0, r.getPorcentajeAtrasadas());
        // La más atrasada primero
        assertEquals(3L, r.getCasos().get(0).getSolicitudId());
        assertNull(r.getCasos().get(0).getCandidatoNombre());
        assertEquals(2.0, r.getCasos().get(0).getDiasAtraso());
        assertEquals(AHORA, r.getCasos().get(1).getInicioEtapa());
        CargaEvaluadorDTO sinAsignar = r.getPorEvaluador().get(0);
        assertNull(sinAsignar.getResponsableId());
        assertEquals("Sin asignar", sinAsignar.getNombre());
        assertEquals(2, sinAsignar.getAbiertas());
        assertEquals(1, sinAsignar.getAtrasadas());
    }

    @Test
    void calcular_primerRegistroConEstadoAnterior_creaTramoDesdeFechaSolicitud() {
        // Solicitud creada hace 6 días; la bitácora empezó después: PENDIENTE → EN_PROCESO hace 2 días
        SolicitudEvaluacion s = solicitud(5L, EstadoSolicitud.EN_PROCESO, AHORA.minusDays(6), psicologa);
        when(solicitudRepository.findAll()).thenReturn(List.of(s));
        when(bitacoraRepository.findAll()).thenReturn(List.of(
                evento(5L, "PENDIENTE", "EN_PROCESO", AHORA.minusDays(2)),
                evento(5L, "EN_PROCESO", "EN_PROCESO", AHORA.minusDays(1)))); // repetido: no reinicia

        PlazosResumenDTO r = service.calcular(null);

        assertEquals(4.0, r.getPromedioDiasPorEtapa().get("PENDIENTE"));
        assertEquals(2.0, r.getCasos().get(0).getDiasEnEtapa());
    }

    @Test
    void calcular_finalizadas_noSonCasosPeroAportanPromedios_eIgnoraValoresInvalidos() {
        SolicitudEvaluacion fin = solicitud(6L, EstadoSolicitud.FINALIZADA, AHORA.minusDays(10), psicologa);
        SolicitudEvaluacion sinEstado = solicitud(7L, null, AHORA.minusDays(1), psicologa);
        BitacoraSolicitud sinFecha = evento(6L, null, "PENDIENTE", null);
        BitacoraSolicitud sinSolicitud = evento(null, null, "PENDIENTE", AHORA);
        List<BitacoraSolicitud> bitacora = new ArrayList<>(List.of(
                evento(6L, null, "PENDIENTE", AHORA.minusDays(10)),
                evento(6L, "PENDIENTE", "EN_PROCESO", AHORA.minusDays(7)),
                evento(6L, "EN_PROCESO", "ESTADO_RARO", AHORA.minusDays(6)), // valor desconocido: se ignora
                evento(6L, "EN_PROCESO", " ", AHORA.minusDays(5)),
                evento(6L, "EN_PROCESO", "FINALIZADA", AHORA.minusDays(4)),
                sinFecha, sinSolicitud));
        bitacora.get(1).setId(null);
        when(solicitudRepository.findAll()).thenReturn(List.of(fin, sinEstado));
        when(bitacoraRepository.findAll()).thenReturn(bitacora);

        PlazosResumenDTO r = service.calcular(null);

        assertEquals(0, r.getTotalAbiertas());
        assertTrue(r.getCasos().isEmpty());
        assertEquals(3.0, r.getPromedioDiasPorEtapa().get("PENDIENTE"));
        assertEquals(3.0, r.getPromedioDiasPorEtapa().get("EN_PROCESO"));
    }

    @Test
    void calcular_filtraPorResponsable_yOrdenaCargaPorAtrasadas() {
        Usuario otro = new Usuario();
        otro.setId(20L);
        otro.setNombre("Ps. Rojas");
        SolicitudEvaluacion deSoto = solicitud(8L, EstadoSolicitud.PENDIENTE, AHORA.minusDays(1), psicologa);
        SolicitudEvaluacion deRojas = solicitud(9L, EstadoSolicitud.PENDIENTE, AHORA.minusDays(9), otro);
        SolicitudEvaluacion deRojas2 = solicitud(11L, EstadoSolicitud.EN_PROCESO, AHORA.minusDays(1), otro);
        SolicitudEvaluacion sinResponsable = solicitud(12L, EstadoSolicitud.PENDIENTE, AHORA.minusDays(1), null);
        when(solicitudRepository.findAll()).thenReturn(List.of(deSoto, deRojas, deRojas2, sinResponsable));
        when(bitacoraRepository.findAll()).thenReturn(List.of());

        PlazosResumenDTO todos = service.calcular(null);
        assertEquals(3, todos.getPorEvaluador().size());
        assertEquals("Ps. Rojas", todos.getPorEvaluador().get(0).getNombre());
        assertEquals(1, todos.getPorEvaluador().get(0).getAtrasadas());

        PlazosResumenDTO soloSoto = service.calcular(10L);
        assertEquals(1, soloSoto.getTotalAbiertas());
        assertEquals(8L, soloSoto.getCasos().get(0).getSolicitudId());
    }

    // ---------------------------------------------------------------- helpers

    private SolicitudEvaluacion solicitud(Long id, EstadoSolicitud estado, LocalDateTime fecha, Usuario responsable) {
        Candidato c = new Candidato();
        c.setNombre("Ana Pérez");
        SolicitudEvaluacion s = new SolicitudEvaluacion();
        s.setId(id);
        s.setEstado(estado);
        s.setFechaSolicitud(fecha);
        s.setResponsable(responsable);
        s.setCandidato(c);
        s.setCargo("Operario de Planta");
        return s;
    }

    private BitacoraSolicitud evento(Long solicitudId, String anterior, String nuevo, LocalDateTime fecha) {
        BitacoraSolicitud b = new BitacoraSolicitud();
        b.setId(idBitacora++);
        b.setSolicitudId(solicitudId);
        b.setTipoEvento(TipoEventoBitacora.CAMBIO_ESTADO);
        b.setEstadoAnterior(anterior);
        b.setEstadoNuevo(nuevo);
        b.setFechaRegistro(fecha);
        return b;
    }
}
