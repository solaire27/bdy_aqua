package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.BitacoraResponseDTO;
import com.duoc.aquachile.model.EnvioCorreo;
import com.duoc.aquachile.model.ResultadoEnvio;
import com.duoc.aquachile.repository.EnvioCorreoRepository;
import com.duoc.aquachile.service.BitacoraService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TrazabilidadControllerTest {

    @Mock private BitacoraService bitacoraService;
    @Mock private EnvioCorreoRepository envioCorreoRepository;

    @InjectMocks
    private TrazabilidadController controller;

    @Test
    void bitacora_DevuelveListaDelServicio() {
        BitacoraResponseDTO dto = new BitacoraResponseDTO();
        dto.setTipoEvento("ASIGNACION");
        when(bitacoraService.listarPorSolicitud(10L)).thenReturn(List.of(dto));

        ResponseEntity<List<BitacoraResponseDTO>> res = controller.bitacora(10L);

        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals("ASIGNACION", res.getBody().get(0).getTipoEvento());
    }

    @Test
    void correos_DevuelveLogDeLaSolicitud() {
        EnvioCorreo log = new EnvioCorreo();
        log.setResultado(ResultadoEnvio.ENVIADO);
        when(envioCorreoRepository.findBySolicitudIdOrderByFechaEnvioDesc(10L)).thenReturn(List.of(log));

        ResponseEntity<List<EnvioCorreo>> res = controller.correos(10L);

        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(ResultadoEnvio.ENVIADO, res.getBody().get(0).getResultado());
    }
}
