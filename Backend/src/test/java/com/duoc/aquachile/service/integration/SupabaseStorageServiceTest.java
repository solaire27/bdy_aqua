package com.duoc.aquachile.service.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SupabaseStorageServiceTest {

    @Mock
    private RestTemplate restTemplate;

    private SupabaseStorageService storageService;

    @BeforeEach
    void setUp() {
        storageService = new SupabaseStorageService();
        ReflectionTestUtils.setField(storageService, "restTemplate", restTemplate);
        ReflectionTestUtils.setField(storageService, "supabaseUrl", "https://test.supabase.co");
        ReflectionTestUtils.setField(storageService, "serviceRoleKey", "service-role-key");
    }

    @Test
    void subirCv_PdfValido_RetornaRutaCarpeta() {
        MockMultipartFile pdf = new MockMultipartFile(
                "cv", "Mi Curriculum.pdf", "application/pdf", "contenido pdf".getBytes()
        );

        when(restTemplate.exchange(anyString(), eq(HttpMethod.POST), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{\"Key\":\"ok\"}", HttpStatus.OK));

        String ruta = storageService.subirCv(pdf, "José Pérez");

        assertNotNull(ruta);
        assertTrue(ruta.startsWith("jose_perez_"));
        assertTrue(ruta.endsWith("/Mi_Curriculum.pdf"));
    }

    @Test
    void subirCv_ValidacionesArchivo_LanzanIllegalArgumentException() {
        MockMultipartFile vacio = new MockMultipartFile("cv", "cv.pdf", "application/pdf", new byte[0]);
        assertThrows(IllegalArgumentException.class, () -> storageService.subirCv(vacio, "Juan"));

        byte[] seisMb = new byte[6 * 1024 * 1024];
        MockMultipartFile pesado = new MockMultipartFile("cv", "cv.pdf", "application/pdf", seisMb);
        assertThrows(IllegalArgumentException.class, () -> storageService.subirCv(pesado, "Juan"));

        MockMultipartFile exe = new MockMultipartFile("cv", "virus.exe", "application/octet-stream", "123".getBytes());
        assertThrows(IllegalArgumentException.class, () -> storageService.subirCv(exe, "Juan"));
    }

    @Test
    void descargarCv_ExitosoYError() {
        byte[] esperado = "PDF_BYTES".getBytes();
        when(restTemplate.exchange(anyString(), eq(HttpMethod.GET), any(HttpEntity.class), eq(byte[].class)))
                .thenReturn(new ResponseEntity<>(esperado, HttpStatus.OK));

        byte[] resultado = storageService.descargarCv("jose_123/cv.pdf");
        assertArrayEquals(esperado, resultado);

        when(restTemplate.exchange(anyString(), eq(HttpMethod.GET), any(HttpEntity.class), eq(byte[].class)))
                .thenReturn(new ResponseEntity<>(null, HttpStatus.NOT_FOUND));

        assertThrows(RuntimeException.class, () -> storageService.descargarCv("no_existe.pdf"));
    }

    @Test
    void subirArchivo_usaUpsertYRutaExacta() {
        when(restTemplate.exchange(anyString(), eq(HttpMethod.POST), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("{}", HttpStatus.OK));

        String ruta = storageService.subirArchivo("ana_1/informe_psicolaboral.pdf", new byte[]{1}, "application/pdf");

        assertEquals("ana_1/informe_psicolaboral.pdf", ruta);
        org.mockito.ArgumentCaptor<HttpEntity> captor = org.mockito.ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).exchange(eq("https://test.supabase.co/storage/v1/object/cv_candidatos/ana_1/informe_psicolaboral.pdf"),
                eq(HttpMethod.POST), captor.capture(), eq(String.class));
        assertEquals("true", captor.getValue().getHeaders().getFirst("x-upsert"));
    }

    @Test
    void subirArchivo_errorDeSupabase() {
        when(restTemplate.exchange(anyString(), eq(HttpMethod.POST), any(HttpEntity.class), eq(String.class)))
                .thenReturn(new ResponseEntity<>("err", HttpStatus.BAD_REQUEST));
        RuntimeException ex = assertThrows(RuntimeException.class,
                () -> storageService.subirArchivo("a/b.txt", new byte[]{1}, "text/plain"));
        assertTrue(ex.getMessage().contains("Error al subir el archivo"));
    }

    @Test
    void descargarArchivo_yNombreCarpeta() {
        when(restTemplate.exchange(anyString(), eq(HttpMethod.GET), any(HttpEntity.class), eq(byte[].class)))
                .thenReturn(new ResponseEntity<>(new byte[]{7}, HttpStatus.OK));
        assertArrayEquals(new byte[]{7}, storageService.descargarArchivo("a/b.pdf"));

        assertTrue(storageService.generarNombreCarpeta("José Pérez").matches("jose_perez_[0-9a-f]{8}"));
        assertTrue(storageService.generarNombreCarpeta(" ").startsWith("postulante_"));
        assertTrue(storageService.generarNombreCarpeta(null).startsWith("postulante_"));
    }

    @Test
    void autenticar_ClaveSecretaNueva_SoloApikey() {
        org.springframework.http.HttpHeaders h = new org.springframework.http.HttpHeaders();
        SupabaseStorageService.autenticar(h, " sb_secret_abc ");
        assertEquals("sb_secret_abc", h.getFirst("apikey"));
        assertNull(h.getFirst(org.springframework.http.HttpHeaders.AUTHORIZATION));
    }

    @Test
    void autenticar_ClaveLegacyJwt_ApikeyYBearer() {
        org.springframework.http.HttpHeaders h = new org.springframework.http.HttpHeaders();
        SupabaseStorageService.autenticar(h, "eyJhbGciOi.x.y");
        assertEquals("eyJhbGciOi.x.y", h.getFirst("apikey"));
        assertEquals("Bearer eyJhbGciOi.x.y", h.getFirst(org.springframework.http.HttpHeaders.AUTHORIZATION));
    }
}
