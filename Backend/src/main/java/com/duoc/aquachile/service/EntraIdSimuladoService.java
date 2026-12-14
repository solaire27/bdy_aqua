package com.duoc.aquachile.service;

import com.duoc.aquachile.dto.EntraIdTokenResponseDTO;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.repository.UsuarioRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Simulación funcional de inicio de sesión con Microsoft Entra ID (Req. 14 / EFT-E05).
 *
 * Reproduce las dos piezas del flujo real (OpenID Connect):
 * 1. {@link #autorizar}: hace de "Microsoft". Valida la cuenta corporativa y emite un id_token firmado
 *    con RS256 y los mismos claims que Entra ID (iss, aud, tid, oid, preferred_username, name, nonce).
 * 2. {@link #canjear}: hace de backend del portal. Valida el id_token igual que se validaría uno real
 *    (firma, emisor, audiencia, vencimiento, nonce y dominio) y devuelve el usuario local, para el que
 *    luego se emite el JWT propio del portal.
 *
 * Para pasar al servicio real solo cambia la pieza 1 (la hace Microsoft con MSAL en el front) y en la
 * pieza 2 la clave pública se obtiene del JWKS de Microsoft en vez de la clave local. Ver la guía.
 */
@Service
public class EntraIdSimuladoService {

    public static final String PROVEEDOR = "MICROSOFT_ENTRA_ID_SIMULADO";
    static final String DOMINIO = "@aquachile.cl";
    static final long VIGENCIA_SEGUNDOS = 300; // los id_token de Entra son de corta duración

    private final UsuarioService usuarioService;
    private final UsuarioRepository usuarioRepository;
    private final boolean habilitado;
    private final String tenantId;
    private final String clientId;
    private final Clock clock;

    // Par de claves del "proveedor" simulado. Se genera al iniciar (no hay secretos en el repo).
    private final KeyPair clavesProveedor;

    // Hay dos constructores (el otro recibe un Clock para los tests): @Autowired le indica a Spring cuál usar.
    @Autowired
    public EntraIdSimuladoService(
            UsuarioService usuarioService,
            UsuarioRepository usuarioRepository,
            @Value("${entra.simulado.habilitado:true}") boolean habilitado,
            @Value("${entra.tenant-id:aquachile-demo-tenant}") String tenantId,
            @Value("${entra.client-id:portal-seleccion-aquachile}") String clientId) {
        this(usuarioService, usuarioRepository, habilitado, tenantId, clientId, Clock.systemUTC());
    }

    EntraIdSimuladoService(UsuarioService usuarioService, UsuarioRepository usuarioRepository,
                           boolean habilitado, String tenantId, String clientId, Clock clock) {
        this.usuarioService = usuarioService;
        this.usuarioRepository = usuarioRepository;
        this.habilitado = habilitado;
        this.tenantId = tenantId;
        this.clientId = clientId;
        this.clock = clock;
        this.clavesProveedor = generarClaves();
    }

    /** Datos públicos para que el front muestre el botón "Acceder con Microsoft Entra ID". */
    public Map<String, Object> configuracion() {
        Map<String, Object> cfg = new LinkedHashMap<>();
        cfg.put("habilitado", habilitado);
        cfg.put("simulado", true);
        cfg.put("proveedor", PROVEEDOR);
        cfg.put("authority", emisor());
        cfg.put("clientId", clientId);
        cfg.put("dominioPermitido", DOMINIO);
        return cfg;
    }

    /** Paso 1 (lo haría Microsoft): autentica la cuenta corporativa y emite el id_token. */
    public EntraIdTokenResponseDTO autorizar(String correo, String password, String nonce) {
        verificarHabilitado();
        String correoLimpio = normalizar(correo);
        validarDominio(correoLimpio);

        Usuario usuario = usuarioService.validarCredenciales(correoLimpio, password);

        long ahora = clock.millis();
        Map<String, Object> claims = new LinkedHashMap<>();
        claims.put("tid", tenantId);
        claims.put("oid", UUID.nameUUIDFromBytes(correoLimpio.getBytes(StandardCharsets.UTF_8)).toString());
        claims.put("preferred_username", usuario.getCorreo());
        claims.put("name", usuario.getNombre());
        claims.put("ver", "2.0");
        if (nonce != null && !nonce.isBlank()) {
            claims.put("nonce", nonce);
        }

        String idToken = Jwts.builder()
                .setHeaderParam("kid", "aquachile-simulado")
                .addClaims(claims)
                .setIssuer(emisor())
                .setAudience(clientId)
                .setSubject("sim-" + usuario.getId())
                .setIssuedAt(new Date(ahora))
                .setNotBefore(new Date(ahora))
                .setExpiration(new Date(ahora + VIGENCIA_SEGUNDOS * 1000))
                .signWith(clavesProveedor.getPrivate(), SignatureAlgorithm.RS256)
                .compact();

        return new EntraIdTokenResponseDTO(idToken, "id_token", VIGENCIA_SEGUNDOS, PROVEEDOR);
    }

    /** Paso 2 (backend del portal): valida el id_token y devuelve el usuario local. */
    public Usuario canjear(String idToken, String nonceEsperado) {
        verificarHabilitado();
        Claims claims;
        try {
            claims = Jwts.parserBuilder()
                    .setSigningKey(clavesProveedor.getPublic())
                    .requireIssuer(emisor())
                    .requireAudience(clientId)
                    .setClock(() -> new Date(clock.millis()))
                    .build()
                    .parseClaimsJws(idToken)
                    .getBody();
        } catch (JwtException | IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "id_token inválido o vencido. Vuelve a iniciar sesión con Microsoft.");
        }

        if (nonceEsperado != null && !nonceEsperado.isBlank()
                && !nonceEsperado.equals(claims.get("nonce", String.class))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "El nonce del id_token no coincide.");
        }

        String correo = normalizar(claims.get("preferred_username", String.class));
        validarDominio(correo);

        // Solo entran cuentas que el ADMIN ya registró: el rol lo define el portal, no el proveedor.
        return usuarioRepository.findByCorreo(correo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Tu cuenta corporativa no tiene acceso al portal. Pide al administrador que te registre."));
    }

    // ----------------------------------------------------------------------------------------

    String emisor() {
        // Mismo formato que el emisor real: https://login.microsoftonline.com/{tenant}/v2.0
        return "https://login.microsoftonline.com/" + tenantId + "/v2.0";
    }

    private void verificarHabilitado() {
        if (!habilitado) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "El inicio de sesión con Entra ID no está habilitado.");
        }
    }

    private static String normalizar(String correo) {
        return correo == null ? "" : correo.trim().toLowerCase(Locale.ROOT);
    }

    private static void validarDominio(String correo) {
        if (!correo.endsWith(DOMINIO) || correo.length() <= DOMINIO.length()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Microsoft Entra ID solo admite cuentas corporativas " + DOMINIO + ".");
        }
    }

    private static KeyPair generarClaves() {
        try {
            KeyPairGenerator generador = KeyPairGenerator.getInstance("RSA");
            generador.initialize(2048);
            return generador.generateKeyPair();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("RSA no disponible", e);
        }
    }
}
