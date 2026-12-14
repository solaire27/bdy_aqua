-- Permite registrar reservas cuyo evento de Google Calendar no pudo crearse (estado ERROR_CALENDAR).
ALTER TABLE IF EXISTS reserva ALTER COLUMN evento_google_id DROP NOT NULL;