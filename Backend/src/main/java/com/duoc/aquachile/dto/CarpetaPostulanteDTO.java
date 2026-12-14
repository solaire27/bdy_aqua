package com.duoc.aquachile.dto;

import com.duoc.aquachile.model.TipoArchivoCarpeta;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Contenido de la carpeta privada del postulante. No expone URLs públicas: cada archivo se
 * descarga solo a través de su endpoint protegido con JWT.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CarpetaPostulanteDTO {

    private Long solicitudId;
    private String carpeta;
    private boolean autorizacionTranscripcion;
    private List<Archivo> archivos;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Archivo {
        private TipoArchivoCarpeta tipo;
        private String nombre;
        private boolean disponible;
        /** Ruta relativa del endpoint de descarga, ej. /api/solicitudes/5/carpeta/informe */
        private String descarga;
    }
}
