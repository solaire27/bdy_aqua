package com.duoc.aquachile.model;

/**
 * Ciclo de vida de una oferta (EFT-E06).
 * BORRADOR: guardada pero no visible en el portal.
 * PUBLICADA: visible en /api/ofertas/public (si además tiene cupos > 0).
 * CERRADA: proceso terminado (manualmente o porque los cupos llegaron a 0).
 */
public enum EstadoOferta {
    BORRADOR,
    PUBLICADA,
    CERRADA
}
