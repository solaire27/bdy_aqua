package com.duoc.aquachile.service.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.bson.Document;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AiServiceTest {

    @Mock
    private RestTemplate restTemplate;

    @Mock
    private MongoTemplate mongoTemplate;

    private AiService aiService;

    @BeforeEach
    void setUp() {
        aiService = new AiService(new ObjectMapper(), mongoTemplate);
        ReflectionTestUtils.setField(aiService, "restTemplate", restTemplate);
        ReflectionTestUtils.setField(aiService, "openRouterApiKey", "sk-or-test-key");
        ReflectionTestUtils.setField(aiService, "supabaseUrl", "https://test.supabase.co");
        ReflectionTestUtils.setField(aiService, "serviceRoleKey", "service-role-key");
        aiService.cargarPrompts();
    }

    private byte[] crearPdfDePrueba(String texto) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(PDType1Font.HELVETICA, 12);
                cs.newLineAtOffset(50, 700);
                cs.showText(texto);
                cs.endText();
            }
            doc.save(baos);
            return baos.toByteArray();
        }
    }

    @Test
    void evaluarCvConIA_SinApiKey_RetornaMensajeError() {
        ReflectionTestUtils.setField(aiService, "openRouterApiKey", "");
        String resultado = aiService.evaluarCvConIA("juan_123/cv.pdf", "Analista QA");
        assertTrue(resultado.contains("OPENROUTER_API_KEY no configurada"));
    }

    @Test
    void evaluarCvConIA_FallaDescargaSupabase_RetornaError() {
        when(restTemplate.exchange(anyString(), eq(HttpMethod.GET), any(HttpEntity.class), eq(byte[].class)))
                .thenReturn(new ResponseEntity<>(null, HttpStatus.NOT_FOUND));

        String resultado = aiService.evaluarCvConIA("juan_123/cv.pdf", "Analista QA");
        assertTrue(resultado.contains("No se pudo descargar el CV"));
    }

    @Test
    void evaluarCvConIA_PdfCorrupto_RetornaErrorLectura() {
        when(restTemplate.exchange(anyString(), eq(HttpMethod.GET), any(HttpEntity.class), eq(byte[].class)))
                .thenReturn(new ResponseEntity<>("no-es-un-pdf".getBytes(), HttpStatus.OK));

        String resultado = aiService.evaluarCvConIA("juan_123/cv.pdf", "Analista QA");
        assertTrue(resultado.contains("Error al leer el archivo PDF"));
    }

    @Test
    @SuppressWarnings("rawtypes")
    void evaluarCvConIA_FlujoExitoso_RetornaRespuestaDeIa() throws Exception {
        byte[] pdfBytes = crearPdfDePrueba("Experiencia en acuicultura y control de calidad 5 anios");

        when(restTemplate.exchange(anyString(), eq(HttpMethod.GET), any(HttpEntity.class), eq(byte[].class)))
                .thenReturn(new ResponseEntity<>(pdfBytes, HttpStatus.OK));

        Map<String, Object> apiResponse = Map.of(
                "model", "nvidia/nemotron-3.5-lightning:free",
                "choices", List.of(Map.of("message", Map.of("content", "Puntaje orientativo: 8/10")))
        );

        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(Map.class)))
                .thenReturn(new ResponseEntity<>(apiResponse, HttpStatus.OK));

        String resultado = aiService.evaluarCvConIA("juan_123/cv.pdf", "Cargo Inexistente");
        assertEquals("Puntaje orientativo: 8/10", resultado);
    }

    @Test
    @SuppressWarnings("rawtypes")
    void evaluarCvConIA_RespuestaSinChoices_RetornaMensajeFallback() throws Exception {
        byte[] pdfBytes = crearPdfDePrueba("CV valido");

        when(restTemplate.exchange(anyString(), eq(HttpMethod.GET), any(HttpEntity.class), eq(byte[].class)))
                .thenReturn(new ResponseEntity<>(pdfBytes, HttpStatus.OK));

        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(Map.class)))
                .thenReturn(new ResponseEntity<>(Map.of("error", "sin choices"), HttpStatus.OK));

        String resultado = aiService.evaluarCvConIA("juan_123/cv.pdf", "Cargo Prueba");
        assertTrue(resultado.contains("No se recibió respuesta válida"));
    }

    @Test
    void cargarPrompts_ColeccionVacia_SiembraConLos15CargosDelJson() {
        // setUp ya llamó a cargarPrompts() con el mock vacío (estimatedCount = 0)
        verify(mongoTemplate).insert(argThat((java.util.Collection<Document> docs) -> docs.size() == 15), eq("promptsCV"));
    }

    @Test
    void recargarPrompts_LeeDesdeMongoYLimpiaLosCargosEliminados() {
        when(mongoTemplate.findAll(Document.class, "promptsCV"))
                .thenReturn(List.of(new Document("cargo", "Jefe de Planta").append("modelo_ia_objetivo", "x"),
                        new Document("cargo", "Operario de Planta")))
                .thenReturn(List.of(new Document("cargo", "Jefe de Planta")));

        aiService.recargarPrompts();
        assertEquals(2, aiService.cantidadPrompts());

        aiService.recargarPrompts();
        assertEquals(1, aiService.cantidadPrompts());
    }
}
