package com.duoc.aquachile.model;

/**
 * Tipo de correo enviado por Resend. Se guarda como texto en `envio_correo.tipo_evento`.
 */
public enum TipoCorreo {
    CONFIRMACION_POSTULACION,
    AVISO_NUEVA_POSTULACION,
    ASIGNACION_EVALUADOR,
    CAMBIO_ETAPA,
    INVITACION_ENTREVISTA,
    REPROGRAMACION_ENTREVISTA,
    CIERRE_PROCESO,
    CREDENCIALES_USUARIO
}
