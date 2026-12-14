package com.duoc.aquachile.controller;

import com.duoc.aquachile.dto.AuthResponseDTO;
import com.duoc.aquachile.dto.EntraIdAuthorizeRequestDTO;
import com.duoc.aquachile.dto.EntraIdCallbackRequestDTO;
import com.duoc.aquachile.dto.EntraIdTokenResponseDTO;
import com.duoc.aquachile.model.Usuario;
import com.duoc.aquachile.security.JwtService;
import com.duoc.aquachile.service.EntraIdSimuladoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Inicio de sesión con Microsoft Entra ID (SIMULADO) para cuentas @aquachile.cl (Req. 14 / EFT-E05).
 * Es público (está bajo /api/auth/**), igual que el login normal.
 */
@RestController
@RequestMapping("/api/auth/entra-id")
@Tag(name = "Microsoft Entra ID (simulado)", description = "Simulación del flujo OpenID Connect con Entra ID para cuentas @aquachile.cl")
public class EntraIdController {

    private final EntraIdSimuladoService entraIdService;
    private final JwtService jwtService;

    public EntraIdController(EntraIdSimuladoService entraIdService, JwtService jwtService) {
        this.entraIdService = entraIdService;
        this.jwtService = jwtService;
    }

    @Operation(summary = "Configuración pública para mostrar el botón de Entra ID en el login")
    @GetMapping("/config")
    public ResponseEntity<Map<String, Object>> config() {
        return ResponseEntity.ok(entraIdService.configuracion());
    }

    @Operation(summary = "[SIMULA A MICROSOFT] Autentica la cuenta @aquachile.cl y emite un id_token RS256")
    @PostMapping("/simulado/authorize")
    public ResponseEntity<EntraIdTokenResponseDTO> autorizar(@Valid @RequestBody EntraIdAuthorizeRequestDTO dto) {
        return ResponseEntity.ok(entraIdService.autorizar(dto.getCorreo(), dto.getPassword(), dto.getNonce()));
    }

    @Operation(summary = "Canjea el id_token de Entra ID por el JWT del portal (mismo formato que /api/auth/login)")
    @PostMapping("/callback")
    public ResponseEntity<AuthResponseDTO> callback(@Valid @RequestBody EntraIdCallbackRequestDTO dto) {
        Usuario usuario = entraIdService.canjear(dto.getIdToken(), dto.getNonce());
        String token = jwtService.generarToken(usuario);
        return ResponseEntity.ok(new AuthResponseDTO(
                token, usuario.getId(), usuario.getNombre(), usuario.getCorreo(), usuario.getRol()));
    }
}
