package com.duoc.aquachile.config;

import com.duoc.aquachile.security.JwtFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtFilter jwtFilter;

    public SecurityConfig(JwtFilter jwtFilter) {
        this.jwtFilter = jwtFilter;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // 1. Endpoints públicos de la API
                        .requestMatchers(
                                "/api/auth/**",
                                "/api/postulaciones/public/**",
                                "/api/ofertas/public",
                                "/api/solicitudes/estado",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/v3/api-docs/**"
                        ).permitAll()
                        // 2. Lecturas (GET) de la API: cualquier usuario con JWT válido; cada endpoint
                        //    restringe además por rol con @PreAuthorize.
                        .requestMatchers(HttpMethod.GET, "/api/**").authenticated()
                        // 3. Escrituras (POST/PUT/PATCH/DELETE): nunca JEFATURA (rol de solo consulta, EFT-E10).
                        //    Es una segunda barrera además de @PreAuthorize: si mañana alguien agrega un
                        //    endpoint de escritura y olvida la anotación, JEFATURA igual recibe 403.
                        .requestMatchers("/api/**").hasAnyRole("ADMIN", "PSICOLOGO", "ANALISTA")
                        // 4. Permitir el frontend (index.html, /assets/** y rutas de React)
                        .anyRequest().permitAll()
                )
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public org.springframework.security.crypto.password.PasswordEncoder passwordEncoder() {
        return new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder();
    }
}