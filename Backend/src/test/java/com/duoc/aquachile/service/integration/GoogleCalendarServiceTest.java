package com.duoc.aquachile.service.integration;

import com.duoc.aquachile.service.integration.GoogleCalendarService.CalendarException;
import com.duoc.aquachile.service.integration.GoogleCalendarService.DatosEvento;
import com.duoc.aquachile.service.integration.GoogleCalendarService.EventoCalendar;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class GoogleCalendarServiceTest {

    private static final String TOKEN_OK = "{\"access_token\":\"ya29.test\",\"expires_in\":3600}";
    private static final String EVENTOS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

    private MockRestServiceServer server;
    private GoogleCalendarService service;

    @BeforeEach
    void setUp() {
        RestTemplate restTemplate = new RestTemplate();
        server = MockRestServiceServer.bindTo(restTemplate).build();
        service = new GoogleCalendarService(restTemplate);
        ReflectionTestUtils.setField(service, "clientId", "cid");
        ReflectionTestUtils.setField(service, "clientSecret", "secret");
        ReflectionTestUtils.setField(service, "refreshToken", "refresh");
        ReflectionTestUtils.setField(service, "calendarId", "primary");
        ReflectionTestUtils.setField(service, "sendUpdates", "all");
    }

    private DatosEvento datos() {
        return new DatosEvento("Entrevista", "Desc", LocalDateTime.of(2026, 12, 15, 10, 0), 45,
                List.of("ana@test.cl", " ana@test.cl", "psicologo@aquachile.cl", ""));
    }

    @Test
    void crearEvento_ConMeetEInvitados() {
        server.expect(once(), requestTo(GoogleCalendarService.TOKEN_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("grant_type=refresh_token")))
                .andRespond(withSuccess(TOKEN_OK, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(EVENTOS + "?conferenceDataVersion=1&sendUpdates=all"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer ya29.test"))
                .andExpect(jsonPath("$.conferenceData.createRequest.conferenceSolutionKey.type").value("hangoutsMeet"))
                .andExpect(jsonPath("$.start.dateTime").value("2026-12-15T10:00:00"))
                .andExpect(jsonPath("$.end.dateTime").value("2026-12-15T10:45:00"))
                .andExpect(jsonPath("$.start.timeZone").value("America/Santiago"))
                .andExpect(jsonPath("$.attendees.length()").value(2))
                .andRespond(withSuccess("{\"id\":\"evt-1\",\"hangoutLink\":\"https://meet.google.com/abc\"}",
                        MediaType.APPLICATION_JSON));

        EventoCalendar evento = service.crearEvento(datos());

        assertEquals("evt-1", evento.eventoId());
        assertEquals("https://meet.google.com/abc", evento.meetUrl());
        server.verify();
    }

    @Test
    void actualizarEvento_UsaPatchYReutilizaToken() {
        server.expect(once(), requestTo(GoogleCalendarService.TOKEN_URL))
                .andRespond(withSuccess(TOKEN_OK, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(EVENTOS + "/evt-1?conferenceDataVersion=1&sendUpdates=all"))
                .andExpect(method(HttpMethod.PATCH))
                .andExpect(jsonPath("$.conferenceData").doesNotExist())
                .andRespond(withSuccess("{\"id\":\"evt-1\",\"conferenceData\":{\"entryPoints\":["
                                + "{\"entryPointType\":\"phone\",\"uri\":\"tel:+1\"},"
                                + "{\"entryPointType\":\"video\",\"uri\":\"https://meet.google.com/xyz\"}]}}",
                        MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(EVENTOS + "/evt-1?conferenceDataVersion=1&sendUpdates=all"))
                .andExpect(method(HttpMethod.PATCH))
                .andRespond(withSuccess("{\"id\":\"evt-1\"}", MediaType.APPLICATION_JSON));

        assertEquals("https://meet.google.com/xyz", service.actualizarEvento("evt-1", datos()).meetUrl());
        assertNull(service.actualizarEvento("evt-1", datos()).meetUrl());
        server.verify();
    }

    @Test
    void actualizarEvento_SinIdLanzaExcepcion() {
        assertThrows(CalendarException.class, () -> service.actualizarEvento(" ", datos()));
    }

    @Test
    void sinCredenciales_NoEstaConfiguradoYNoLlama() {
        ReflectionTestUtils.setField(service, "refreshToken", "");
        assertFalse(service.estaConfigurado());
        assertThrows(CalendarException.class, () -> service.crearEvento(datos()));
        server.verify();
    }

    @Test
    void errorDeToken_LanzaCalendarException() {
        server.expect(once(), requestTo(GoogleCalendarService.TOKEN_URL))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST).body("{\"error\":\"invalid_grant\"}")
                        .contentType(MediaType.APPLICATION_JSON));

        CalendarException ex = assertThrows(CalendarException.class, () -> service.crearEvento(datos()));
        assertTrue(ex.getMessage().contains("token OAuth"));
    }

    @Test
    void tokenSinAccessToken_LanzaCalendarException() {
        server.expect(once(), requestTo(GoogleCalendarService.TOKEN_URL))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        assertThrows(CalendarException.class, () -> service.crearEvento(datos()));
    }

    @Test
    void errorDeCalendar_OEventoSinId_LanzaCalendarException() {
        server.expect(once(), requestTo(GoogleCalendarService.TOKEN_URL))
                .andRespond(withSuccess(TOKEN_OK, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(EVENTOS + "?conferenceDataVersion=1&sendUpdates=all"))
                .andRespond(withStatus(HttpStatus.FORBIDDEN));
        server.expect(once(), requestTo(EVENTOS + "?conferenceDataVersion=1&sendUpdates=all"))
                .andRespond(withSuccess("{\"status\":\"confirmed\"}", MediaType.APPLICATION_JSON));

        assertThrows(CalendarException.class, () -> service.crearEvento(datos()));
        assertThrows(CalendarException.class, () -> service.crearEvento(datos()));
        server.verify();
    }

    @Test
    void constructorPorDefecto_CreaClienteSinCredenciales() {
        assertFalse(new GoogleCalendarService().estaConfigurado());
    }
}