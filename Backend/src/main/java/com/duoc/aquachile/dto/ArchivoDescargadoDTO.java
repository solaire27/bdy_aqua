package com.duoc.aquachile.dto;

/**
 * Bytes de un archivo descargado de la carpeta privada, con su nombre y tipo MIME.
 */
public record ArchivoDescargadoDTO(String nombre, String contentType, byte[] contenido) {
}
