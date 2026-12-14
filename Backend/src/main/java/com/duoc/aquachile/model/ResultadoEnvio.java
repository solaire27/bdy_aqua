package com.duoc.aquachile.model;

/**
 * Resultado de un intento de envío (`envio_correo.resultado`).
 * OMITIDO = no se llamó a Resend (falta RESEND_API_KEY), se informa el estado real.
 */
public enum ResultadoEnvio {
    ENVIADO,
    ERROR,
    OMITIDO
}
