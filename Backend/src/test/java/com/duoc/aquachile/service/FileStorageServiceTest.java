package com.duoc.aquachile.service;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import static org.junit.jupiter.api.Assertions.*;

class FileStorageServiceTest {

    private final FileStorageService fileStorageService = new FileStorageService();

    @Test
    void guardarArchivo_Vacio_RetornaNull() throws IOException {
        MockMultipartFile vacio = new MockMultipartFile("file", "cv.pdf", "application/pdf", new byte[0]);
        assertNull(fileStorageService.guardarArchivo(vacio));
    }

    @Test
    void guardarArchivo_ConContenido_GuardaYEliminaTemporal() throws IOException {
        MockMultipartFile archivo = new MockMultipartFile(
                "file", "curriculum.pdf", "application/pdf", "Contenido PDF de prueba".getBytes()
        );

        String rutaGuardada = fileStorageService.guardarArchivo(archivo);

        assertNotNull(rutaGuardada);
        assertTrue(rutaGuardada.contains("curriculum.pdf"));
        Path path = Paths.get(rutaGuardada);
        assertTrue(Files.exists(path));

        // Limpieza del archivo de prueba para no ensuciar el repositorio
        Files.deleteIfExists(path);
    }
}