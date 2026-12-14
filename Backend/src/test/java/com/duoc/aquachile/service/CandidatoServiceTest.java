package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.CandidatoRequestDTO;
import com.duoc.aquachile.exception.ConflictException;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.model.Candidato;
import com.duoc.aquachile.repository.CandidatoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CandidatoServiceTest {

    @Mock
    private CandidatoRepository candidatoRepository;

    @InjectMocks
    private CandidatoService candidatoService;

    private CandidatoRequestDTO dto;

    @BeforeEach
    void setUp() {
        dto = new CandidatoRequestDTO();
        dto.setNombre("Juan Pérez");
        dto.setRut("12.345.678-9");
        dto.setCorreo("juan@test.cl");
        dto.setTelefono("+56912345678");
        dto.setFechaNacimiento(LocalDate.of(1995, 5, 10));
        dto.setCargoPostulacion("Analista QA");
        dto.setFamiliaCargo("Tecnología");
        dto.setUrlCv("cv/juan.pdf");
    }

    @Test
    void crearCandidato_Nuevo_GuardaCorrectamente() {
        when(candidatoRepository.findByRut("12.345.678-9")).thenReturn(Optional.empty());
        when(candidatoRepository.save(any(Candidato.class))).thenAnswer(inv -> inv.getArgument(0));

        Candidato resultado = candidatoService.crearCandidato(dto);

        assertNotNull(resultado);
        assertEquals("Juan Pérez", resultado.getNombre());
        assertEquals("cv/juan.pdf", resultado.getUrlCv());
        verify(candidatoRepository).save(any(Candidato.class));
    }

    @Test
    void crearCandidato_RutExistente_ReutilizaYActualiza() {
        Candidato existente = new Candidato();
        existente.setId(1L);
        existente.setRut("12.345.678-9");
        existente.setUrlCv("cv/antiguo.pdf");

        when(candidatoRepository.findByRut("12.345.678-9")).thenReturn(Optional.of(existente));
        when(candidatoRepository.save(any(Candidato.class))).thenAnswer(inv -> inv.getArgument(0));

        Candidato resultado = candidatoService.crearCandidato(dto, "cv/nuevo.pdf");

        assertEquals(1L, resultado.getId());
        assertEquals("cv/nuevo.pdf", resultado.getUrlCv());
        assertEquals("Analista QA", resultado.getCargoPostulacion());
    }

    @Test
    void obtenerPorId_Existe_RetornaCandidato() {
        Candidato c = new Candidato();
        c.setId(1L);
        when(candidatoRepository.findById(1L)).thenReturn(Optional.of(c));

        Candidato resultado = candidatoService.obtenerPorId(1L);
        assertEquals(1L, resultado.getId());
    }

    @Test
    void obtenerPorId_NoExiste_LanzaExcepcion() {
        when(candidatoRepository.findById(99L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> candidatoService.obtenerPorId(99L));
    }

    @Test
    void obtenerTodos_RetornaLista() {
        when(candidatoRepository.findAll()).thenReturn(List.of(new Candidato(), new Candidato()));
        assertEquals(2, candidatoService.obtenerTodos().size());
    }

    @Test
    void actualizarCandidato_Exitoso() {
        Candidato existente = new Candidato();
        existente.setId(1L);
        when(candidatoRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(candidatoRepository.findByRut("12.345.678-9")).thenReturn(Optional.of(existente));
        when(candidatoRepository.save(any(Candidato.class))).thenAnswer(inv -> inv.getArgument(0));

        Candidato actualizado = candidatoService.actualizarCandidato(1L, dto);
        assertEquals("Juan Pérez", actualizado.getNombre());
        assertEquals("cv/juan.pdf", actualizado.getUrlCv());
    }

    @Test
    void actualizarCandidato_RutDuplicadoEnOtroId_LanzaConflictException() {
        Candidato existente = new Candidato();
        existente.setId(1L);
        Candidato otro = new Candidato();
        otro.setId(2L);

        when(candidatoRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(candidatoRepository.findByRut("12.345.678-9")).thenReturn(Optional.of(otro));

        assertThrows(ConflictException.class, () -> candidatoService.actualizarCandidato(1L, dto));
    }
}