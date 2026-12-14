package com.duoc.aquachile.model;

/**
 * Estado real de la reserva en Google Calendar.
 * AGENDADA / REPROGRAMADA: evento creado o actualizado en Google con enlace Meet.
 * ERROR_CALENDAR: la API de Google falló o no está configurada; el candidato recibe solo el .ics.
 */
public enum EstadoReserva {
    AGENDADA,
    REPROGRAMADA,
    ERROR_CALENDAR
}