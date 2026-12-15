package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.CandidatoRequestDTO;
import com.duoc.aquachile.dto.EntrevistaRequestDTO;
import com.duoc.aquachile.dto.SolicitudEstadoUpdateDTO;
import com.duoc.aquachile.dto.SolicitudRequestDTO;
import com.duoc.aquachile.exception.ConflictException;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.model.Candidato;
import com.duoc.aquachile.model.EstadoSolicitud;
import com.duoc.aquachile.model.RolUsuario;
import com.duoc.aquachile.model.TipoEventoBitacora;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.repository.CandidatoRepository;
import com.duoc.aquachile.repository.SolicitudRepository;
import com.duoc.aquachile.repository.UsuarioRepository;
import com.duoc.aquachile.service.integration.AiService;
import com.duoc.aquachile.service.integration.EmailService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.duoc.aquachile.model.EstadoReserva;
import com.duoc.aquachile.model.Reserva;
import com.duoc.aquachile.repository.ReservaRepository;
import com.duoc.aquachile.service.integration.GoogleCalendarService;
import com.duoc.aquachile.service.integration.GoogleCalendarService.DatosEvento;
import com.duoc.aquachile.service.integration.GoogleCalendarService.EventoCalendar;
import java.util.ArrayList;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;

@Service
public class SolicitudService {

    private final SolicitudRepository solicitudRepository;
    private final CandidatoService candidatoService;
    private final CandidatoRepository candidatoRepository;
    private final UsuarioRepository usuarioRepository;
    private final AiService aiService;
    private final EmailService emailService;
    private final ReservaRepository reservaRepository;
    private final GoogleCalendarService googleCalendarService;
    private final BitacoraService bitacoraService;
    private final CompetenciasIaService competenciasIaService;

    private static final DateTimeFormatter FMT_FECHA_HORA = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    public SolicitudService(
            SolicitudRepository solicitudRepository,
            CandidatoService candidatoService,
            CandidatoRepository candidatoRepository,
            UsuarioRepository usuarioRepository,
            AiService aiService,
            EmailService emailService,
            ReservaRepository reservaRepository,
            GoogleCalendarService googleCalendarService,
            BitacoraService bitacoraService,
            CompetenciasIaService competenciasIaService) {
        this.solicitudRepository = solicitudRepository;
        this.candidatoService = candidatoService;
        this.candidatoRepository = candidatoRepository;
        this.usuarioRepository = usuarioRepository;
        this.aiService = aiService;
        this.emailService = emailService;
        this.reservaRepository = reservaRepository;
        this.googleCalendarService = googleCalendarService;
        this.bitacoraService = bitacoraService;
        this.competenciasIaService = competenciasIaService;
    }

    @Transactional
    public SolicitudEvaluacion agendarEntrevista(Long id, EntrevistaRequestDTO dto) {
        SolicitudEvaluacion solicitud = obtenerPorId(id);

        if (solicitud.getEstado() == EstadoSolicitud.FINALIZADA) {
            throw new ConflictException("No se puede agendar entrevista para una postulación ya finalizada.");
        }

        boolean esReprogramacion = solicitud.getFechaEntrevista() != null;
        EstadoSolicitud estadoAnterior = solicitud.getEstado();
        Usuario responsableAnterior = solicitud.getResponsable();

        solicitud.setFechaEntrevista(dto.getFechaHora());
        solicitud.setDuracionEntrevistaMinutos(
                dto.getDuracionMinutos() != null && dto.getDuracionMinutos() > 0 ? dto.getDuracionMinutos() : 45
        );
        solicitud.setModalidadEntrevista(
                dto.getModalidad() != null && !dto.getModalidad().isBlank() ? dto.getModalidad().trim() : "Online (Google Meet)"
        );
        solicitud.setNotasEntrevista(dto.getNotas() != null ? dto.getNotas().trim() : null);

        if (dto.getResponsableId() != null) {
            Usuario responsable = usuarioRepository.findById(dto.getResponsableId())
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario responsable no encontrado con ID: " + dto.getResponsableId()));
            solicitud.setResponsable(responsable);
        }

        if (Boolean.TRUE.equals(dto.getMoverAEnProceso())) {
            solicitud.setEstado(EstadoSolicitud.EN_PROCESO);
        }

        solicitud = solicitudRepository.save(solicitud);
        Reserva reserva = sincronizarReservaCalendar(solicitud);
        solicitud.setReserva(reserva);
        String meetUrl = reserva.getUrlMeet();

        registrarAsignacionSiCambio(solicitud, responsableAnterior);
        if (estadoAnterior != solicitud.getEstado()) {
            bitacoraService.registrar(solicitud.getId(), TipoEventoBitacora.CAMBIO_ESTADO,
                    estadoAnterior, solicitud.getEstado(), "Movida a En proceso al agendar la entrevista");
        }
        bitacoraService.registrar(solicitud.getId(), TipoEventoBitacora.AGENDAMIENTO, null, null,
                (esReprogramacion ? "Entrevista reprogramada para " : "Entrevista agendada para ")
                        + solicitud.getFechaEntrevista().format(FMT_FECHA_HORA)
                        + " · Reserva " + reserva.getEstado()
                        + (meetUrl != null ? " · Meet: " + meetUrl : ""));

        if (solicitud.getCandidato() != null
                && solicitud.getCandidato().getCorreo() != null
                && !solicitud.getCandidato().getCorreo().isBlank()) {
            String correo = solicitud.getCandidato().getCorreo();
            String nombre = solicitud.getCandidato().getNombre();
            String cargo = solicitud.getCargo();
            String familia = solicitud.getFamiliaCargo();
            Long solicitudId = solicitud.getId();
            LocalDateTime fechaHora = solicitud.getFechaEntrevista();
            Integer duracion = solicitud.getDuracionEntrevistaMinutos();
            String modalidad = solicitud.getModalidadEntrevista();
            String notas = solicitud.getNotasEntrevista();
            String nombrePsicologo = solicitud.getResponsable() != null ? solicitud.getResponsable().getNombre() : null;
            String correoPsicologo = solicitud.getResponsable() != null ? solicitud.getResponsable().getCorreo() : null;

            DespuesDelCommit.ejecutar(() ->
                    emailService.enviarInvitacionEntrevista(
                            correo, nombre, cargo, familia, solicitudId,
                            fechaHora, duracion, modalidad, notas,
                            esReprogramacion, nombrePsicologo, correoPsicologo, meetUrl
                    )
            );
        }

        boolean sinAnalisisValido = solicitud.getRecomendacionIa() == null
                || solicitud.getRecomendacionIa().startsWith("Error")
                || solicitud.getRecomendacionIa().contains("No se recibió respuesta válida");

        if (solicitud.getEstado() == EstadoSolicitud.EN_PROCESO && sinAnalisisValido) {
            dispararAnalisisSiCorresponde(solicitud);
        }

        return solicitud;
    }
    /**
     * Crea (o, si ya existe, actualiza) el evento de Google Calendar con sala Meet y lo persiste en `reserva`.
     * Si Google falla o no está configurado, no se interrumpe el agendamiento: la reserva queda en
     * ERROR_CALENDAR (conservando el evento/Meet previo si existía) y el correo sale solo con el .ics.
     */
    private Reserva sincronizarReservaCalendar(SolicitudEvaluacion solicitud) {
        Reserva reserva = reservaRepository.findBySolicitudId(solicitud.getId()).orElseGet(Reserva::new);
        boolean eventoExistente = reserva.getEventoGoogleId() != null && !reserva.getEventoGoogleId().isBlank();

        reserva.setSolicitud(solicitud);
        reserva.setFechaEntrevista(solicitud.getFechaEntrevista());
        reserva.setDuracionMinutos(solicitud.getDuracionEntrevistaMinutos());

        try {
            if (!googleCalendarService.estaConfigurado()) {
                throw new GoogleCalendarService.CalendarException("Credenciales OAuth de Google Calendar no configuradas");
            }
            DatosEvento datos = construirDatosEvento(solicitud);
            EventoCalendar evento = eventoExistente
                    ? googleCalendarService.actualizarEvento(reserva.getEventoGoogleId(), datos)
                    : googleCalendarService.crearEvento(datos);

            reserva.setEventoGoogleId(evento.eventoId());
            if (evento.meetUrl() != null && !evento.meetUrl().isBlank()) {
                reserva.setUrlMeet(evento.meetUrl());
            }
            reserva.setEstado(eventoExistente ? EstadoReserva.REPROGRAMADA : EstadoReserva.AGENDADA);
        } catch (RuntimeException ex) {
            System.err.println("Google Calendar no disponible para SOL-" + solicitud.getId()
                    + ": " + ex.getMessage() + ". Se envía solo el archivo .ics.");
            reserva.setEstado(EstadoReserva.ERROR_CALENDAR);
        }
        return reservaRepository.save(reserva);
    }

    private DatosEvento construirDatosEvento(SolicitudEvaluacion solicitud) {
        String nombre = solicitud.getCandidato() != null ? solicitud.getCandidato().getNombre() : "Candidato";
        List<String> invitados = new ArrayList<>();
        if (solicitud.getCandidato() != null && solicitud.getCandidato().getCorreo() != null) {
            invitados.add(solicitud.getCandidato().getCorreo());
        }
        if (solicitud.getResponsable() != null && solicitud.getResponsable().getCorreo() != null) {
            invitados.add(solicitud.getResponsable().getCorreo());
        }
        String descripcion = "Entrevista psicolaboral AquaChile"
                + "\nCandidato: " + nombre
                + "\nCargo: " + solicitud.getCargo() + " (" + solicitud.getFamiliaCargo() + ")"
                + "\nSolicitud: #SOL-" + solicitud.getId()
                + (solicitud.getNotasEntrevista() != null && !solicitud.getNotasEntrevista().isBlank()
                ? "\nNotas: " + solicitud.getNotasEntrevista() : "");
        int duracion = solicitud.getDuracionEntrevistaMinutos() != null ? solicitud.getDuracionEntrevistaMinutos() : 45;

        return new DatosEvento(
                "Entrevista Psicolaboral AquaChile — " + nombre + " (" + solicitud.getCargo() + ")",
                descripcion, solicitud.getFechaEntrevista(), duracion, invitados);
    }
    @Transactional
    public SolicitudEvaluacion crearSolicitud(@Valid CandidatoRequestDTO dto) {
        Candidato candidato = candidatoService.crearCandidato(dto, dto.getUrlCv());
        String cargoLimpio = dto.getCargoPostulacion() != null ? dto.getCargoPostulacion().trim() : "";

        if (solicitudRepository.existsByCandidatoIdAndCargoIgnoreCase(candidato.getId(), cargoLimpio)) {
            throw new ConflictException("Ya tienes una postulación registrada para el cargo de " + cargoLimpio + ".");
        }

        SolicitudEvaluacion solicitud = new SolicitudEvaluacion();
        solicitud.setCandidato(candidato);
        solicitud.setCargo(cargoLimpio);
        solicitud.setFamiliaCargo(dto.getFamiliaCargo());
        solicitud.setObservaciones("Postulación ingresada automáticamente desde el portal");
        solicitud.setEstado(EstadoSolicitud.NUEVA_POSTULACION);

        SolicitudEvaluacion guardada = solicitudRepository.save(solicitud);
        Long solicitudId = guardada.getId();
        String nombre = candidato.getNombre();

        bitacoraService.registrar(solicitudId, TipoEventoBitacora.CAMBIO_ESTADO, null,
                EstadoSolicitud.NUEVA_POSTULACION, "Postulación recibida desde el portal público");

        if (candidato.getCorreo() != null && !candidato.getCorreo().isBlank()) {
            String correo = candidato.getCorreo();
            DespuesDelCommit.ejecutar(() ->
                    emailService.enviarConfirmacionPostulacion(correo, nombre, cargoLimpio, solicitudId)
            );
        }

        // Aviso a cada analista: hay una nueva postulación en la bandeja
        for (Usuario analista : usuarioRepository.findByRol(RolUsuario.ANALISTA)) {
            String correoAnalista = analista.getCorreo();
            String nombreAnalista = analista.getNombre();
            DespuesDelCommit.ejecutar(() ->
                    emailService.enviarAvisoNuevaPostulacion(correoAnalista, nombreAnalista, nombre, cargoLimpio, solicitudId)
            );
        }

        return guardada;
    }

    @Transactional
    public SolicitudEvaluacion crearSolicitud(@Valid SolicitudRequestDTO dto) {
        Candidato candidato = candidatoService.obtenerPorId(dto.getCandidatoId());
        String cargoLimpio = dto.getCargo() != null ? dto.getCargo().trim() : "";

        if (solicitudRepository.existsByCandidatoIdAndCargoIgnoreCase(candidato.getId(), cargoLimpio)) {
            throw new ConflictException("El candidato ya tiene una postulación registrada para el cargo de " + cargoLimpio + ".");
        }

        SolicitudEvaluacion solicitud = new SolicitudEvaluacion();
        solicitud.setCandidato(candidato);
        solicitud.setCargo(cargoLimpio);
        solicitud.setFamiliaCargo(dto.getFamiliaCargo());
        solicitud.setObservaciones(dto.getObservaciones());
        solicitud.setEstado(EstadoSolicitud.PENDIENTE);

        if (dto.getResponsableId() != null) {
            Usuario responsable = usuarioRepository.findById(dto.getResponsableId())
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario responsable no encontrado con ID: " + dto.getResponsableId()));
            solicitud.setResponsable(responsable);
        }

        SolicitudEvaluacion guardada = solicitudRepository.save(solicitud);
        bitacoraService.registrar(guardada.getId(), TipoEventoBitacora.CAMBIO_ESTADO, null,
                EstadoSolicitud.PENDIENTE, "Solicitud creada internamente");
        registrarAsignacionSiCambio(guardada, null);
        return guardada;
    }

    public List<SolicitudEvaluacion> obtenerTodas() {
        return solicitudRepository.findAll();
    }

    public SolicitudEvaluacion obtenerPorId(Long id) {
        return solicitudRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Solicitud no encontrada con ID: " + id));
    }

    @Transactional
    public SolicitudEvaluacion actualizarEstado(Long id, SolicitudEstadoUpdateDTO dto) {
        SolicitudEvaluacion solicitud = obtenerPorId(id);

        if (solicitud.getEstado() == EstadoSolicitud.FINALIZADA) {
            throw new ConflictException("Esta postulación ya está finalizada y no puede cambiar de estado.");
        }

        EstadoSolicitud estadoAnterior = solicitud.getEstado();
        Usuario responsableAnterior = solicitud.getResponsable();

        solicitud.setEstado(dto.getEstado());

        if (dto.getResponsableId() != null) {
            Usuario responsable = usuarioRepository.findById(dto.getResponsableId())
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario responsable no encontrado con ID: " + dto.getResponsableId()));
            solicitud.setResponsable(responsable);
        }

        solicitud = solicitudRepository.save(solicitud);

        registrarAsignacionSiCambio(solicitud, responsableAnterior);
        if (estadoAnterior != solicitud.getEstado()) {
            TipoEventoBitacora tipo = solicitud.getEstado() == EstadoSolicitud.FINALIZADA
                    ? TipoEventoBitacora.CIERRE : TipoEventoBitacora.CAMBIO_ESTADO;
            bitacoraService.registrar(solicitud.getId(), tipo, estadoAnterior, solicitud.getEstado(),
                    "Cambio de etapa en el tablero Kanban");
            notificarCambioEtapa(solicitud);
        }

        boolean sinAnalisisValido = solicitud.getRecomendacionIa() == null
                || solicitud.getRecomendacionIa().startsWith("Error")
                || solicitud.getRecomendacionIa().contains("No se recibió respuesta válida");

        if ((dto.getEstado() == EstadoSolicitud.PENDIENTE || dto.getEstado() == EstadoSolicitud.EN_PROCESO)
                && sinAnalisisValido) {
            dispararAnalisisSiCorresponde(solicitud);
        }

        return solicitud;
    }

    public SolicitudEvaluacion reintentarAnalisisIa(Long id) {
        SolicitudEvaluacion solicitud = obtenerPorId(id);
        solicitud.setRecomendacionIa(null);
        solicitud = solicitudRepository.save(solicitud);
        dispararAnalisisSiCorresponde(solicitud);
        return solicitud;
    }

    private void dispararAnalisisSiCorresponde(SolicitudEvaluacion solicitud) {
        if (solicitud.getCandidato() != null && solicitud.getCandidato().getUrlCv() != null && !solicitud.getCandidato().getUrlCv().isBlank()) {
            Long solicitudId = solicitud.getId();
            String urlCv = solicitud.getCandidato().getUrlCv();
            String cargo = solicitud.getCargo();
            DespuesDelCommit.ejecutar(() -> procesarEvaluacionEnSegundoPlano(solicitudId, urlCv, cargo));
        } else {
            solicitud.setRecomendacionIa("El candidato no adjuntó un archivo CV para analizar.");
            solicitudRepository.save(solicitud);
        }
    }

    @Async
    public void procesarEvaluacionEnSegundoPlano(Long solicitudId, String urlCv, String cargo) {
        try {
            String recomendacion = aiService.evaluarCvConIA(urlCv, cargo);
            if (recomendacion == null || recomendacion.isBlank()) {
                recomendacion = "Error al procesar el CV con IA: No se recibió respuesta válida.";
            }
            SolicitudEvaluacion solicitud = obtenerPorId(solicitudId);
            solicitud.setRecomendacionIa(recomendacion);
            solicitudRepository.save(solicitud);
            guardarCompetenciasTaller(solicitudId, recomendacion);
        } catch (Exception e) {
            System.err.println("Error procesando IA en segundo plano para la solicitud " + solicitudId + ": " + e.getMessage());
            try {
                SolicitudEvaluacion solicitud = obtenerPorId(solicitudId);
                solicitud.setRecomendacionIa("Error al procesar el CV con IA: " + e.getMessage());
                solicitudRepository.save(solicitud);
            } catch (Exception ex) {
                System.err.println("No se pudo guardar el estado de error de IA para la solicitud " + solicitudId + ": " + ex.getMessage());
            }
        }
    }

    /** BDY1103: las 3 competencias X/10 de la respuesta van a Detalle_Competencias (entrevista = solicitud). */
    private void guardarCompetenciasTaller(Long solicitudId, String recomendacion) {
        if (recomendacion.startsWith("Error") || recomendacion.contains("No se recibió respuesta válida")) {
            return;
        }
        try {
            competenciasIaService.guardar(solicitudId, recomendacion);
        } catch (Exception e) {
            // Si falla Oracle no se pierde la recomendación, que ya quedó guardada en la solicitud
            System.err.println("No se pudieron guardar las competencias IA de la solicitud " + solicitudId + ": " + e.getMessage());
        }
    }

    public SolicitudEvaluacion crearSolicitudAutomatica(Long candidatoId, String cargo, String familiaCargo) {
        Candidato candidato = candidatoService.obtenerPorId(candidatoId);

        SolicitudEvaluacion solicitud = new SolicitudEvaluacion();
        solicitud.setCandidato(candidato);
        solicitud.setCargo(cargo);
        solicitud.setFamiliaCargo(familiaCargo);
        solicitud.setObservaciones("Postulación generada automáticamente desde portal público");
        solicitud.setEstado(EstadoSolicitud.NUEVA_POSTULACION);

        return solicitudRepository.save(solicitud);
    }

    @Transactional
    public void eliminarSolicitud(Long id) {
        SolicitudEvaluacion solicitud = obtenerPorId(id);
        Long candidatoId = solicitud.getCandidato() != null ? solicitud.getCandidato().getId() : null;

        solicitudRepository.delete(solicitud);
        solicitudRepository.flush();

        if (candidatoId != null && !solicitudRepository.existsByCandidatoId(candidatoId)) {
            candidatoRepository.deleteById(candidatoId);
        }
    }

    public SolicitudEvaluacion consultarSolicitudPublica(String identificador, String correo) {
        String idLimpio = identificador.trim();
        String correoLimpio = correo.trim();

        return solicitudRepository
                .findFirstByCandidatoRutIgnoreCaseAndCandidatoCorreoIgnoreCaseOrderByFechaSolicitudDesc(idLimpio, correoLimpio)
                .or(() -> solicitudRepository
                        .findFirstByCandidatoNombreIgnoreCaseAndCandidatoCorreoIgnoreCaseOrderByFechaSolicitudDesc(idLimpio, correoLimpio))
                .orElseThrow(() -> new ResourceNotFoundException("No se encontraron postulaciones asociadas a los datos ingresados"));
    }

    public String consultarEstadoPublico(String identificador, String correo) {
        SolicitudEvaluacion solicitud = solicitudRepository
                .findFirstByCandidatoNombreIgnoreCaseAndCandidatoCorreoIgnoreCaseOrderByFechaSolicitudDesc(identificador, correo)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontraron postulaciones asociadas a los datos ingresados"));

        return solicitud.getEstado().name();
    }

    public List<SolicitudEvaluacion> buscarSolicitudesPublicas(String correo, String nombre) {
        if (correo != null && !correo.isBlank()) {
            return solicitudRepository.findByCandidatoCorreoIgnoreCaseOrderByFechaSolicitudDesc(correo.trim());
        }
        if (nombre != null && !nombre.isBlank()) {
            return solicitudRepository.findByCandidatoNombreContainingIgnoreCaseOrderByFechaSolicitudDesc(nombre.trim());
        }
        return List.of();
    }

    @Transactional
    public SolicitudEvaluacion desasignarSolicitud(Long id, String correoUsuario, boolean esAdmin) {
        SolicitudEvaluacion solicitud = obtenerPorId(id);

        if (solicitud.getEstado() == EstadoSolicitud.FINALIZADA) {
            throw new ConflictException("No se puede devolver a la bandeja una postulación ya finalizada.");
        }

        if (!esAdmin) {
            if (solicitud.getResponsable() == null
                    || correoUsuario == null
                    || !solicitud.getResponsable().getCorreo().equalsIgnoreCase(correoUsuario.trim())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Solo puedes devolver a la bandeja postulaciones asignadas a ti."
                );
            }
        }

        EstadoSolicitud estadoAnterior = solicitud.getEstado();
        String nombreAnterior = solicitud.getResponsable() != null ? solicitud.getResponsable().getNombre() : "sin responsable";

        solicitud.setResponsable(null);
        solicitud.setEstado(EstadoSolicitud.NUEVA_POSTULACION);
        solicitud.setFechaEntrevista(null);
        solicitud.setDuracionEntrevistaMinutos(null);
        solicitud.setModalidadEntrevista(null);
        solicitud.setNotasEntrevista(null);

        SolicitudEvaluacion guardada = solicitudRepository.save(solicitud);
        bitacoraService.registrar(guardada.getId(), TipoEventoBitacora.ASIGNACION, estadoAnterior,
                EstadoSolicitud.NUEVA_POSTULACION, "Devuelta a la bandeja (antes: " + nombreAnterior + ")");
        return guardada;
    }

    // ===================== Bitácora y notificaciones (EFT-E08, E10) =====================

    /**
     * Si el responsable cambió respecto de {@code anterior}, registra ASIGNACION en la bitácora
     * y avisa por correo al nuevo evaluador (después del commit).
     */
    private void registrarAsignacionSiCambio(SolicitudEvaluacion solicitud, Usuario anterior) {
        Usuario nuevo = solicitud.getResponsable();
        Long idAnterior = anterior != null ? anterior.getId() : null;
        Long idNuevo = nuevo != null ? nuevo.getId() : null;
        if (nuevo == null || Objects.equals(idAnterior, idNuevo)) {
            return;
        }

        bitacoraService.registrar(solicitud.getId(), TipoEventoBitacora.ASIGNACION, null, null,
                "Asignada a " + nuevo.getNombre()
                        + (anterior != null ? " (antes: " + anterior.getNombre() + ")" : ""));

        String correo = nuevo.getCorreo();
        String nombreEvaluador = nuevo.getNombre();
        String nombreCandidato = solicitud.getCandidato() != null ? solicitud.getCandidato().getNombre() : "Postulante";
        String cargo = solicitud.getCargo();
        Long solicitudId = solicitud.getId();
        DespuesDelCommit.ejecutar(() ->
                emailService.enviarAsignacionEvaluador(correo, nombreEvaluador, nombreCandidato, cargo, solicitudId)
        );
    }

    /** Avisa al postulante que su postulación cambió de etapa (sin datos internos). */
    private void notificarCambioEtapa(SolicitudEvaluacion solicitud) {
        if (solicitud.getCandidato() == null
                || solicitud.getCandidato().getCorreo() == null
                || solicitud.getCandidato().getCorreo().isBlank()) {
            return;
        }
        String correo = solicitud.getCandidato().getCorreo();
        String nombre = solicitud.getCandidato().getNombre();
        String cargo = solicitud.getCargo();
        Long solicitudId = solicitud.getId();
        String etapa = EmailService.nombreEtapa(solicitud.getEstado().name());
        DespuesDelCommit.ejecutar(() ->
                emailService.enviarCambioEtapa(correo, nombre, cargo, solicitudId, etapa)
        );
    }
}