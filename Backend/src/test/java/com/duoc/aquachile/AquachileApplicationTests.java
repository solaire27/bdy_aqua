package com.duoc.aquachile;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Arranca el contexto completo de Spring (igual que en Railway) con una base H2 en memoria.
 * Si algún bean no se puede crear (constructor ambiguo, propiedad faltante, etc.) este test falla
 * en local antes de llegar al despliegue.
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

	@Test
	void contextLoads() {
	}

}
