-- Migración consolidada EFT: tablas reserva, envio_correo e historial_estado

CREATE TABLE IF NOT EXISTS reserva (
                                       id BIGSERIAL PRIMARY KEY,
                                       solicitud_id BIGINT NOT NULL UNIQUE REFERENCES solicitud_evaluacion(id) ON DELETE CASCADE,
    evento_google_id VARCHAR(255) NOT NULL,
    fecha_entrevista TIMESTAMP NOT NULL,
    duracion_minutos INTEGER NOT NULL DEFAULT 45,
    estado VARCHAR(50) NOT NULL DEFAULT 'AGENDADA',
    url_meet VARCHAR(500),
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE IF NOT EXISTS envio_correo (
                                            id BIGSERIAL PRIMARY KEY,
                                            solicitud_id BIGINT REFERENCES solicitud_evaluacion(id) ON DELETE SET NULL,
    destinatario VARCHAR(150) NOT NULL,
    tipo_evento VARCHAR(80) NOT NULL,
    asunto VARCHAR(255) NOT NULL,
    resultado VARCHAR(30) NOT NULL,
    mensaje_error TEXT,
    fecha_envio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

-- 1. OFERTAS: agregar columna 'estado' manteniendo 'estado_activo' hasta migrar Java
ALTER TABLE ofertas
    ADD COLUMN IF NOT EXISTS estado VARCHAR(20) NOT NULL DEFAULT 'BORRADOR';

DO $$
BEGIN
   IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'ofertas' AND column_name = 'estado_activo'
   ) THEN
    EXECUTE 'UPDATE ofertas SET estado = CASE WHEN estado_activo = TRUE THEN ''PUBLICADA'' ELSE ''CERRADA'' END';
  END IF;
END $$;

ALTER TABLE ofertas DROP CONSTRAINT IF EXISTS chk_ofertas_estado;
ALTER TABLE ofertas
  ADD CONSTRAINT chk_ofertas_estado
  CHECK (estado IN ('BORRADOR', 'PUBLICADA', 'CERRADA'));

-- 2. BITÁCORA: reemplazar historial_estado por bitacora_solicitud
DROP TABLE IF EXISTS historial_estado;

CREATE TABLE IF NOT EXISTS bitacora_solicitud (
                                                  id BIGSERIAL PRIMARY KEY,
                                                  solicitud_id BIGINT NOT NULL REFERENCES solicitud_evaluacion(id) ON DELETE CASCADE,
    usuario_id BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
    tipo_evento VARCHAR(30) NOT NULL CHECK (tipo_evento IN ('CAMBIO_ESTADO', 'ASIGNACION', 'AGENDAMIENTO', 'CIERRE')),
    estado_anterior VARCHAR(50),
    estado_nuevo VARCHAR(50),
    observacion TEXT,
    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

CREATE INDEX IF NOT EXISTS idx_bitacora_solicitud_id ON bitacora_solicitud(solicitud_id);
CREATE INDEX IF NOT EXISTS idx_bitacora_usuario_id ON bitacora_solicitud(usuario_id);

-- 3. CARPETA: mover columnas desde candidatos hacia solicitud_evaluacion
ALTER TABLE candidatos
DROP COLUMN IF EXISTS url_informe,
  DROP COLUMN IF EXISTS url_anotaciones,
  DROP COLUMN IF EXISTS autorizacion_transcripcion;

ALTER TABLE solicitud_evaluacion
    ADD COLUMN IF NOT EXISTS url_informe VARCHAR(255),
    ADD COLUMN IF NOT EXISTS url_anotaciones VARCHAR(255),
    ADD COLUMN IF NOT EXISTS autorizacion_transcripcion BOOLEAN NOT NULL DEFAULT FALSE;
