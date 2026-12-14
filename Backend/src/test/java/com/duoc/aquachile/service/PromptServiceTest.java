package com.duoc.aquachile.service;

import com.duoc.aquachile.exception.ConflictException;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.service.integration.AiService;
import com.mongodb.client.result.DeleteResult;
import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PromptServiceTest {

    @Mock private MongoTemplate mongoTemplate;
    @Mock private AiService aiService;
    @InjectMocks private PromptService promptService;

    @Test
    void crear_CargoNuevo_InsertaSinIdYRecargaElMapa() {
        when(mongoTemplate.exists(any(Query.class), eq("promptsCV"))).thenReturn(false);

        Document creado = promptService.crear(Map.of("cargo", "Buzo", "_id", "x", "palabras_clave", java.util.List.of("buceo")));

        assertEquals("Buzo", creado.get("cargo"));
        assertFalse(creado.containsKey("_id"));
        verify(mongoTemplate).insert(any(Document.class), eq("promptsCV"));
        verify(aiService).recargarPrompts();
    }

    @Test
    void crear_CargoRepetido_Lanza409() {
        when(mongoTemplate.exists(any(Query.class), eq("promptsCV"))).thenReturn(true);
        assertThrows(ConflictException.class, () -> promptService.crear(Map.of("cargo", "Buzo")));
        verify(aiService, never()).recargarPrompts();
    }

    @Test
    void crear_SinCargo_Lanza400() {
        assertThrows(IllegalArgumentException.class, () -> promptService.crear(Map.of("familia_cargo", "Operativo")));
    }

    @Test
    void actualizar_CargoInexistente_Lanza404() {
        when(mongoTemplate.findAndReplace(any(Query.class), any(Document.class), eq("promptsCV"))).thenReturn(null);
        assertThrows(ResourceNotFoundException.class, () -> promptService.actualizar("Nadie", Map.of("cargo", "Nadie")));
    }

    @Test
    void eliminar_Existente_RecargaElMapa() {
        when(mongoTemplate.remove(any(Query.class), eq("promptsCV"))).thenReturn(DeleteResult.acknowledged(1));
        promptService.eliminar("Buzo");
        verify(aiService).recargarPrompts();
    }

    @Test
    void eliminar_Inexistente_Lanza404() {
        when(mongoTemplate.remove(any(Query.class), eq("promptsCV"))).thenReturn(DeleteResult.acknowledged(0));
        assertThrows(ResourceNotFoundException.class, () -> promptService.eliminar("Nadie"));
    }
}
