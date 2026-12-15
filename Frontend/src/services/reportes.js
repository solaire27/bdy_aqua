import api from './api';

/*
 * Contrato de API de "Reportes RRHH" (roles ADMIN y PSICOLOGO).
 * Todas las rutas cuelgan de /api (ver api.js), con JWT en el header.
 *
 * Reportes Oracle (PKG_RRHH_SALMONERA):
 *   GET  /reportes/estados              -> { "lineas": ["...", "..."] }   (DBMS_OUTPUT de PRC_GENERAR_REPORTE_ESTADOS)
 *   GET  /reportes/promedios            -> [ { "entrevistaId": 1, "candidato": "...", "cargo": "...", "promedio": 87.5 }, ... ]
 *                                          (promedio = FN_CALCULAR_PROMEDIO_IA; -1 si faltan competencias)
 *   GET  /reportes/resumen/{id}         -> { "texto": "..." }              (OUT de PRC_RESUMEN_CANDIDATO)
 *   POST /reportes/talentos?umbral=85   -> { "lineas": ["...", "..."] }   (DBMS_OUTPUT de PRC_ACTUALIZAR_POTENTIAL_MAN)
 *   GET  /reportes/talentos             -> [ { ...fila de Candidatos_Potenciales... }, ... ]
 *   GET  /reportes/auditoria/decisiones -> [ { ...fila de Auditoria_RRHH... }, ... ]
 *   GET  /reportes/auditoria/sentencias -> [ { ...fila de Auditoria_Sentencias... }, ... ]
 *   PUT  /reportes/entrevistas/{id}/estado    body { "estadoId": 1 | 2 } o { "estadoId": 3, "resultado": "Apto" | "Apto con Observaciones" | "No Apto" }
 *        -> 200 OK, o 409 { "mensaje": "ORA-20001: ..." } si TRG_VALIDAR_EVALUACION rechaza el cambio
 *   PUT  /reportes/entrevistas/{id}/decision  body { "decisionId": 1 } -> 200 OK
 *
 * Prompts (MongoDB, coleccion promptsCV):
 *   GET    /prompts           -> [ { "cargo": "...", "familia_cargo": "...", ... }, ... ]
 *   POST   /prompts           body = documento completo -> documento creado
 *   PUT    /prompts/{cargo}   body = documento completo -> documento actualizado
 *   DELETE /prompts/{cargo}   -> 204
 *
 * Las tablas del frontend se arman con las claves que mande el backend, asi que los
 * nombres de columnas de las filas pueden ser cualquiera. Para las lineas de DBMS_OUTPUT
 * tambien se acepta un arreglo de strings directo o un string con saltos de linea.
 */

export const aLineas = (data) => {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.lineas)) return data.lineas;
    if (typeof data === 'string') return data.split('\n');
    return [];
};

export const mensajeDeError = (error) => {
    const data = error?.response?.data;
    if (typeof data === 'string' && data) return data;
    return data?.mensaje || data?.message || data?.error || error?.message || 'Error desconocido';
};

export const obtenerReporteEstados = () => api.get('/reportes/estados').then((r) => aLineas(r.data));
export const obtenerPromedios = () => api.get('/reportes/promedios').then((r) => r.data);
export const obtenerResumen = (id) => api.get(`/reportes/resumen/${id}`).then((r) => r.data);
export const ejecutarTalentos = (umbral) =>
    api.post('/reportes/talentos', null, { params: { umbral } }).then((r) => aLineas(r.data));
export const obtenerTalentos = () => api.get('/reportes/talentos').then((r) => r.data);
export const obtenerAuditoriaDecisiones = () => api.get('/reportes/auditoria/decisiones').then((r) => r.data);
export const obtenerAuditoriaSentencias = () => api.get('/reportes/auditoria/sentencias').then((r) => r.data);
export const cambiarEstadoEntrevista = (id, estadoId, resultado) =>
    api.put(`/reportes/entrevistas/${id}/estado`, resultado ? { estadoId, resultado } : { estadoId });
export const cambiarDecisionEntrevista = (id, decisionId) =>
    api.put(`/reportes/entrevistas/${id}/decision`, { decisionId });

export const listarPrompts = () => api.get('/prompts').then((r) => r.data);
export const crearPrompt = (doc) => api.post('/prompts', doc).then((r) => r.data);
export const actualizarPrompt = (cargo, doc) =>
    api.put(`/prompts/${encodeURIComponent(cargo)}`, doc).then((r) => r.data);
export const eliminarPrompt = (cargo) => api.delete(`/prompts/${encodeURIComponent(cargo)}`);
