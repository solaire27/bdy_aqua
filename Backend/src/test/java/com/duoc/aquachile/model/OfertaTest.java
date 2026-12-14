package com.duoc.aquachile.model;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class OfertaTest {

    private final ObjectMapper mapper = JsonMapper.builder().addModule(new JavaTimeModule()).build();

    @Test
    void porDefecto_esBorrador_yAlGuardarSincronizaEstadoActivo() {
        Oferta o = new Oferta();
        assertEquals(EstadoOferta.BORRADOR, o.getEstado());

        o.onCreate();
        assertNotNull(o.getFechaPublicacion());
        assertEquals(false, ReflectionTestUtils.getField(o, "estadoActivoLegacy"));

        o.setEstado(EstadoOferta.PUBLICADA);
        o.sincronizarEstadoActivo();
        assertEquals(true, ReflectionTestUtils.getField(o, "estadoActivoLegacy"));
    }

    @Test
    void json_exponeEstadoYEstadoActivoCalculado_peroNoLaColumnaAntigua() throws Exception {
        Oferta o = new Oferta();
        o.setEstado(EstadoOferta.PUBLICADA);

        String json = mapper.writeValueAsString(o);

        assertTrue(json.contains("\"estado\":\"PUBLICADA\""));
        assertTrue(json.contains("\"estadoActivo\":true"));
        assertFalse(json.contains("estadoActivoLegacy"));
    }
}
