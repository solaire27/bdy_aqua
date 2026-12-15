package com.duoc.aquachile.service.integration;

import com.duoc.aquachile.model.EnvioCorreo;
import com.duoc.aquachile.model.ResultadoEnvio;
import com.duoc.aquachile.model.TipoCorreo;
import com.duoc.aquachile.repository.EnvioCorreoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmailServiceTest {

    @Mock
    private RestTemplate restTemplate;

    @Mock
    private EnvioCorreoRepository envioCorreoRepository;

    private EmailService emailService;

    @BeforeEach
    void setUp() {
        emailService = new EmailService(envioCorreoRepository);
        ReflectionTestUtils.setField(emailService, "restTemplate", restTemplate);
        ReflectionTestUtils.setField(emailService, "resendApiKey", "re_test_123456");
        ReflectionTestUtils.setField(emailService, "fromEmail", "AquaChile <onboarding@resend.dev>");
    }

    @Test
    void enviarConfirmacionPostulacion_Exitoso() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{\"id\":\"msg_1\"}", HttpStatus.OK));

        emailService.enviarConfirmacionPostulacion("candidato@test.cl", "María López", "Buzo Comercial", 15L);

        verify(restTemplate, times(1)).postForEntity(anyString(), any(HttpEntity.class), eq(String.class));
    }

    @Test
    void enviarConfirmacionPostulacion_SinApiKeyODestino_NoLlamaApi() {
        ReflectionTestUtils.setField(emailService, "resendApiKey", "");
        emailService.enviarConfirmacionPostulacion("candidato@test.cl", "María", "Buzo", 1L);

        ReflectionTestUtils.setField(emailService, "resendApiKey", "re_test_123");
        emailService.enviarConfirmacionPostulacion("", "María", "Buzo", 1L);

        verifyNoInteractions(restTemplate);
    }

    @Test
    void enviarInvitacionEntrevista_NuevaYReprogramada_ConIcs() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{\"id\":\"msg_2\"}", HttpStatus.OK));

        LocalDateTime fecha = LocalDateTime.of(2026, 12, 10, 10, 30);

        // Invitación inicial
        emailService.enviarInvitacionEntrevista(
                "candidato@test.cl", "Carlos Ruiz", "Analista", "TI", 20L,
                fecha, 45, "Online (Google Meet)", "Link: https://meet.google.com/abc",
                false, "Dra. Ana", "ana@aquachile.cl"
        );

        // Reprogramación
        emailService.enviarInvitacionEntrevista(
                "candidato@test.cl", "Carlos Ruiz", "Analista", null, 20L,
                fecha.plusDays(1), null, null, null,
                true, null, null
        );

        verify(restTemplate, times(2)).postForEntity(anyString(), any(HttpEntity.class), eq(String.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void enviarInvitacionEntrevista_ConMeet_IncluyeEnlaceYSinIcs() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{\"id\":\"msg_3\"}", HttpStatus.OK));

        emailService.enviarInvitacionEntrevista(
                "candidato@test.cl", "Carlos Ruiz", "Analista", "TI", 20L,
                LocalDateTime.of(2026, 12, 10, 10, 30), 45, null, null,
                false, "Dra. Ana", "ana@aquachile.cl", "https://meet.google.com/abc-defg-hij"
        );

        ArgumentCaptor<HttpEntity> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).postForEntity(anyString(), captor.capture(), eq(String.class));
        Map<String, Object> body = (Map<String, Object>) captor.getValue().getBody();
        String html = (String) body.get("html");
        assertTrue(html.contains("https://meet.google.com/abc-defg-hij"));
        assertTrue(html.contains("Unirse a Google Meet"));
        assertFalse(html.contains("Agregar a Google Calendar"));
        assertFalse(body.containsKey("attachments"));
    }

    @Test
    void enviarCredencialesNuevoUsuario_ManejaExcepcionHttpSinCaer() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenThrow(new HttpClientErrorException(HttpStatus.BAD_REQUEST, "Invalid domain"));

        emailService.enviarCredencialesNuevoUsuario(
                "nuevo@test.cl", "Pedro", "pedro@aquachile.cl", "Temp1234", "ADMIN"
        );

        verify(restTemplate, times(1)).postForEntity(anyString(), any(HttpEntity.class), eq(String.class));
    }
    // ===================== Tarea 2: log en envio_correo y correos nuevos =====================

    private EnvioCorreo ultimoLogGuardado() {
        ArgumentCaptor<EnvioCorreo> captor = ArgumentCaptor.forClass(EnvioCorreo.class);
        verify(envioCorreoRepository, atLeastOnce()).save(captor.capture());
        return captor.getValue();
    }

    @Test
    void envioExitoso_RegistraEnviadoSinGuardarHtml() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{\"id\":\"msg_4\"}", HttpStatus.OK));

        emailService.enviarConfirmacionPostulacion("candidato@test.cl", "María", "Buzo", 15L);

        EnvioCorreo log = ultimoLogGuardado();
        assertEquals(15L, log.getSolicitudId());
        assertEquals("candidato@test.cl", log.getDestinatario());
        assertEquals(TipoCorreo.CONFIRMACION_POSTULACION, log.getTipoEvento());
        assertEquals(ResultadoEnvio.ENVIADO, log.getResultado());
        assertTrue(log.getAsunto().contains("#SOL-15"));
        assertNull(log.getMensajeError());
    }

    @Test
    void errorHttp_RegistraErrorConDetalle_YCredencialesSinContrasena() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenThrow(new HttpClientErrorException(HttpStatus.FORBIDDEN, "testing emails only"));

        emailService.enviarCredencialesNuevoUsuario("nuevo@test.cl", "Pedro", "pedro@aquachile.cl", "Temp1234", "ADMIN");

        EnvioCorreo log = ultimoLogGuardado();
        assertEquals(ResultadoEnvio.ERROR, log.getResultado());
        assertEquals(TipoCorreo.CREDENCIALES_USUARIO, log.getTipoEvento());
        assertNull(log.getSolicitudId());
        assertTrue(log.getMensajeError().contains("403"));
        assertFalse(log.getAsunto().contains("Temp1234"));
    }

    @Test
    void errorInesperado_RegistraError() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenThrow(new RuntimeException("timeout"));

        emailService.enviarCambioEtapa("candidato@test.cl", "María", "Buzo", 3L, "En evaluación psicolaboral");

        EnvioCorreo log = ultimoLogGuardado();
        assertEquals(ResultadoEnvio.ERROR, log.getResultado());
        assertEquals("timeout", log.getMensajeError());
    }

    @Test
    void sinApiKey_RegistraOmitido_YSinDestinoNoRegistra() {
        ReflectionTestUtils.setField(emailService, "resendApiKey", "");
        emailService.enviarAvisoNuevaPostulacion("analista@aquachile.cl", "Ana", "María", "Buzo", 7L);

        EnvioCorreo log = ultimoLogGuardado();
        assertEquals(ResultadoEnvio.OMITIDO, log.getResultado());
        assertEquals(TipoCorreo.AVISO_NUEVA_POSTULACION, log.getTipoEvento());

        emailService.enviarAsignacionEvaluador(null, "Ana", "María", "Buzo", 7L);
        verify(envioCorreoRepository, times(1)).save(any());
        verifyNoInteractions(restTemplate);
    }

    @Test
    void falloAlGuardarLog_NoRompeElEnvio() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{}", HttpStatus.OK));
        when(envioCorreoRepository.save(any())).thenThrow(new RuntimeException("BD caída"));

        assertDoesNotThrow(() ->
                emailService.enviarAsignacionEvaluador("psico@aquachile.cl", "Dra. Ana", "María", "Buzo", 7L));
    }

    @Test
    @SuppressWarnings("unchecked")
    void correosNuevos_ContenidoYTipo() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{}", HttpStatus.OK));

        emailService.enviarAvisoNuevaPostulacion("analista@aquachile.cl", "Ana", "María <b>", "Buzo", 7L);
        emailService.enviarAsignacionEvaluador("psico@aquachile.cl", "Dra. Ana", "María", "Buzo", 7L);
        emailService.enviarCambioEtapa("candidato@test.cl", "María", "Buzo", 7L, "En evaluación psicolaboral");
        emailService.enviarCierreProceso("candidato@test.cl", "María", "Buzo", 7L, true);
        emailService.enviarCierreProceso("candidato@test.cl", "María", "Buzo", 7L, false);

        ArgumentCaptor<HttpEntity> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate, times(5)).postForEntity(anyString(), captor.capture(), eq(String.class));
        List<HttpEntity> llamadas = captor.getAllValues();

        String aviso = (String) ((Map<String, Object>) llamadas.get(0).getBody()).get("html");
        assertTrue(aviso.contains("María &lt;b&gt;"));
        String etapa = (String) ((Map<String, Object>) llamadas.get(2).getBody()).get("html");
        assertTrue(etapa.contains("En evaluación psicolaboral"));
        String apto = (String) ((Map<String, Object>) llamadas.get(3).getBody()).get("html");
        assertTrue(apto.contains("favorable"));
        String noApto = (String) ((Map<String, Object>) llamadas.get(4).getBody()).get("html");
        assertTrue(noApto.contains("no continuarás"));

        ArgumentCaptor<EnvioCorreo> logs = ArgumentCaptor.forClass(EnvioCorreo.class);
        verify(envioCorreoRepository, times(5)).save(logs.capture());
        assertEquals(List.of(TipoCorreo.AVISO_NUEVA_POSTULACION, TipoCorreo.ASIGNACION_EVALUADOR,
                        TipoCorreo.CAMBIO_ETAPA, TipoCorreo.CIERRE_PROCESO, TipoCorreo.CIERRE_PROCESO),
                logs.getAllValues().stream().map(EnvioCorreo::getTipoEvento).toList());
    }

    @Test
    void reprogramacion_RegistraTipoReprogramacion() {
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{}", HttpStatus.OK));

        emailService.enviarInvitacionEntrevista("candidato@test.cl", "Carlos", "Analista", "TI", 20L,
                LocalDateTime.of(2026, 12, 10, 10, 30), 45, null, null, true, null, null, null);

        assertEquals(TipoCorreo.REPROGRAMACION_ENTREVISTA, ultimoLogGuardado().getTipoEvento());
    }

    @Test
    void nombreEtapa_TraduceEstados() {
        assertEquals("Postulación recibida", EmailService.nombreEtapa("NUEVA_POSTULACION"));
        assertEquals("En revisión de antecedentes", EmailService.nombreEtapa("PENDIENTE"));
        assertEquals("En evaluación psicolaboral", EmailService.nombreEtapa("EN_PROCESO"));
        assertEquals("Proceso finalizado", EmailService.nombreEtapa("FINALIZADA"));
        assertEquals("En revisión", EmailService.nombreEtapa(null));
        assertEquals("OTRO", EmailService.nombreEtapa("OTRO"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void redireccionInternos_DesviaSoloCorreosAquachile() {
        ReflectionTestUtils.setField(emailService, "redireccionInternos", "demo@gmail.com");
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{}", HttpStatus.OK));

        emailService.enviarAsignacionEvaluador("psico@aquachile.cl", "Dra. Ana", "María", "Buzo", 7L);
        emailService.enviarCambioEtapa("candidato@test.cl", "María", "Buzo", 7L, "En revisión");

        ArgumentCaptor<HttpEntity> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate, times(2)).postForEntity(anyString(), captor.capture(), eq(String.class));
        Map<String, Object> interno = (Map<String, Object>) captor.getAllValues().get(0).getBody();
        Map<String, Object> externo = (Map<String, Object>) captor.getAllValues().get(1).getBody();
        assertEquals(List.of("demo@gmail.com"), interno.get("to"));
        assertTrue(((String) interno.get("subject")).startsWith("[Demo: para psico@aquachile.cl]"));
        assertEquals(List.of("candidato@test.cl"), externo.get("to"));

        ArgumentCaptor<EnvioCorreo> logs = ArgumentCaptor.forClass(EnvioCorreo.class);
        verify(envioCorreoRepository, times(2)).save(logs.capture());
        assertEquals("demo@gmail.com", logs.getAllValues().get(0).getDestinatario());
        assertTrue(logs.getAllValues().get(0).getAsunto().contains("psico@aquachile.cl"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void redireccionTodos_DesviaTambienCorreosDeCandidatos() {
        ReflectionTestUtils.setField(emailService, "redireccionTodos", "demo@gmail.com");
        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{}", HttpStatus.OK));

        emailService.enviarCambioEtapa("candidato@example.com", "María", "Buzo", 7L, "En revisión");

        ArgumentCaptor<HttpEntity> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).postForEntity(anyString(), captor.capture(), eq(String.class));
        Map<String, Object> body = (Map<String, Object>) captor.getValue().getBody();
        assertEquals(List.of("demo@gmail.com"), body.get("to"));
        assertTrue(((String) body.get("subject")).startsWith("[Demo: para candidato@example.com]"));
    }
}
