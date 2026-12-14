-- Migración: Carpeta de postulante (informe psicolaboral, anotaciones y autorización de transcripción)
ALTER TABLE candidatos
    ADD COLUMN IF NOT EXISTS url_informe VARCHAR(255),
    ADD COLUMN IF NOT EXISTS url_anotaciones VARCHAR(255),
    ADD COLUMN IF NOT EXISTS autorizacion_transcripcion BOOLEAN NOT NULL DEFAULT FALSE;