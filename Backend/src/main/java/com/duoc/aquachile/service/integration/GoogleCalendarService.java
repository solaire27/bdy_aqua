package com.duoc.aquachile.service.integration;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Integración con Google Calendar API v3 usando OAuth 2.0 (client id + secret + refresh token
 * de una cuenta Google de demostración). Crea eventos con sala Google Meet
 * (conferenceData.createRequest, conferenceDataVersion=1) y los actualiza al reprogramar.
 */
@Service
public class GoogleCalendarService {

    static final String TOKEN_URL = "https://oauth2.googleapis.com/token";
    static final String CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars/";
    private static final String ZONA = "America/Santiago";
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    @Value("${google.calendar.client.id:}")
    private String clientId;

    @Value("${google.calendar.client.secret:}")
    private String clientSecret;

    @Value("${google.calendar.refresh.token:}")
    private String refreshToken;

    @Value("${google.calendar.id:primary}")
    private String calendarId;

    /** all = Google envía la invitación de Calendar a los invitados; none = solo se crea el evento. */
    @Value("${google.calendar.send-updates:all}")
    private String sendUpdates;

    private final RestTemplate restTemplate;

    private String accessToken;
    private Instant accessTokenExpira = Instant.EPOCH;

    @Autowired
    public GoogleCalendarService() {
        // JdkClientHttpRequestFactory soporta PATCH (SimpleClientHttpRequestFactory no).
        HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofSeconds(20));
        this.restTemplate = new RestTemplate(factory);
    }

    GoogleCalendarService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    /** Datos de negocio del evento. La zona horaria siempre es America/Santiago. */
    public record DatosEvento(
            String titulo,
            String descripcion,
            LocalDateTime inicio,
            int duracionMinutos,
            List<String> invitados) {
    }

    /** Resultado del evento en Google: id y enlace Meet (puede ser null si Google no lo generó). */
    public record EventoCalendar(String eventoId, String meetUrl) {
    }

    public static class CalendarException extends RuntimeException {
        public CalendarException(String mensaje, Throwable causa) {
            super(mensaje, causa);
        }

        public CalendarException(String mensaje) {
            super(mensaje);
        }
    }

    public boolean estaConfigurado() {
        return noVacio(clientId) && noVacio(clientSecret) && noVacio(refreshToken);
    }

    public EventoCalendar crearEvento(DatosEvento datos) {
        Map<String, Object> cuerpo = cuerpoEvento(datos);
        cuerpo.put("conferenceData", Map.of(
                "createRequest", Map.of(
                        "requestId", UUID.randomUUID().toString(),
                        "conferenceSolutionKey", Map.of("type", "hangoutsMeet"))));

        Map<String, Object> respuesta = llamar(HttpMethod.POST, urlEventos(null), cuerpo);
        return aEvento(respuesta);
    }

    public EventoCalendar actualizarEvento(String eventoId, DatosEvento datos) {
        if (!noVacio(eventoId)) {
            throw new CalendarException("No hay evento de Google para actualizar");
        }
        Map<String, Object> respuesta = llamar(HttpMethod.PATCH, urlEventos(eventoId), cuerpoEvento(datos));
        return aEvento(respuesta);
    }

    private Map<String, Object> cuerpoEvento(DatosEvento datos) {
        LocalDateTime fin = datos.inicio().plusMinutes(datos.duracionMinutos());
        List<Map<String, String>> asistentes = new ArrayList<>();
        if (datos.invitados() != null) {
            datos.invitados().stream()
                    .filter(GoogleCalendarService::noVacio)
                    .map(String::trim)
                    .distinct()
                    .forEach(correo -> asistentes.add(Map.of("email", correo)));
        }

        Map<String, Object> cuerpo = new HashMap<>();
        cuerpo.put("summary", datos.titulo());
        cuerpo.put("description", datos.descripcion());
        cuerpo.put("start", Map.of("dateTime", datos.inicio().format(FMT), "timeZone", ZONA));
        cuerpo.put("end", Map.of("dateTime", fin.format(FMT), "timeZone", ZONA));
        cuerpo.put("attendees", asistentes);
        return cuerpo;
    }

    private String urlEventos(String eventoId) {
        String calendario = noVacio(calendarId) ? calendarId.trim() : "primary";
        String modo = noVacio(sendUpdates) ? sendUpdates.trim() : "all";
        return CALENDAR_API + URLEncoder.encode(calendario, StandardCharsets.UTF_8) + "/events"
                + (eventoId != null ? "/" + URLEncoder.encode(eventoId, StandardCharsets.UTF_8) : "")
                + "?conferenceDataVersion=1&sendUpdates=" + modo;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> llamar(HttpMethod metodo, String url, Map<String, Object> cuerpo) {
        if (!estaConfigurado()) {
            throw new CalendarException("Credenciales OAuth de Google Calendar no configuradas");
        }
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(obtenerAccessToken());
            ResponseEntity<Map> respuesta = restTemplate.exchange(
                    url, metodo, new HttpEntity<>(cuerpo, headers), Map.class);
            if (respuesta.getBody() == null) {
                throw new CalendarException("Google Calendar respondió sin cuerpo");
            }
            return respuesta.getBody();
        } catch (RestClientException ex) {
            throw new CalendarException("Error llamando a Google Calendar: " + ex.getMessage(), ex);
        }
    }

    @SuppressWarnings("unchecked")
    synchronized String obtenerAccessToken() {
        if (accessToken != null && Instant.now().isBefore(accessTokenExpira)) {
            return accessToken;
        }
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", clientId.trim());
        form.add("client_secret", clientSecret.trim());
        form.add("refresh_token", refreshToken.trim());
        form.add("grant_type", "refresh_token");

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
        try {
            ResponseEntity<Map> respuesta = restTemplate.postForEntity(
                    TOKEN_URL, new HttpEntity<>(form, headers), Map.class);
            Map<String, Object> body = respuesta.getBody();
            if (body == null || body.get("access_token") == null) {
                throw new CalendarException("Google OAuth no devolvió access_token");
            }
            accessToken = body.get("access_token").toString();
            long expira = body.get("expires_in") instanceof Number n ? n.longValue() : 3600L;
            accessTokenExpira = Instant.now().plusSeconds(Math.max(expira - 60, 0));
            return accessToken;
        } catch (RestClientException ex) {
            throw new CalendarException("No se pudo renovar el token OAuth de Google: " + ex.getMessage(), ex);
        }
    }

    @SuppressWarnings("unchecked")
    private EventoCalendar aEvento(Map<String, Object> evento) {
        Object id = evento.get("id");
        if (id == null) {
            throw new CalendarException("Google Calendar no devolvió id de evento");
        }
        String meet = evento.get("hangoutLink") != null ? evento.get("hangoutLink").toString() : null;
        if (meet == null && evento.get("conferenceData") instanceof Map<?, ?> conf
                && conf.get("entryPoints") instanceof List<?> entradas) {
            for (Object e : entradas) {
                if (e instanceof Map<?, ?> punto && "video".equals(punto.get("entryPointType"))
                        && punto.get("uri") != null) {
                    meet = punto.get("uri").toString();
                    break;
                }
            }
        }
        return new EventoCalendar(id.toString(), meet);
    }

    private static boolean noVacio(String s) {
        return s != null && !s.isBlank();
    }
}