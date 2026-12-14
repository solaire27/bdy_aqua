package com.duoc.aquachile.service;

import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

class DespuesDelCommitTest {

    @Test
    void sinTransaccion_EjecutaDeInmediato() throws InterruptedException {
        CountDownLatch latch = new CountDownLatch(1);
        DespuesDelCommit.ejecutar(latch::countDown);
        assertTrue(latch.await(2, TimeUnit.SECONDS));
    }

    @Test
    void conTransaccion_EsperaAlCommit() throws InterruptedException {
        CountDownLatch latch = new CountDownLatch(1);
        TransactionSynchronizationManager.initSynchronization();
        try {
            DespuesDelCommit.ejecutar(latch::countDown);
            // Antes del commit no se ejecuta
            assertFalse(latch.await(200, TimeUnit.MILLISECONDS));

            // Simula el commit
            for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
                sync.afterCommit();
            }
            assertTrue(latch.await(2, TimeUnit.SECONDS));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }
}
