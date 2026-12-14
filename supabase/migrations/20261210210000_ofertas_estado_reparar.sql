-- EFT-E06: el backend pasa a usar ofertas.estado (BORRADOR / PUBLICADA / CERRADA).
--
-- 1) Ofertas creadas por el backend ANTERIOR después de la migración 20261209134000 quedaron con
--    estado = 'BORRADOR' (el DEFAULT de la columna) aunque estaban activas (estado_activo = TRUE).
--    Se corrigen a PUBLICADA. Es seguro correrla antes o después de desplegar el backend nuevo:
--    el backend nuevo mantiene estado_activo = (estado = 'PUBLICADA'), así que un borrador real
--    nunca tiene estado_activo = TRUE.
UPDATE ofertas
SET estado = 'PUBLICADA'
WHERE estado = 'BORRADOR' AND estado_activo = TRUE;

-- 2) Regla EFT-E06: una oferta sin cupos no puede estar publicada.
UPDATE ofertas
SET estado = 'CERRADA', estado_activo = FALSE
WHERE estado = 'PUBLICADA' AND cupos_disponibles <= 0;

-- 3) estado_activo se conserva (sincronizada desde Java) para poder volver atrás sin inconsistencias.
--    Cuando el front ya use "estado", se puede eliminar:
--      ALTER TABLE ofertas DROP COLUMN estado_activo;   -- y quitar estadoActivoLegacy de Oferta.java
ALTER TABLE ofertas ALTER COLUMN estado_activo SET DEFAULT FALSE;
