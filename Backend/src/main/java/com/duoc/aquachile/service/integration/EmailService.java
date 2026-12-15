package com.duoc.aquachile.service.integration;

import com.duoc.aquachile.model.EnvioCorreo;
import com.duoc.aquachile.model.ResultadoEnvio;
import com.duoc.aquachile.model.TipoCorreo;
import com.duoc.aquachile.repository.EnvioCorreoRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class EmailService {

    private static final String RESEND_API_URL = "https://api.resend.com/emails";
    private static final ZoneId ZONA_CHILE = ZoneId.of("America/Santiago");

    @Value("${resend.api.key:}")
    private String resendApiKey;

    @Value("${resend.from.email:AquaChile Selección <onboarding@resend.dev>}")
    private String fromEmail;

    // Solo para demo con el remitente de prueba de Resend (que solo entrega al dueño de la cuenta):
    // si se define, los correos internos (@aquachile.cl, ficticios) se desvían a esta dirección.
    @Value("${resend.redireccion.internos:}")
    private String redireccionInternos;

    // Demo BDY1103: si se define, TODOS los correos (candidatos incluidos) se desvían a esta dirección.
    @Value("${resend.redireccion.todos:}")
    private String redireccionTodos;

    private final RestTemplate restTemplate;
    private final EnvioCorreoRepository envioCorreoRepository;

    public EmailService(EnvioCorreoRepository envioCorreoRepository) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10000);
        factory.setReadTimeout(30000);
        this.restTemplate = new RestTemplate(factory);
        this.envioCorreoRepository = envioCorreoRepository;
    }

    public void enviarConfirmacionPostulacion(
            String correoDestino,
            String nombreCandidato,
            String cargo,
            Long solicitudId) {

        String asunto = "Confirmación de postulación — " + cargo + " (#SOL-" + solicitudId + ")";
        if (!validarConfiguracionYDestino(correoDestino, asunto, TipoCorreo.CONFIRMACION_POSTULACION, solicitudId)) {
            return;
        }

        String html = "<div style='font-family: Segoe UI, Arial, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto;'>"
                + "<div style='background: #0284c7; color: #ffffff; padding: 20px 24px; border-radius: 10px 10px 0 0;'>"
                + "<h2 style='margin: 0;'>AquaChile — Reclutamiento y Selección</h2>"
                + "</div>"
                + "<div style='border: 1px solid #e2e8f0; border-top: none; padding: 24px; border-radius: 0 0 10px 10px;'>"
                + "<p>Hola <strong>" + escaparHtml(nombreCandidato) + "</strong>,</p>"
                + "<p>Hemos recibido correctamente tu postulación para el cargo de <strong>" + escaparHtml(cargo) + "</strong>.</p>"
                + "<div style='background: #f8fafc; border-left: 4px solid #0284c7; padding: 12px 16px; margin: 18px 0;'>"
                + "<strong>Código de seguimiento:</strong> #SOL-" + solicitudId + "<br/>"
                + "<strong>Estado inicial:</strong> Nueva Postulación"
                + "</div>"
                + "<p>Nuestro equipo revisará tus antecedentes y te notificaremos los siguientes pasos. "
                + "También puedes consultar el avance de tu proceso en cualquier momento desde nuestro portal público.</p>"
                + "<p style='color: #64748b; font-size: 12px; margin-top: 24px;'>Mensaje automático del Portal de Selección AquaChile.</p>"
                + "</div></div>";

        enviarCorreoResend(correoDestino, asunto, html, null, TipoCorreo.CONFIRMACION_POSTULACION, solicitudId);
    }

    public void enviarInvitacionEntrevista(
            String correoDestino,
            String nombreCandidato,
            String cargo,
            String familiaCargo,
            Long solicitudId,
            LocalDateTime fechaHora,
            Integer duracionMinutos,
            String modalidad,
            String notas,
            boolean esReprogramacion,
            String nombrePsicologo,
            String correoPsicologo) {
        enviarInvitacionEntrevista(correoDestino, nombreCandidato, cargo, familiaCargo, solicitudId,
                fechaHora, duracionMinutos, modalidad, notas, esReprogramacion,
                nombrePsicologo, correoPsicologo, null);
    }

    /**
     * Invitación a entrevista. Si {@code meetUrl} viene (evento real creado en Google Calendar),
     * el correo muestra el enlace Meet y Google envía su propia invitación de Calendar, por lo que
     * no se adjunta .ics ni el enlace de plantilla (evita eventos duplicados). Si es null, se degrada
     * al .ics + enlace "Agregar a Google Calendar".
     */
    public void enviarInvitacionEntrevista(
            String correoDestino,
            String nombreCandidato,
            String cargo,
            String familiaCargo,
            Long solicitudId,
            LocalDateTime fechaHora,
            Integer duracionMinutos,
            String modalidad,
            String notas,
            boolean esReprogramacion,
            String nombrePsicologo,
            String correoPsicologo,
            String meetUrl) {

        TipoCorreo tipo = esReprogramacion ? TipoCorreo.REPROGRAMACION_ENTREVISTA : TipoCorreo.INVITACION_ENTREVISTA;
        String asunto = esReprogramacion
                ? "Reprogramación de Entrevista Psicolaboral — " + cargo + " (AquaChile)"
                : "Invitación a Entrevista Psicolaboral — " + cargo + " (AquaChile)";

        if (fechaHora == null || !validarConfiguracionYDestino(correoDestino, asunto, tipo, solicitudId)) {
            return;
        }

        int duracion = (duracionMinutos != null && duracionMinutos > 0) ? duracionMinutos : 45;
        String modalidadFinal = (modalidad != null && !modalidad.isBlank()) ? modalidad : "Online (Google Meet)";
        String familiaFinal = (familiaCargo != null && !familiaCargo.isBlank()) ? familiaCargo : "General";

        DateTimeFormatter fmtFecha = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        DateTimeFormatter fmtHora = DateTimeFormatter.ofPattern("HH:mm");

        boolean conMeet = meetUrl != null && !meetUrl.isBlank();
        List<Map<String, String>> adjuntos = null;
        String bloqueCalendarioHtml;

        if (conMeet) {
            String meetSeguro = escaparHtml(meetUrl.trim());
            bloqueCalendarioHtml = "<p>La entrevista será por <strong>Google Meet</strong>. Usa este enlace a la hora indicada:</p>"
                    + "<p style='text-align: center; margin: 24px 0;'>"
                    + "<a href='" + meetSeguro + "' style='background: #10b981; color: #ffffff; padding: 12px 20px; "
                    + "text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;'>"
                    + "Unirse a Google Meet</a></p>"
                    + "<p style='text-align: center; font-size: 13px; color: #334155;'>" + meetSeguro + "</p>"
                    + "<p style='font-size: 13px; color: #334155;'>También recibirás la invitación de Google Calendar "
                    + "en este correo para confirmar tu asistencia.</p>";
        } else {
            String googleCalendarUrl = construirUrlGoogleCalendar(
                    nombreCandidato, cargo, familiaFinal, solicitudId, fechaHora, duracion, modalidadFinal, notas
            );

            String contenidoIcs = generarContenidoIcs(
                    nombreCandidato, cargo, solicitudId, fechaHora, duracion, modalidadFinal, notas
            );
            String icsBase64 = Base64.getEncoder().encodeToString(contenidoIcs.getBytes(StandardCharsets.UTF_8));

            Map<String, String> adjuntoIcs = new HashMap<>();
            adjuntoIcs.put("filename", "entrevista-aquachile-SOL-" + solicitudId + ".ics");
            adjuntoIcs.put("content", icsBase64);
            adjuntos = List.of(adjuntoIcs);

            bloqueCalendarioHtml = "<p>Adjuntamos el archivo de calendario (<strong>.ics</strong>) para que puedas agendarlo en Gmail, Outlook o Apple Calendar, "
                    + "o puedes añadirlo directamente haciendo clic aquí:</p>"
                    + "<p style='text-align: center; margin: 24px 0;'>"
                    + "<a href='" + googleCalendarUrl + "' style='background: #10b981; color: #ffffff; padding: 12px 20px; "
                    + "text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;'>"
                    + "Agregar a Google Calendar</a></p>";
        }

        String avisoReprogramacionHtml = esReprogramacion
                ? "<div style='background: #fef3c7; border-left: 4px solid #f59e0b; color: #92400e; "
                  + "padding: 12px 16px; border-radius: 6px; margin-bottom: 16px;'>"
                  + "<strong>Aviso importante — Reprogramación de entrevista:</strong> "
                  + "La fecha u hora de tu entrevista ha sido actualizada. Por favor considera los nuevos datos a continuación."
                  + "</div>"
                : "";

        String psicologoHtml = (nombrePsicologo != null && !nombrePsicologo.isBlank())
                ? "<p style='margin: 4px 0;'><strong>Psicólogo/a evaluador/a:</strong> "
                  + escaparHtml(nombrePsicologo)
                  + (correoPsicologo != null && !correoPsicologo.isBlank()
                     ? " (<a href='mailto:" + escaparHtml(correoPsicologo) + "' style='color: #0284c7;'>"
                       + escaparHtml(correoPsicologo) + "</a>)" : "")
                  + "</p>"
                : "";

        String notasHtml = (notas != null && !notas.isBlank())
                ? "<p style='margin: 8px 0 4px 0;'><strong>Notas / Enlace:</strong><br/>"
                  + escaparHtml(notas).replace("\n", "<br/>") + "</p>"
                : "";

        String contactoSoporte = (correoPsicologo != null && !correoPsicologo.isBlank())
                ? "escríbenos directamente a <strong>" + escaparHtml(correoPsicologo)
                  + "</strong> o a <strong>contacto@aquachile.com</strong>"
                : "escríbenos a <strong>contacto@aquachile.com</strong>";

        String tituloHeader = esReprogramacion
                ? "Entrevista Reprogramada — AquaChile"
                : "Invitación a Entrevista — AquaChile";

        String html = "<div style='font-family: Segoe UI, Arial, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto;'>"
                + "<div style='background: #0284c7; color: #ffffff; padding: 20px 24px; border-radius: 10px 10px 0 0;'>"
                + "<h2 style='margin: 0;'>" + tituloHeader + "</h2>"
                + "</div>"
                + "<div style='border: 1px solid #e2e8f0; border-top: none; padding: 24px; border-radius: 0 0 10px 10px;'>"
                + avisoReprogramacionHtml
                + "<p>Hola <strong>" + escaparHtml(nombreCandidato) + "</strong>,</p>"
                + "<p>" + (esReprogramacion
                ? "Te informamos el nuevo horario de tu entrevista psicolaboral para el cargo <strong>"
                : "Te invitamos a una entrevista psicolaboral para continuar en el proceso del cargo <strong>")
                + escaparHtml(cargo) + "</strong>.</p>"
                + "<div style='background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 18px 0;'>"
                + "<p style='margin: 4px 0;'><strong>Fecha:</strong> " + fechaHora.format(fmtFecha) + "</p>"
                + "<p style='margin: 4px 0;'><strong>Hora:</strong> " + fechaHora.format(fmtHora) + " hrs (Chile)</p>"
                + "<p style='margin: 4px 0;'><strong>Duración estimada:</strong> " + duracion + " minutos</p>"
                + "<p style='margin: 4px 0;'><strong>Modalidad / Lugar:</strong> " + escaparHtml(modalidadFinal) + "</p>"
                + psicologoHtml
                + notasHtml
                + "</div>"
                + bloqueCalendarioHtml
                + "<div style='background: #f1f5f9; border-radius: 8px; padding: 12px 16px; margin-top: 20px; font-size: 13px; color: #334155;'>"
                + "<strong>¿No puedes asistir o tienes algún percance?</strong><br/>"
                + "Si necesitas reagendar o tienes problemas de conexión, " + contactoSoporte
                + " o llámanos al <strong>+56 65 2433500</strong> indicando tu código <strong>#SOL-" + solicitudId + "</strong>."
                + "</div>"
                + "<p style='color: #64748b; font-size: 12px; margin-top: 20px;'>Solicitud #SOL-" + solicitudId + " · Portal de Selección AquaChile.</p>"
                + "</div></div>";

        enviarCorreoResend(correoDestino, asunto, html, adjuntos, tipo, solicitudId);
    }

    /**
     * Envía por Resend y SIEMPRE deja registro en `envio_correo` (ENVIADO o ERROR).
     * Nunca lanza excepción: un correo fallido no debe romper la operación del negocio.
     */
    private void enviarCorreoResend(
            String correoDestino,
            String asunto,
            String html,
            List<Map<String, String>> attachments,
            TipoCorreo tipo,
            Long solicitudId) {
        String destino = resolverDestino(correoDestino);
        String asuntoFinal = destino.equalsIgnoreCase(correoDestino.trim())
                ? asunto
                : "[Demo: para " + correoDestino.trim() + "] " + asunto;
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(resendApiKey.trim());

            Map<String, Object> body = new HashMap<>();
            body.put("from", fromEmail);
            body.put("to", List.of(destino));
            body.put("subject", asuntoFinal);
            body.put("html", html);
            if (attachments != null && !attachments.isEmpty()) {
                body.put("attachments", attachments);
            }

            HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);
            ResponseEntity<String> response = restTemplate.postForEntity(RESEND_API_URL, request, String.class);

            System.out.println("Correo enviado vía Resend a " + destino + " (HTTP " + response.getStatusCode().value() + ")");
            registrarEnvio(solicitudId, destino, tipo, asuntoFinal, ResultadoEnvio.ENVIADO, null);
        } catch (HttpStatusCodeException ex) {
            String detalle = "HTTP " + ex.getStatusCode().value() + " - " + ex.getResponseBodyAsString();
            System.err.println("Error HTTP de Resend al enviar a " + destino + ": " + detalle);
            registrarEnvio(solicitudId, destino, tipo, asuntoFinal, ResultadoEnvio.ERROR, detalle);
        } catch (Exception ex) {
            System.err.println("Error inesperado enviando correo vía Resend a " + destino + ": " + ex.getMessage());
            registrarEnvio(solicitudId, destino, tipo, asuntoFinal, ResultadoEnvio.ERROR, ex.getMessage());
        }
    }

    /**
     * RESEND_REDIRECCION_TODOS desvía cualquier correo; si no está, RESEND_REDIRECCION_INTERNOS
     * desvía solo los @aquachile.cl (cuentas ficticias).
     */
    private String resolverDestino(String correoDestino) {
        String limpio = correoDestino.trim();
        if (redireccionTodos != null && !redireccionTodos.isBlank()) {
            return redireccionTodos.trim();
        }
        if (redireccionInternos != null && !redireccionInternos.isBlank()
                && limpio.toLowerCase().endsWith("@aquachile.cl")) {
            return redireccionInternos.trim();
        }
        return limpio;
    }

    /**
     * Si falta la API key o el destinatario, no se llama a Resend.
     * Sin API key se registra OMITIDO (estado real, no se simula un envío).
     */
    private boolean validarConfiguracionYDestino(String correoDestino, String asunto, TipoCorreo tipo, Long solicitudId) {
        if (correoDestino == null || correoDestino.isBlank()) {
            System.err.println("Advertencia: Destinatario sin correo electrónico. Se omite envío.");
            return false;
        }
        if (resendApiKey == null || resendApiKey.isBlank()) {
            System.err.println("Advertencia: RESEND_API_KEY no configurada. Se omite el envío de correo a " + correoDestino);
            registrarEnvio(solicitudId, correoDestino, tipo, asunto, ResultadoEnvio.OMITIDO, "RESEND_API_KEY no configurada");
            return false;
        }
        return true;
    }

    /** Guarda el log. Solo metadatos: nunca el HTML (puede traer una contraseña temporal) ni claves. */
    private void registrarEnvio(Long solicitudId, String destinatario, TipoCorreo tipo, String asunto,
                                ResultadoEnvio resultado, String mensajeError) {
        try {
            EnvioCorreo log = new EnvioCorreo();
            log.setSolicitudId(solicitudId);
            log.setDestinatario(recortar(destinatario.trim(), 150));
            log.setTipoEvento(tipo);
            log.setAsunto(recortar(asunto, 255));
            log.setResultado(resultado);
            log.setMensajeError(recortar(mensajeError, 1000));
            envioCorreoRepository.save(log);
        } catch (Exception ex) {
            System.err.println("No se pudo registrar el envío en envio_correo: " + ex.getMessage());
        }
    }

    private String recortar(String texto, int max) {
        if (texto == null) return null;
        return texto.length() > max ? texto.substring(0, max) : texto;
    }

    private String generarContenidoIcs(
            String nombreCandidato,
            String cargo,
            Long solicitudId,
            LocalDateTime fechaHora,
            int duracionMinutos,
            String modalidad,
            String notas) {

        DateTimeFormatter fmtUtc = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'");
        ZonedDateTime inicioUtc = fechaHora.atZone(ZONA_CHILE).withZoneSameInstant(ZoneOffset.UTC);
        ZonedDateTime finUtc = inicioUtc.plusMinutes(duracionMinutos);
        ZonedDateTime ahoraUtc = ZonedDateTime.now(ZoneOffset.UTC);

        String descripcion = "Entrevista psicolaboral AquaChile para " + cargo
                + " (#SOL-" + solicitudId + "). Candidato: " + nombreCandidato
                + (notas != null && !notas.isBlank() ? "\\nNotas: " + notas.replace("\r", "").replace("\n", "\\n") : "");

        return "BEGIN:VCALENDAR\r\n"
                + "VERSION:2.0\r\n"
                + "PRODID:-//AquaChile//Portal Seleccion//ES\r\n"
                + "CALSCALE:GREGORIAN\r\n"
                + "METHOD:REQUEST\r\n"
                + "BEGIN:VEVENT\r\n"
                + "UID:" + UUID.randomUUID() + "@aquachile.cl\r\n"
                + "DTSTAMP:" + ahoraUtc.format(fmtUtc) + "\r\n"
                + "DTSTART:" + inicioUtc.format(fmtUtc) + "\r\n"
                + "DTEND:" + finUtc.format(fmtUtc) + "\r\n"
                + "SUMMARY:Entrevista Psicolaboral AquaChile - " + limpiarTextoIcs(cargo) + "\r\n"
                + "DESCRIPTION:" + limpiarTextoIcs(descripcion) + "\r\n"
                + "LOCATION:" + limpiarTextoIcs(modalidad) + "\r\n"
                + "STATUS:CONFIRMED\r\n"
                + "END:VEVENT\r\n"
                + "END:VCALENDAR\r\n";
    }

    private String construirUrlGoogleCalendar(
            String nombreCandidato,
            String cargo,
            String familiaCargo,
            Long solicitudId,
            LocalDateTime fechaHora,
            int duracionMinutos,
            String modalidad,
            String notas) {

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss");
        LocalDateTime fin = fechaHora.plusMinutes(duracionMinutos);

        String titulo = "Entrevista Psicolaboral AquaChile — " + nombreCandidato + " (" + cargo + ")";
        String detalles = "Candidato: " + nombreCandidato
                + "\nCargo: " + cargo + " (" + familiaCargo + ")"
                + "\nSolicitud: #SOL-" + solicitudId
                + (notas != null && !notas.isBlank() ? "\nNotas: " + notas : "");

        return "https://calendar.google.com/calendar/render?action=TEMPLATE"
                + "&text=" + URLEncoder.encode(titulo, StandardCharsets.UTF_8)
                + "&dates=" + fechaHora.format(fmt) + "/" + fin.format(fmt)
                + "&ctz=America/Santiago"
                + "&details=" + URLEncoder.encode(detalles, StandardCharsets.UTF_8)
                + "&location=" + URLEncoder.encode(modalidad, StandardCharsets.UTF_8);
    }

    private String limpiarTextoIcs(String texto) {
        if (texto == null) return "";
        return texto.replace(";", "\\;").replace(",", "\\,").replace("\r", "");
    }

    private String escaparHtml(String texto) {
        if (texto == null) return "";
        return texto.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
    public void enviarCredencialesNuevoUsuario(
            String correoDestino,
            String nombre,
            String correoAcceso,
            String passwordPlano,
            String rol) {

        String asunto = "Credenciales de acceso — Portal de Selección AquaChile";
        if (!validarConfiguracionYDestino(correoDestino, asunto, TipoCorreo.CREDENCIALES_USUARIO, null)) {
            return;
        }

        String html = "<div style='font-family: Segoe UI, Arial, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto;'>"
                + "<div style='background: #0284c7; color: #ffffff; padding: 20px 24px; border-radius: 10px 10px 0 0;'>"
                + "<h2 style='margin: 0;'>Bienvenido/a al Portal de Selección — AquaChile</h2>"
                + "</div>"
                + "<div style='border: 1px solid #e2e8f0; border-top: none; padding: 24px; border-radius: 0 0 10px 10px;'>"
                + "<p>Hola <strong>" + escaparHtml(nombre) + "</strong>,</p>"
                + "<p>Se ha creado tu cuenta en el Portal Psicolaboral de AquaChile con el rol de <strong>"
                + escaparHtml(rol) + "</strong>.</p>"
                + "<div style='background: #f8fafc; border-left: 4px solid #0284c7; padding: 14px 16px; margin: 18px 0;'>"
                + "<p style='margin: 4px 0;'><strong>Correo de acceso:</strong> " + escaparHtml(correoAcceso) + "</p>"
                + "<p style='margin: 4px 0;'><strong>Contraseña temporal:</strong> " + escaparHtml(passwordPlano) + "</p>"
                + "</div>"
                + "<p style='color: #64748b; font-size: 12px; margin-top: 24px;'>"
                + "Mensaje automático del Portal de Selección AquaChile. Por seguridad, no compartas tus credenciales."
                + "</p>"
                + "</div></div>";

        enviarCorreoResend(correoDestino, asunto, html, null, TipoCorreo.CREDENCIALES_USUARIO, null);
    }

    // =====================================================================
    // Correos EFT-E08: aviso al analista, asignación, cambio de etapa y cierre
    // =====================================================================

    /** Aviso interno: llegó una nueva postulación desde el portal público. */
    public void enviarAvisoNuevaPostulacion(
            String correoAnalista,
            String nombreAnalista,
            String nombreCandidato,
            String cargo,
            Long solicitudId) {

        String asunto = "Nueva postulación recibida — " + cargo + " (#SOL-" + solicitudId + ")";
        if (!validarConfiguracionYDestino(correoAnalista, asunto, TipoCorreo.AVISO_NUEVA_POSTULACION, solicitudId)) {
            return;
        }

        String cuerpo = "<p>Hola <strong>" + escaparHtml(nombreAnalista) + "</strong>,</p>"
                + "<p>Ingresó una nueva postulación desde el portal público y quedó en la bandeja de entrada.</p>"
                + cajaDatos("<strong>Postulante:</strong> " + escaparHtml(nombreCandidato) + "<br/>"
                + "<strong>Cargo:</strong> " + escaparHtml(cargo) + "<br/>"
                + "<strong>Código:</strong> #SOL-" + solicitudId + "<br/>"
                + "<strong>Estado:</strong> Nueva postulación")
                + "<p>Ingresa al Portal de Selección para revisarla y asignar un evaluador.</p>";

        enviarCorreoResend(correoAnalista, asunto, plantilla("Nueva postulación — AquaChile", cuerpo),
                null, TipoCorreo.AVISO_NUEVA_POSTULACION, solicitudId);
    }

    /** Aviso al psicólogo/a: se le asignó una solicitud. */
    public void enviarAsignacionEvaluador(
            String correoEvaluador,
            String nombreEvaluador,
            String nombreCandidato,
            String cargo,
            Long solicitudId) {

        String asunto = "Se te asignó una evaluación — " + cargo + " (#SOL-" + solicitudId + ")";
        if (!validarConfiguracionYDestino(correoEvaluador, asunto, TipoCorreo.ASIGNACION_EVALUADOR, solicitudId)) {
            return;
        }

        String cuerpo = "<p>Hola <strong>" + escaparHtml(nombreEvaluador) + "</strong>,</p>"
                + "<p>Se te asignó como responsable de la siguiente evaluación psicolaboral:</p>"
                + cajaDatos("<strong>Postulante:</strong> " + escaparHtml(nombreCandidato) + "<br/>"
                + "<strong>Cargo:</strong> " + escaparHtml(cargo) + "<br/>"
                + "<strong>Código:</strong> #SOL-" + solicitudId)
                + "<p>Revisa el CV y agenda la entrevista desde tu tablero en el Portal de Selección.</p>";

        enviarCorreoResend(correoEvaluador, asunto, plantilla("Nueva asignación — AquaChile", cuerpo),
                null, TipoCorreo.ASIGNACION_EVALUADOR, solicitudId);
    }

    /** Aviso al postulante: su proceso avanzó de etapa. No incluye notas internas ni resultados. */
    public void enviarCambioEtapa(
            String correoDestino,
            String nombreCandidato,
            String cargo,
            Long solicitudId,
            String etapaNueva) {

        String asunto = "Tu postulación avanzó de etapa — " + cargo + " (#SOL-" + solicitudId + ")";
        if (!validarConfiguracionYDestino(correoDestino, asunto, TipoCorreo.CAMBIO_ETAPA, solicitudId)) {
            return;
        }

        String cuerpo = "<p>Hola <strong>" + escaparHtml(nombreCandidato) + "</strong>,</p>"
                + "<p>Te informamos que tu postulación al cargo de <strong>" + escaparHtml(cargo)
                + "</strong> cambió de etapa.</p>"
                + cajaDatos("<strong>Código de seguimiento:</strong> #SOL-" + solicitudId + "<br/>"
                + "<strong>Etapa actual:</strong> " + escaparHtml(etapaNueva))
                + "<p>Te avisaremos por este medio cuando haya novedades. También puedes consultar el estado "
                + "en el portal público con tu RUT y correo.</p>";

        enviarCorreoResend(correoDestino, asunto, plantilla("Actualización de tu postulación — AquaChile", cuerpo),
                null, TipoCorreo.CAMBIO_ETAPA, solicitudId);
    }

    /**
     * Cierre respetuoso del proceso. Solo distingue si continúa o no: nunca envía observaciones
     * del informe psicolaboral (dato sensible).
     */
    public void enviarCierreProceso(
            String correoDestino,
            String nombreCandidato,
            String cargo,
            Long solicitudId,
            boolean aprobado) {

        String asunto = "Resultado de tu proceso de selección — " + cargo + " (AquaChile)";
        if (!validarConfiguracionYDestino(correoDestino, asunto, TipoCorreo.CIERRE_PROCESO, solicitudId)) {
            return;
        }

        String mensaje = aprobado
                ? "<p>Nos alegra informarte que finalizaste la etapa de evaluación psicolaboral para el cargo de <strong>"
                  + escaparHtml(cargo) + "</strong> con un resultado <strong>favorable</strong>.</p>"
                  + "<p>El equipo de Personas de AquaChile se comunicará contigo para coordinar los siguientes pasos.</p>"
                : "<p>Queremos agradecer sinceramente tu interés y el tiempo que dedicaste al proceso de selección para el cargo de <strong>"
                  + escaparHtml(cargo) + "</strong>.</p>"
                  + "<p>Luego de evaluar los antecedentes, en esta oportunidad <strong>no continuarás</strong> en el proceso. "
                  + "Esta decisión responde a los requisitos específicos de este cargo y no es un juicio sobre tu valor profesional.</p>"
                  + "<p>Te invitamos a seguir atento/a a nuevas ofertas en nuestro portal: tus antecedentes serán bienvenidos.</p>";

        String cuerpo = "<p>Hola <strong>" + escaparHtml(nombreCandidato) + "</strong>,</p>"
                + mensaje
                + cajaDatos("<strong>Código de seguimiento:</strong> #SOL-" + solicitudId + "<br/>"
                + "<strong>Estado:</strong> Proceso finalizado")
                + "<p>Gracias por confiar en AquaChile.</p>";

        enviarCorreoResend(correoDestino, asunto, plantilla("Cierre de tu proceso — AquaChile", cuerpo),
                null, TipoCorreo.CIERRE_PROCESO, solicitudId);
    }

    /** Nombre amigable de una etapa del Kanban para mostrar al postulante. */
    public static String nombreEtapa(String estado) {
        if (estado == null) return "En revisión";
        return switch (estado) {
            case "NUEVA_POSTULACION" -> "Postulación recibida";
            case "PENDIENTE" -> "En revisión de antecedentes";
            case "EN_PROCESO" -> "En evaluación psicolaboral";
            case "FINALIZADA" -> "Proceso finalizado";
            default -> estado;
        };
    }

    private String plantilla(String titulo, String cuerpo) {
        return "<div style='font-family: Segoe UI, Arial, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto;'>"
                + "<div style='background: #0284c7; color: #ffffff; padding: 20px 24px; border-radius: 10px 10px 0 0;'>"
                + "<h2 style='margin: 0;'>" + escaparHtml(titulo) + "</h2>"
                + "</div>"
                + "<div style='border: 1px solid #e2e8f0; border-top: none; padding: 24px; border-radius: 0 0 10px 10px;'>"
                + cuerpo
                + "<p style='color: #64748b; font-size: 12px; margin-top: 24px;'>Mensaje automático del Portal de Selección AquaChile.</p>"
                + "</div></div>";
    }

    private String cajaDatos(String contenido) {
        return "<div style='background: #f8fafc; border-left: 4px solid #0284c7; padding: 12px 16px; margin: 18px 0;'>"
                + contenido + "</div>";
    }
}
