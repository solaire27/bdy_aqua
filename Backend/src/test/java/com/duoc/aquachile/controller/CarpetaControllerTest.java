package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.ArchivoDescargadoDTO;
import com.duoc.aquachile.dto.CarpetaPostulanteDTO;
import com.duoc.aquachile.model.TipoArchivoCarpeta;
import com.duoc.aquachile.service.CarpetaPostulanteService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CarpetaControllerTest {

    @Mock private CarpetaPostulanteService carpetaService;
    @InjectMocks private CarpetaController controller;

    private final CarpetaPostulanteDTO carpeta = new CarpetaPostulanteDTO(1L, "ana_1", true, List.of());

    @Test
    void listarYSubir_delegaEnElServicio() {
        MockMultipartFile f = new MockMultipartFile("archivo", "a.pdf", "application/pdf", "%PDF-".getBytes());
        when(carpetaService.obtenerCarpeta(1L)).thenReturn(carpeta);
        when(carpetaService.subirInforme(1L, f)).thenReturn(carpeta);
        when(carpetaService.subirAnotaciones(1L, f, true)).thenReturn(carpeta);

        assertSame(carpeta, controller.listar(1L).getBody());
        assertSame(carpeta, controller.subirInforme(1L, f).getBody());
        assertSame(carpeta, controller.subirAnotaciones(1L, f, true).getBody());
    }

    @Test
    void descargas_devuelvenAdjuntoSinCache() {
        byte[] bytes = {1, 2};
        when(carpetaService.descargar(1L, TipoArchivoCarpeta.CV)).thenReturn(new ArchivoDescargadoDTO("cv.pdf", "application/pdf", bytes));
        when(carpetaService.descargar(1L, TipoArchivoCarpeta.INFORME)).thenReturn(new ArchivoDescargadoDTO("i.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes));
        when(carpetaService.descargar(1L, TipoArchivoCarpeta.ANOTACIONES)).thenReturn(new ArchivoDescargadoDTO("n.txt", "text/plain", bytes));

        ResponseEntity<byte[]> cv = controller.descargarCv(1L);
        assertEquals(MediaType.APPLICATION_PDF, cv.getHeaders().getContentType());
        assertTrue(cv.getHeaders().getFirst(HttpHeaders.CONTENT_DISPOSITION).contains("attachment"));
        assertEquals("no-store", cv.getHeaders().getCacheControl());
        assertArrayEquals(bytes, cv.getBody());

        assertTrue(controller.descargarInforme(1L).getHeaders().getContentDisposition().getFilename().endsWith(".docx"));
        assertEquals(MediaType.TEXT_PLAIN, controller.descargarAnotaciones(1L).getHeaders().getContentType());
    }
}
