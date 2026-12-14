package com.duoc.aquachile.service;

import com.duoc.aquachile.exception.ConflictException;
import com.duoc.aquachile.exception.ResourceNotFoundException;
import com.duoc.aquachile.service.integration.AiService;
import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

import static com.duoc.aquachile.service.integration.AiService.COLECCION_PROMPTS;

/**
 * CRUD de la colección promptsCV en MongoDB. Cada documento es la configuración de IA de un cargo
 * y se identifica por el campo "cargo". Se guarda el documento tal como llega (arreglos y
 * subdocumentos incluidos), sin esquema fijo: esa es la diferencia con una tabla relacional.
 */
@Service
public class PromptService {

    private final MongoTemplate mongoTemplate;
    private final AiService aiService;

    public PromptService(MongoTemplate mongoTemplate, AiService aiService) {
        this.mongoTemplate = mongoTemplate;
        this.aiService = aiService;
    }

    public List<Document> listar() {
        List<Document> docs = mongoTemplate.find(new Query().with(Sort.by("cargo")),
                Document.class, COLECCION_PROMPTS);
        docs.forEach(d -> d.remove("_id"));
        return docs;
    }

    public Document crear(Map<String, Object> body) {
        Document doc = limpiar(body);
        String cargo = cargoObligatorio(doc);
        if (mongoTemplate.exists(porCargo(cargo), COLECCION_PROMPTS)) {
            throw new ConflictException("Ya existe un prompt para el cargo " + cargo);
        }
        mongoTemplate.insert(doc, COLECCION_PROMPTS);
        aiService.recargarPrompts();
        doc.remove("_id");
        return doc;
    }

    public Document actualizar(String cargo, Map<String, Object> body) {
        Document doc = limpiar(body);
        doc.putIfAbsent("cargo", cargo);
        cargoObligatorio(doc);
        Document anterior = mongoTemplate.findAndReplace(porCargo(cargo), doc, COLECCION_PROMPTS);
        if (anterior == null) {
            throw new ResourceNotFoundException("No existe un prompt para el cargo " + cargo);
        }
        aiService.recargarPrompts();
        return doc;
    }

    public void eliminar(String cargo) {
        if (mongoTemplate.remove(porCargo(cargo), COLECCION_PROMPTS).getDeletedCount() == 0) {
            throw new ResourceNotFoundException("No existe un prompt para el cargo " + cargo);
        }
        aiService.recargarPrompts();
    }

    private static Query porCargo(String cargo) {
        return Query.query(Criteria.where("cargo").is(cargo));
    }

    private static Document limpiar(Map<String, Object> body) {
        if (body == null) {
            throw new IllegalArgumentException("El documento es obligatorio");
        }
        Document doc = new Document(body);
        doc.remove("_id");
        doc.remove("id");
        return doc;
    }

    private static String cargoObligatorio(Document doc) {
        Object cargo = doc.get("cargo");
        if (!(cargo instanceof String s) || s.isBlank()) {
            throw new IllegalArgumentException("El campo cargo es obligatorio");
        }
        return s;
    }
}
