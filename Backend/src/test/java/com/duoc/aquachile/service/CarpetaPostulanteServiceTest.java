package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.ArchivoDescargadoDTO;
import com.duoc.aquachile.dto.CarpetaPostulanteDTO;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.model.Candidato;
import com.duoc.aquachile.model.SolicitudEvaluacion;
import com.duoc.aquachile.model.TipoArchivoCarpeta;
import com.duoc.aquachile.repository.SolicitudRepository;
import com.duoc.aquachile.service.integration.SupabaseStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CarpetaPostulanteServiceTest {

    private static final byte[] PDF = "%PDF-1.7 contenido".getBytes();
    private static final byte[] DOCX = new byte[]{'P', 'K', 3, 4, 1, 2, 3};

    @Mock private SolicitudRepository solicitudRepository;
    @Mock private SupabaseStorageService storageService;

    private CarpetaPostulanteService service;
    private SolicitudEvaluacion solicitud;

    @BeforeEach
    void setUp() {
        service = new CarpetaPostulanteService(solicitudRepository, storageService, 1);
        Candidato c = new Candidato();
        c.setId(3L);
        c.setNombre("Ana Pérez");
        c.setUrlCv("ana_perez_ab12cd34/cv.pdf");
        solicitud = new SolicitudEvaluacion();
        solicitud.setId(7L);
        solicitud.setCandidato(c);
    }

    private void existeSolicitud() {
        when(solicitudRepository.findById(7L)).thenReturn(Optional.of(solicitud));
    }

    private void guardaDevuelveMisma() {
        when(solicitudRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void subirInforme_pdfValido_seGuardaEnLaMismaCarpetaDelCv() {
        existeSolicitud();
        guardaDevuelveMisma();
        MockMultipartFile f = new MockMultipartFile("archivo", "Informe Final.PDF", "application/pdf", PDF);

        CarpetaPostulanteDTO dto = service.subirInforme(7L, f);

        verify(storageService).subirArchivo("ana_perez_ab12cd34/informe_psicolaboral.pdf", PDF, "application/pdf");
        assertEquals("ana_perez_ab12cd34/informe_psicolaboral.pdf", solicitud.getUrlInforme());
        assertEquals("ana_perez_ab12cd34", dto.getCarpeta());
        CarpetaPostulanteDTO.Archivo informe = dto.getArchivos().get(1);
        assertEquals(TipoArchivoCarpeta.INFORME, informe.getTipo());
        assertTrue(informe.isDisponible());
        assertEquals("/api/solicitudes/7/carpeta/informe", informe.getDescarga());
        assertFalse(dto.getArchivos().get(2).isDisponible());
    }

    @Test
    void subirInforme_docxValido() {
        existeSolicitud();
        guardaDevuelveMisma();
        MockMultipartFile f = new MockMultipartFile("archivo", "informe.docx", null, DOCX);

        service.subirInforme(7L, f);

        verify(storageService).subirArchivo(eq("ana_perez_ab12cd34/informe_psicolaboral.docx"), eq(DOCX),
                eq("application/vnd.openxmlformats-officedocument.wordprocessingml.document"));
    }

    @Test
    void subirInforme_txtNoPermitido() {
        existeSolicitud();
        MockMultipartFile f = new MockMultipartFile("archivo", "informe.txt", "text/plain", "hola".getBytes());

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> service.subirInforme(7L, f));
        assertTrue(ex.getMessage().contains("DOCX, PDF"));
        verifyNoInteractions(storageService);
    }

    @Test
    void subirInforme_extensionPdfConContenidoFalso_seRechaza() {
        existeSolicitud();
        MockMultipartFile f = new MockMultipartFile("archivo", "virus.pdf", "application/pdf", "MZ...".getBytes());

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> service.subirInforme(7L, f));
        assertTrue(ex.getMessage().contains("no corresponde"));
        verify(solicitudRepository, never()).save(any());
    }

    @Test
    void subirInforme_superaTamanoMaximo() {
        existeSolicitud();
        byte[] grande = new byte[1024 * 1024 + 1];
        MockMultipartFile f = new MockMultipartFile("archivo", "informe.pdf", "application/pdf", grande);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> service.subirInforme(7L, f));
        assertTrue(ex.getMessage().contains("1 MB"));
    }

    @Test
    void subirInforme_archivoVacioONulo() {
        existeSolicitud();
        MockMultipartFile vacio = new MockMultipartFile("archivo", "informe.pdf", "application/pdf", new byte[0]);
        assertThrows(IllegalArgumentException.class, () -> service.subirInforme(7L, vacio));
        assertThrows(IllegalArgumentException.class, () -> service.subirInforme(7L, null));
    }

    @Test
    void subirInforme_archivoSinExtension() {
        existeSolicitud();
        MockMultipartFile f = new MockMultipartFile("archivo", "informe", "application/pdf", PDF);
        assertThrows(IllegalArgumentException.class, () -> service.subirInforme(7L, f));
    }

    @Test
    void subirInforme_errorAlLeerArchivo() throws IOException {
        existeSolicitud();
        MultipartFile f = mock(MultipartFile.class);
        when(f.isEmpty()).thenReturn(false);
        when(f.getSize()).thenReturn(10L);
        when(f.getOriginalFilename()).thenReturn("informe.pdf");
        when(f.getBytes()).thenThrow(new IOException("disco"));

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> service.subirInforme(7L, f));
        assertTrue(ex.getMessage().contains("No se pudo leer"));
    }

    @Test
    void subirInforme_solicitudInexistente() {
        when(solicitudRepository.findById(99L)).thenReturn(Optional.empty());
        MockMultipartFile f = new MockMultipartFile("archivo", "informe.pdf", "application/pdf", PDF);
        assertThrows(ResourceNotFoundException.class, () -> service.subirInforme(99L, f));
    }

    @Test
    void subirAnotaciones_sinAutorizacion_seRechazaSinTocarStorage() {
        MockMultipartFile f = new MockMultipartFile("archivo", "notas.txt", "text/plain", "notas".getBytes());

        assertThrows(IllegalArgumentException.class, () -> service.subirAnotaciones(7L, f, false));
        assertThrows(IllegalArgumentException.class, () -> service.subirAnotaciones(7L, f, null));
        verifyNoInteractions(storageService, solicitudRepository);
    }

    @Test
    void subirAnotaciones_conAutorizacion_registraConsentimiento() {
        existeSolicitud();
        guardaDevuelveMisma();
        MockMultipartFile f = new MockMultipartFile("archivo", "transcripcion.txt", "text/plain", "Entrevista...".getBytes());

        CarpetaPostulanteDTO dto = service.subirAnotaciones(7L, f, true);

        verify(storageService).subirArchivo(eq("ana_perez_ab12cd34/anotaciones_entrevista.txt"), any(), eq("text/plain"));
        assertTrue(solicitud.isAutorizacionTranscripcion());
        assertTrue(dto.isAutorizacionTranscripcion());
        assertTrue(dto.getArchivos().get(2).isDisponible());
    }

    @Test
    void subirAnotaciones_txtBinario_seRechaza() {
        existeSolicitud();
        MockMultipartFile f = new MockMultipartFile("archivo", "notas.txt", "text/plain", new byte[]{65, 0, 66});
        assertThrows(IllegalArgumentException.class, () -> service.subirAnotaciones(7L, f, true));
    }

    @Test
    void carpeta_sinCv_reutilizaLaDeOtroArchivo() {
        solicitud.getCandidato().setUrlCv(null);
        solicitud.setUrlAnotaciones("ana_perez_99999999/anotaciones_entrevista.txt");
        assertEquals("ana_perez_99999999", service.carpetaDe(solicitud));
    }

    @Test
    void carpeta_sinNingunArchivo_seCreaUnaNueva() {
        solicitud.getCandidato().setUrlCv(null);
        when(storageService.generarNombreCarpeta("Ana Pérez")).thenReturn("ana_perez_nueva123");
        assertEquals("ana_perez_nueva123", service.carpetaDe(solicitud));
    }

    @Test
    void carpeta_sinCandidato_seCreaUnaGenerica() {
        solicitud.setCandidato(null);
        when(storageService.generarNombreCarpeta(null)).thenReturn("postulante_x");
        assertEquals("postulante_x", service.carpetaDe(solicitud));
    }

    @Test
    void obtenerCarpeta_listaLosTresArchivos() {
        existeSolicitud();
        CarpetaPostulanteDTO dto = service.obtenerCarpeta(7L);

        assertEquals(7L, dto.getSolicitudId());
        assertEquals("ana_perez_ab12cd34", dto.getCarpeta());
        assertEquals(3, dto.getArchivos().size());
        assertTrue(dto.getArchivos().get(0).isDisponible());
        assertEquals("cv.pdf", dto.getArchivos().get(0).getNombre());
        assertNull(dto.getArchivos().get(1).getDescarga());
    }

    @Test
    void obtenerCarpeta_vacia_sinCarpeta() {
        solicitud.setCandidato(null);
        existeSolicitud();
        CarpetaPostulanteDTO dto = service.obtenerCarpeta(7L);
        assertNull(dto.getCarpeta());
        assertTrue(dto.getArchivos().stream().noneMatch(CarpetaPostulanteDTO.Archivo::isDisponible));
    }

    @Test
    void descargar_informe_devuelveBytesYTipo() {
        solicitud.setUrlInforme("ana_perez_ab12cd34/informe_psicolaboral.pdf");
        existeSolicitud();
        when(storageService.descargarArchivo("ana_perez_ab12cd34/informe_psicolaboral.pdf")).thenReturn(PDF);

        ArchivoDescargadoDTO a = service.descargar(7L, TipoArchivoCarpeta.INFORME);

        assertEquals("informe_psicolaboral.pdf", a.nombre());
        assertEquals("application/pdf", a.contentType());
        assertArrayEquals(PDF, a.contenido());
    }

    @Test
    void descargar_cvYAnotaciones() {
        solicitud.setUrlAnotaciones("ana_perez_ab12cd34/anotaciones_entrevista.bin");
        existeSolicitud();
        when(storageService.descargarArchivo(anyString())).thenReturn(new byte[]{1});

        assertEquals("cv.pdf", service.descargar(7L, TipoArchivoCarpeta.CV).nombre());
        assertEquals("application/octet-stream", service.descargar(7L, TipoArchivoCarpeta.ANOTACIONES).contentType());
    }

    @Test
    void descargar_archivoInexistente_404() {
        solicitud.setCandidato(null);
        existeSolicitud();
        assertThrows(ResourceNotFoundException.class, () -> service.descargar(7L, TipoArchivoCarpeta.CV));
        assertThrows(ResourceNotFoundException.class, () -> service.descargar(7L, TipoArchivoCarpeta.INFORME));
        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> service.descargar(7L, TipoArchivoCarpeta.ANOTACIONES));
        assertTrue(ex.getMessage().contains("transcripción"));
    }

    @Test
    void firma_casosBorde() {
        assertFalse(CarpetaPostulanteService.firmaCoincide(new byte[]{'%'}, "pdf"));
        assertFalse(CarpetaPostulanteService.firmaCoincide(PDF, "exe"));
        assertTrue(CarpetaPostulanteService.firmaCoincide(DOCX, "docx"));
    }
}
