package com.duoc.aquachile.controller;

import com.duoc.aquachile.service.PromptService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.bson.Document;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/prompts")
@PreAuthorize("hasAnyRole('ADMIN','PSICOLOGO')")
@Tag(name = "Prompts IA", description = "CRUD de la colección promptsCV en MongoDB (un documento por cargo)")
public class PromptController {

    private final PromptService promptService;

    public PromptController(PromptService promptService) {
        this.promptService = promptService;
    }

    @Operation(summary = "Lista todos los documentos de promptsCV")
    @GetMapping
    public List<Document> listar() {
        return promptService.listar();
    }

    @Operation(summary = "Crea el documento de un cargo (409 si el cargo ya existe)")
    @PostMapping
    public ResponseEntity<Document> crear(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(promptService.crear(body));
    }

    @Operation(summary = "Reemplaza el documento del cargo")
    @PutMapping("/{cargo}")
    public Document actualizar(@PathVariable String cargo, @RequestBody Map<String, Object> body) {
        return promptService.actualizar(cargo, body);
    }

    @Operation(summary = "Elimina el documento del cargo")
    @DeleteMapping("/{cargo}")
    public ResponseEntity<Void> eliminar(@PathVariable String cargo) {
        promptService.eliminar(cargo);
        return ResponseEntity.noContent().build();
    }
}
