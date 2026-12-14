package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.OfertaRequestDTO;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.model.EstadoOferta;
import com.duoc.aquachile.model.Oferta;
import com.duoc.aquachile.repository.OfertaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OfertaServiceTest {

    @Mock
    private OfertaRepository ofertaRepository;

    @InjectMocks
    private OfertaService ofertaService;

    private OfertaRequestDTO dto;

    @BeforeEach
    void setUp() {
        dto = new OfertaRequestDTO();
        dto.setTituloCargo("Ingeniero de Procesos");
        dto.setFamiliaCargo("Operaciones");
        dto.setUbicacion("Puerto Montt");
        dto.setModalidad("Presencial");
        dto.setDescripcion("Gestión de planta");
        dto.setFuncionesPrincipales("Supervisión");
        dto.setRequisitos("Título profesional");
        dto.setBeneficios("Seguro complementario");
        dto.setRangoSalarial("$1.500.000 - $1.800.000");
        dto.setCuposDisponibles(3);
    }

    @Test
    void crearOferta_SinEstado_SePublicaDirecto() {
        when(ofertaRepository.save(any(Oferta.class))).thenAnswer(inv -> inv.getArgument(0));

        Oferta oferta = ofertaService.crearOferta(dto);

        assertEquals("Ingeniero de Procesos", oferta.getTituloCargo());
        assertEquals(3, oferta.getCuposDisponibles());
        assertEquals(EstadoOferta.PUBLICADA, oferta.getEstado());
        assertTrue(oferta.isEstadoActivo());
    }

    @Test
    void crearOferta_ComoBorrador() {
        dto.setEstado(EstadoOferta.BORRADOR);
        when(ofertaRepository.save(any(Oferta.class))).thenAnswer(inv -> inv.getArgument(0));

        Oferta oferta = ofertaService.crearOferta(dto);

        assertEquals(EstadoOferta.BORRADOR, oferta.getEstado());
        assertFalse(oferta.isEstadoActivo());
    }

    @Test
    void crearOferta_PublicarSinCupos_Rechaza() {
        dto.setCuposDisponibles(0);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> ofertaService.crearOferta(dto));
        assertTrue(ex.getMessage().contains("sin cupos"));
        verify(ofertaRepository, never()).save(any());
    }

    @Test
    void crearOferta_BorradorSinCupos_SePermite() {
        dto.setCuposDisponibles(0);
        dto.setEstado(EstadoOferta.BORRADOR);
        when(ofertaRepository.save(any(Oferta.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals(EstadoOferta.BORRADOR, ofertaService.crearOferta(dto).getEstado());
    }

    @Test
    void obtenerTodasYPublicadas_RetornaListas() {
        when(ofertaRepository.findAll()).thenReturn(List.of(new Oferta(), new Oferta()));
        when(ofertaRepository.findByEstadoAndCuposDisponiblesGreaterThan(EstadoOferta.PUBLICADA, 0))
                .thenReturn(List.of(new Oferta()));

        assertEquals(2, ofertaService.obtenerTodas().size());
        assertEquals(1, ofertaService.obtenerPublicadas().size());
    }

    @Test
    void actualizarOferta_MantieneEstadoSiNoViene_YNoEncontrado() {
        Oferta existente = new Oferta();
        existente.setId(1L);
        existente.setEstado(EstadoOferta.BORRADOR);
        when(ofertaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(ofertaRepository.save(any(Oferta.class))).thenAnswer(inv -> inv.getArgument(0));

        Oferta res = ofertaService.actualizarOferta(1L, dto);
        assertEquals("Puerto Montt", res.getUbicacion());
        assertEquals(EstadoOferta.BORRADOR, res.getEstado());

        dto.setEstado(EstadoOferta.PUBLICADA);
        assertEquals(EstadoOferta.PUBLICADA, ofertaService.actualizarOferta(1L, dto).getEstado());

        when(ofertaRepository.findById(99L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> ofertaService.actualizarOferta(99L, dto));
    }

    @Test
    void actualizarOferta_PublicadaQueQuedaSinCupos_SeCierraSola() {
        Oferta existente = new Oferta();
        existente.setId(1L);
        existente.setEstado(EstadoOferta.PUBLICADA);
        existente.setCuposDisponibles(2);
        dto.setCuposDisponibles(0);
        when(ofertaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(ofertaRepository.save(any(Oferta.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals(EstadoOferta.CERRADA, ofertaService.actualizarOferta(1L, dto).getEstado());
    }

    @Test
    void cambiarEstado_PublicarDespublicarCerrar_YEliminar() {
        Oferta existente = new Oferta();
        existente.setId(1L);
        existente.setCuposDisponibles(2);
        when(ofertaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(ofertaRepository.save(any(Oferta.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals(EstadoOferta.PUBLICADA, ofertaService.cambiarEstado(1L, EstadoOferta.PUBLICADA).getEstado());
        assertEquals(EstadoOferta.BORRADOR, ofertaService.cambiarEstado(1L, EstadoOferta.BORRADOR).getEstado());
        assertEquals(EstadoOferta.CERRADA, ofertaService.cambiarEstado(1L, EstadoOferta.CERRADA).getEstado());

        ofertaService.eliminarOferta(1L);
        verify(ofertaRepository).delete(existente);

        when(ofertaRepository.findById(99L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> ofertaService.cambiarEstado(99L, EstadoOferta.CERRADA));
        assertThrows(ResourceNotFoundException.class, () -> ofertaService.eliminarOferta(99L));
    }

    @Test
    void cambiarEstado_SinEstadoOPublicarSinCupos_Rechaza() {
        assertThrows(IllegalArgumentException.class, () -> ofertaService.cambiarEstado(1L, null));

        Oferta cerrada = new Oferta();
        cerrada.setEstado(EstadoOferta.CERRADA);
        cerrada.setCuposDisponibles(0);
        when(ofertaRepository.findById(2L)).thenReturn(Optional.of(cerrada));
        assertThrows(IllegalArgumentException.class, () -> ofertaService.cambiarEstado(2L, EstadoOferta.PUBLICADA));
    }
}
