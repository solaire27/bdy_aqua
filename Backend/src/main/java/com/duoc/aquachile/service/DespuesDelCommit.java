package com.duoc.aquachile.service;

import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.concurrent.CompletableFuture;

/**
 * Ejecuta una tarea (ej. enviar un correo) en segundo plano, pero SOLO cuando la transacción
 * actual ya hizo commit. Así:
 *  - no se envía un correo si la operación falló y se hizo rollback;
 *  - el log en `envio_correo` (FK a solicitud) no choca con una solicitud que aún no existe en la BD.
 * Si no hay transacción activa (ej. en tests unitarios), se ejecuta de inmediato en segundo plano.
 */
public final class DespuesDelCommit {

    private DespuesDelCommit() {
    }

    public static void ejecutar(Runnable tarea) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    CompletableFuture.runAsync(tarea);
                }
            });
        } else {
            CompletableFuture.runAsync(tarea);
        }
    }
}
