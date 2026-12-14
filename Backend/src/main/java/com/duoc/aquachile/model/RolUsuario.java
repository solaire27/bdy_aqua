package com.duoc.aquachile.model;

/**
 * Roles internos. JEFATURA (EFT-E10) es de solo consulta: puede leer solicitudes, bitácora y métricas,
 * pero cualquier escritura (POST/PUT/PATCH/DELETE) le responde 403 (ver SecurityConfig).
 * En la BD `usuarios.rol` es VARCHAR sin CHECK, por eso no hace falta migración.
 */
public enum RolUsuario {
    ADMIN,
    PSICOLOGO,
    ANALISTA,
    JEFATURA
}