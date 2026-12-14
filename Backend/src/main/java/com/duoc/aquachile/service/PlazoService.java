package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.CargaEvaluadorDTO;
import com.duoc.aquachile.dto.CasoPlazoDTO;
import com.duoc.aquachile.dto.PlazosResumenDTO;
import com.duoc.aquachile.model.BitacoraSolicitud;
import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.repository.BitacoraSolicitudRepository;
import com.duoc.aquachile.repository.SolicitudRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Indicadores de plazos y casos atrasados (EFT-E10) a partir de la bitácora de trazabilidad.
 *
 * <p>Regla: cada etapa abierta tiene un plazo máximo en días corridos (configurable en
 * application.properties). Una solicitud está <b>atrasada</b> si lleva en su etapa actual más días que
 * el plazo de esa etapa. "Desde cuándo está en la etapa" sale del último registro de la bitácora cuyo
 * {@code estado_nuevo} es el estado actual; si no hay (solicitudes anteriores a la bitácora) se usa
 * {@code fecha_solicitud}.</p>
 *
 * <p>El tiempo promedio por etapa se calcula con las etapas ya terminadas: la diferencia entre la fecha
 * en que la solicitud entró a una etapa y la fecha en que pasó a la siguiente.</p>
 */
@Service
public class PlazoService {

    static final List<EstadoSolicitud> ETAPAS_ABIERTAS = List.of(
            EstadoSolicitud.NUEVA_POSTULACION, EstadoSolicitud.PENDIENTE, EstadoSolicitud.EN_PROCESO);

    private final SolicitudRepository solicitudRepository;
    private final BitacoraSolicitudRepository bitacoraRepository;
    private final Map<EstadoSolicitud, Integer> plazosDias;
    private final Clock clock;

    @Autowired
    public PlazoService(SolicitudRepository solicitudRepository,
                        BitacoraSolicitudRepository bitacoraRepository,
                        @Value("${plazos.dias.nueva-postulacion:2}") int diasNuevaPostulacion,
                        @Value("${plazos.dias.pendiente:5}") int diasPendiente,
                        @Value("${plazos.dias.en-proceso:7}") int diasEnProceso) {
        this(solicitudRepository, bitacoraRepository,
                diasNuevaPostulacion, diasPendiente, diasEnProceso, Clock.systemDefaultZone());
    }

    /** Constructor para tests: permite fijar "ahora" con un Clock. */
    PlazoService(SolicitudRepository solicitudRepository,
                 BitacoraSolicitudRepository bitacoraRepository,
                 int diasNuevaPostulacion, int diasPendiente, int diasEnProceso,
                 Clock clock) {
        this.solicitudRepository = solicitudRepository;
        this.bitacoraRepository = bitacoraRepository;
        Map<EstadoSolicitud, Integer> plazos = new EnumMap<>(EstadoSolicitud.class);
        plazos.put(EstadoSolicitud.NUEVA_POSTULACION, diasNuevaPostulacion);
        plazos.put(EstadoSolicitud.PENDIENTE, diasPendiente);
        plazos.put(EstadoSolicitud.EN_PROCESO, diasEnProceso);
        this.plazosDias = Collections.unmodifiableMap(plazos);
        this.clock = clock;
    }

    /**
     * @param responsableId si no es null, solo considera las solicitudes de ese evaluador
     */
    @Transactional(readOnly = true)
    public PlazosResumenDTO calcular(Long responsableId) {
        LocalDateTime ahora = LocalDateTime.now(clock);

        List<SolicitudEvaluacion> solicitudes = solicitudRepository.findAll().stream()
                .filter(s -> responsableId == null
                        || (s.getResponsable() != null && responsableId.equals(s.getResponsable().getId())))
                .toList();

        // Una sola consulta a la bitácora, agrupada por solicitud y en orden cronológico.
        Map<Long, List<BitacoraSolicitud>> bitacoraPorSolicitud = bitacoraRepository.findAll().stream()
                .filter(b -> b.getSolicitudId() != null && b.getFechaRegistro() != null)
                .sorted(Comparator.comparing(BitacoraSolicitud::getFechaRegistro)
                        .thenComparing(b -> b.getId() == null ? 0L : b.getId()))
                .collect(Collectors.groupingBy(BitacoraSolicitud::getSolicitudId));

        Map<EstadoSolicitud, List<Double>> duracionesPorEtapa = new EnumMap<>(EstadoSolicitud.class);
        List<CasoPlazoDTO> casos = new ArrayList<>();

        for (SolicitudEvaluacion s : solicitudes) {
            List<Tramo> tramos = construirTramos(s, bitacoraPorSolicitud.getOrDefault(s.getId(), List.of()));

            // Etapas terminadas → promedio por etapa
            for (int i = 0; i + 1 < tramos.size(); i++) {
                Tramo actual = tramos.get(i);
                if (ETAPAS_ABIERTAS.contains(actual.estado())) {
                    double dias = diasEntre(actual.inicio(), tramos.get(i + 1).inicio());
                    duracionesPorEtapa.computeIfAbsent(actual.estado(), k -> new ArrayList<>()).add(dias);
                }
            }

            if (s.getEstado() != null && ETAPAS_ABIERTAS.contains(s.getEstado())) {
                casos.add(evaluarCaso(s, tramos, ahora));
            }
        }

        casos.sort(Comparator.comparingDouble(CasoPlazoDTO::getDiasAtraso).reversed()
                .thenComparing(Comparator.comparingDouble(CasoPlazoDTO::getDiasEnEtapa).reversed()));

        long totalAtrasadas = casos.stream().filter(CasoPlazoDTO::isAtrasada).count();
        double porcentaje = casos.isEmpty() ? 0.0 : redondear(totalAtrasadas * 100.0 / casos.size());

        Map<String, Integer> plazos = new LinkedHashMap<>();
        Map<String, Long> atrasadasPorEtapa = new LinkedHashMap<>();
        Map<String, Double> promedios = new LinkedHashMap<>();
        for (EstadoSolicitud etapa : ETAPAS_ABIERTAS) {
            plazos.put(etapa.name(), plazosDias.get(etapa));
            atrasadasPorEtapa.put(etapa.name(), casos.stream()
                    .filter(c -> c.isAtrasada() && etapa.name().equals(c.getEstado())).count());
            List<Double> duraciones = duracionesPorEtapa.get(etapa);
            promedios.put(etapa.name(), duraciones == null ? null
                    : redondear(duraciones.stream().mapToDouble(Double::doubleValue).average().orElse(0.0)));
        }

        return new PlazosResumenDTO(ahora, plazos, casos.size(), totalAtrasadas, porcentaje,
                atrasadasPorEtapa, promedios, cargaPorEvaluador(casos), casos);
    }

    /** Lista cronológica de (estado, desde cuándo) de una solicitud. */
    private List<Tramo> construirTramos(SolicitudEvaluacion s, List<BitacoraSolicitud> eventos) {
        List<Tramo> tramos = new ArrayList<>();
        for (BitacoraSolicitud b : eventos) {
            EstadoSolicitud nuevo = aEstado(b.getEstadoNuevo());
            if (nuevo == null) {
                continue; // ASIGNACION sin cambio de etapa o AGENDAMIENTO: no mueven la etapa
            }
            if (tramos.isEmpty()) {
                // Si la solicitud ya estaba en otra etapa antes del primer registro, ese tramo empezó en fecha_solicitud
                EstadoSolicitud anterior = aEstado(b.getEstadoAnterior());
                if (anterior != null && s.getFechaSolicitud() != null
                        && s.getFechaSolicitud().isBefore(b.getFechaRegistro())) {
                    tramos.add(new Tramo(anterior, s.getFechaSolicitud()));
                }
            } else if (tramos.get(tramos.size() - 1).estado() == nuevo) {
                continue; // registro repetido del mismo estado: el tramo sigue abierto
            }
            tramos.add(new Tramo(nuevo, b.getFechaRegistro()));
        }
        return tramos;
    }

    private CasoPlazoDTO evaluarCaso(SolicitudEvaluacion s, List<Tramo> tramos, LocalDateTime ahora) {
        LocalDateTime inicio = null;
        for (int i = tramos.size() - 1; i >= 0; i--) {
            if (tramos.get(i).estado() == s.getEstado()) {
                inicio = tramos.get(i).inicio();
                break;
            }
        }
        if (inicio == null) {
            inicio = s.getFechaSolicitud() != null ? s.getFechaSolicitud() : ahora;
        }

        int plazo = plazosDias.get(s.getEstado());
        double diasEnEtapa = diasEntre(inicio, ahora);
        double diasAtraso = redondear(Math.max(0.0, diasEnEtapa - plazo));
        Usuario responsable = s.getResponsable();

        return new CasoPlazoDTO(
                s.getId(),
                s.getCandidato() != null ? s.getCandidato().getNombre() : null,
                s.getCargo(),
                s.getEstado().name(),
                responsable != null ? responsable.getId() : null,
                responsable != null ? responsable.getNombre() : null,
                inicio,
                diasEnEtapa,
                plazo,
                diasAtraso,
                diasEnEtapa > plazo);
    }

    private List<CargaEvaluadorDTO> cargaPorEvaluador(List<CasoPlazoDTO> casos) {
        Map<Long, CargaEvaluadorDTO> carga = new LinkedHashMap<>();
        for (CasoPlazoDTO c : casos) {
            CargaEvaluadorDTO item = carga.computeIfAbsent(c.getResponsableId(), id -> new CargaEvaluadorDTO(
                    id, id == null ? "Sin asignar" : c.getResponsableNombre(), 0, 0));
            item.setAbiertas(item.getAbiertas() + 1);
            if (c.isAtrasada()) {
                item.setAtrasadas(item.getAtrasadas() + 1);
            }
        }
        List<CargaEvaluadorDTO> lista = new ArrayList<>(carga.values());
        lista.sort(Comparator.comparingLong(CargaEvaluadorDTO::getAtrasadas).reversed()
                .thenComparing(Comparator.comparingLong(CargaEvaluadorDTO::getAbiertas).reversed()));
        return lista;
    }

    private static EstadoSolicitud aEstado(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        try {
            return EstadoSolicitud.valueOf(valor);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static double diasEntre(LocalDateTime desde, LocalDateTime hasta) {
        long minutos = Duration.between(desde, hasta).toMinutes();
        return redondear(Math.max(0, minutos) / 1440.0);
    }

    private static double redondear(double valor) {
        return Math.round(valor * 10.0) / 10.0;
    }

    private record Tramo(EstadoSolicitud estado, LocalDateTime inicio) {
    }
}
