package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.EvaluacionRequestDTO;
import com.duoc.aquachile.model.Evaluacion;
import com.duoc.aquachile.service.EvaluacionService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EvaluacionControllerTest {

    @Mock private EvaluacionService evaluacionService;
    @InjectMocks private EvaluacionController controller;

    @Test
    void registrar_RetornaCreated() {
        EvaluacionRequestDTO dto = new EvaluacionRequestDTO();
        Evaluacion ev = new Evaluacion();
        ev.setId(1L);

        when(evaluacionService.registrarEvaluacion(dto)).thenReturn(ev);

        var res = controller.registrar(dto);
        assertEquals(HttpStatus.CREATED, res.getStatusCode());
        assertEquals(1L, res.getBody().getId());
    }
}