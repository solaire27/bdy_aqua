package com.duoc.aquachile;

import org.junit.jupiter.api.Test;

import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;

/**
 * Arranca el contexto completo de Spring (igual que en Railway) con una base H2 en memoria.
 * Si algún bean no se puede crear (constructor ambiguo, propiedad faltante, etc.) este test falla
 * en local antes de llegar al despliegue.
 * MongoTemplate va simulado: así el test no necesita un Mongo corriendo, y la siembra de
 * prompts del @PostConstruct de AiService se ejecuta contra el mock (colección "vacía").
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:aquachile;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=clave-de-prueba-solo-para-tests-0123456789-abcdefghij",
        "supabase.project.url=http://localhost",
        "supabase.service.role.key=test"
})
class AquachileApplicationTests {

	@MockBean
	private MongoTemplate mongoTemplate;

	// La auto-configuración de Mongo crea un GridFsTemplate a partir del MongoTemplate; con el
	// mock no puede, así que también va simulado (la app no usa GridFS).
	@MockBean
	private GridFsTemplate gridFsTemplate;

	@Test
	void contextLoads() {
		// Colección vacía al arrancar: AiService debe sembrarla con prompts_cv.json
		verify(mongoTemplate).insert(anyCollection(), eq("promptsCV"));
	}

}
