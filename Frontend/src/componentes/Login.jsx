import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import LogoAquaChile from './LogoAquaChile';
import './Login.css';

const DOMINIO_CORPORATIVO = '@aquachile.cl';
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// nonce aleatorio para el flujo OpenID Connect (vuelve dentro del id_token y el backend lo compara)
const generarNonce = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const mensajeBackend = (err, porDefecto) => err?.response?.data?.message || porDefecto;

const IconoMicrosoft = () => (
  <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
    <rect x="1" y="1" width="9" height="9" fill="#f25022" />
    <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
    <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
    <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
  </svg>
);

export default function Login({ alAutenticar }) {
  const [credenciales, setCredenciales] = useState({
    correo: '',
    password: ''
  });
  const [erroresCampos, setErroresCampos] = useState({
    correo: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  // Microsoft Entra ID (simulado): el botón solo aparece si el backend lo habilita
  const [entraConfig, setEntraConfig] = useState(null);
  const [entraModalOpen, setEntraModalOpen] = useState(false);
  const [credencialesEntra, setCredencialesEntra] = useState({ correo: '', password: '' });
  const [erroresEntra, setErroresEntra] = useState({ correo: '', password: '' });
  const [errorEntra, setErrorEntra] = useState('');
  const [cargandoEntra, setCargandoEntra] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    let activo = true;
    api.get('/auth/entra-id/config')
      .then(({ data }) => {
        if (activo && data?.habilitado) setEntraConfig(data);
      })
      .catch(() => {
        // 404 o backend caído: el login corporativo no está disponible, se oculta el botón
      });
    return () => { activo = false; };
  }, []);

  const guardarSesion = (data, extra = {}) => {
    const { token, id, nombre, correo, rol } = data;
    localStorage.setItem('token', token);
    const usuarioData = { id, nombre, correo, rol, ...extra };
    localStorage.setItem('usuario', JSON.stringify(usuarioData));
    alAutenticar(usuarioData);
    navigate('/dashboard');
  };

  const manejarCambio = (e) => {
    const { name, value } = e.target;
    setCredenciales(prev => ({
      ...prev,
      [name]: value
    }));
    if (erroresCampos[name]) {
      setErroresCampos(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validarFormulario = () => {
    const nuevosErrores = { correo: '', password: '' };
    const correoLimpio = credenciales.correo.trim();

    if (!correoLimpio) {
      nuevosErrores.correo = 'El correo institucional es obligatorio.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
      nuevosErrores.correo = 'Ingresa un correo electrónico válido.';
    }

    if (!credenciales.password || !credenciales.password.trim()) {
      nuevosErrores.password = 'La contraseña es obligatoria.';
    }

    setErroresCampos(nuevosErrores);
    return !nuevosErrores.correo && !nuevosErrores.password;
  };

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!validarFormulario()) {
      return;
    }

    setCargando(true);

    try {
      const response = await api.post('/auth/login', {
        correo: credenciales.correo,
        password: credenciales.password
      });

      guardarSesion(response.data);
    } catch (err) {
      if (err?.response?.status === 401) {
        setError('Credenciales inválidas.');
      } else {
        setError(mensajeBackend(err, 'Credenciales inválidas o servidor no disponible.'));
      }
    } finally {
      setCargando(false);
    }
  };

  const manejarCambioEntra = (e) => {
    const { name, value } = e.target;
    setCredencialesEntra(prev => ({ ...prev, [name]: value }));
    if (erroresEntra[name]) setErroresEntra(prev => ({ ...prev, [name]: '' }));
    if (errorEntra) setErrorEntra('');
  };

  const validarEntra = () => {
    const nuevos = { correo: '', password: '' };
    const correo = credencialesEntra.correo.trim().toLowerCase();
    if (!correo) {
      nuevos.correo = 'Ingresa tu correo corporativo.';
    } else if (!REGEX_CORREO.test(correo)) {
      nuevos.correo = 'Ingresa un correo electrónico válido.';
    } else if (!correo.endsWith(DOMINIO_CORPORATIVO)) {
      nuevos.correo = `Solo se admiten cuentas corporativas ${DOMINIO_CORPORATIVO}.`;
    }
    if (!credencialesEntra.password.trim()) {
      nuevos.password = 'La contraseña es obligatoria.';
    }
    setErroresEntra(nuevos);
    return !nuevos.correo && !nuevos.password;
  };

  const manejarLoginEntra = async (e) => {
    e.preventDefault();
    setErrorEntra('');
    if (!validarEntra()) return;

    setCargandoEntra(true);
    const nonce = generarNonce();
    try {
      // 1) "Microsoft" (simulado) valida la cuenta y entrega un id_token firmado
      const { data: autorizacion } = await api.post('/auth/entra-id/simulado/authorize', {
        correo: credencialesEntra.correo.trim().toLowerCase(),
        password: credencialesEntra.password,
        nonce
      });
      // 2) El backend del portal valida el id_token + nonce y entrega el JWT propio
      const { data: sesion } = await api.post('/auth/entra-id/callback', {
        idToken: autorizacion.idToken,
        nonce
      });
      setEntraModalOpen(false);
      guardarSesion(sesion, { proveedorAuth: 'MICROSOFT_ENTRA_ID' });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        setErrorEntra('Credenciales inválidas o sesión de Microsoft expirada.');
      } else if (status === 403) {
        setErrorEntra(mensajeBackend(err, 'Tu cuenta corporativa no está registrada en el portal.'));
      } else {
        setErrorEntra(mensajeBackend(err, 'No fue posible iniciar sesión con Microsoft Entra ID.'));
      }
    } finally {
      setCargandoEntra(false);
    }
  };

  return (
    <div className="contenedor-login">
      <Link to="/" style={{
        position: 'absolute',
        top: '30px',
        left: '40px',
        color: '#f8fafc',
        textDecoration: 'none',
        fontSize: '15px',
        fontWeight: '500',
        opacity: '0.8'
      }}>
        ← Volver al Inicio
      </Link>

      <div className="tarjeta-login">
        <div className="login-header">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
            <LogoAquaChile conCaja cajaSize={48} size={26} />
          </div>
          <div className="logo-badge">AquaChile</div>
          <h2>Portal Psicolaboral</h2>
          <p>Ingresa con tus credenciales de evaluador</p>
        </div>

        {error && <div className="alerta-error-dark">{error}</div>}

        <form onSubmit={manejarSubmit} noValidate>
          <div className="grupo-input-dark">
            <label htmlFor="login-correo">Correo Institucional</label>
            <input
              id="login-correo"
              type="email"
              name="correo"
              placeholder="ejemplo@aquachile.cl"
              value={credenciales.correo}
              onChange={manejarCambio}
              aria-invalid={Boolean(erroresCampos.correo)}
              aria-describedby={erroresCampos.correo ? 'login-correo-error' : undefined}
            />
            {erroresCampos.correo && (
              <span
                id="login-correo-error"
                role="alert"
                style={{
                  display: 'block',
                  color: '#fca5a5',
                  fontSize: '12px',
                  marginTop: '5px'
                }}
              >
                {erroresCampos.correo}
              </span>
            )}
          </div>

          <div className="grupo-input-dark">
            <label htmlFor="login-password">Contraseña</label>
            <input
              id="login-password"
              type="password"
              name="password"
              placeholder="••••••••"
              value={credenciales.password}
              onChange={manejarCambio}
              aria-invalid={Boolean(erroresCampos.password)}
              aria-describedby={erroresCampos.password ? 'login-password-error' : undefined}
            />
            {erroresCampos.password && (
              <span
                id="login-password-error"
                role="alert"
                style={{
                  display: 'block',
                  color: '#fca5a5',
                  fontSize: '12px',
                  marginTop: '5px'
                }}
              >
                {erroresCampos.password}
              </span>
            )}
          </div>

          <button type="submit" className="boton-login" disabled={cargando}>
            {cargando ? 'Iniciando Sesión...' : 'Ingresar al Sistema'}
          </button>
        </form>

        {entraConfig && (
          <>
            {/* SEPARADOR SSO CORPORATIVO */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                margin: '18px 0 14px 0',
                color: '#64748b',
                fontSize: '12px'
              }}
            >
              <span style={{ flex: 1, height: '1px', backgroundColor: 'rgba(148, 163, 184, 0.22)' }} />
              <span>o acceso único corporativo</span>
              <span style={{ flex: 1, height: '1px', backgroundColor: 'rgba(148, 163, 184, 0.22)' }} />
            </div>

            <button
              type="button"
              onClick={() => {
                setErrorEntra('');
                setErroresEntra({ correo: '', password: '' });
                setEntraModalOpen(true);
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                padding: '11px 16px',
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.35)',
                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                color: '#f8fafc',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <IconoMicrosoft />
              <span>Acceder con Microsoft Entra ID ({DOMINIO_CORPORATIVO})</span>
            </button>
            <p style={{ textAlign: 'center', fontSize: '11px', color: '#94a3b8', margin: '6px 0 0 0' }}>
              Simulación: el flujo OpenID Connect es real, pero el proveedor es simulado por el backend.
            </p>
          </>
        )}
      </div>

      {/* MODAL: SIMULACIÓN DE MICROSOFT ENTRA ID */}
      {entraModalOpen && (
        <div
          onClick={() => setEntraModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 1000
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="entra-modal-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '420px',
              backgroundColor: '#0f172a',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              borderRadius: '14px',
              padding: '24px',
              color: '#f8fafc',
              boxShadow: '0 24px 48px rgba(0, 0, 0, 0.55)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <IconoMicrosoft />
                <div>
                  <h3 id="entra-modal-title" style={{ margin: 0, fontSize: '17px' }}>
                    Microsoft Entra ID
                  </h3>
                  <span style={{ fontSize: '12px', color: '#fbbf24', fontWeight: 600 }}>
                    Simulación de Microsoft Entra ID
                  </span>
                </div>
              </div>

              <button
                type="button"
                aria-label="Cerrar ventana Microsoft Entra ID"
                onClick={() => setEntraModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '18px',
                  cursor: 'pointer'
                }}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: '13px', color: '#cbd5e1', marginTop: 0, marginBottom: '14px' }}>
              Inicia sesión con tu cuenta corporativa <strong>{DOMINIO_CORPORATIVO}</strong> registrada en el portal.
            </p>

            <form onSubmit={manejarLoginEntra} noValidate>
              <div className="grupo-input-dark">
                <label htmlFor="entra-correo">Correo corporativo</label>
                <input
                  id="entra-correo"
                  type="email"
                  name="correo"
                  placeholder={`nombre.apellido${DOMINIO_CORPORATIVO}`}
                  value={credencialesEntra.correo}
                  onChange={manejarCambioEntra}
                  aria-invalid={Boolean(erroresEntra.correo)}
                  aria-describedby={erroresEntra.correo ? 'entra-correo-error' : undefined}
                />
                {erroresEntra.correo && (
                  <span id="entra-correo-error" role="alert" style={{ display: 'block', color: '#fca5a5', fontSize: '12px', marginTop: '5px' }}>
                    {erroresEntra.correo}
                  </span>
                )}
              </div>

              <div className="grupo-input-dark">
                <label htmlFor="entra-password">Contraseña</label>
                <input
                  id="entra-password"
                  type="password"
                  name="password"
                  value={credencialesEntra.password}
                  onChange={manejarCambioEntra}
                  aria-invalid={Boolean(erroresEntra.password)}
                  aria-describedby={erroresEntra.password ? 'entra-password-error' : undefined}
                />
                {erroresEntra.password && (
                  <span id="entra-password-error" role="alert" style={{ display: 'block', color: '#fca5a5', fontSize: '12px', marginTop: '5px' }}>
                    {erroresEntra.password}
                  </span>
                )}
              </div>

              {errorEntra && (
                <div className="alerta-error-dark" role="alert">{errorEntra}</div>
              )}

              <button type="submit" disabled={cargandoEntra} className="boton-login">
                {cargandoEntra ? 'Autenticando con Entra ID...' : 'Iniciar sesión con Microsoft'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
