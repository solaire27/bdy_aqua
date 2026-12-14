import React, { useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiHome,
  FiBriefcase,
  FiMail,
  FiLock,
  FiMapPin,
  FiGlobe,
  FiArrowRight,
  FiSearch
} from 'react-icons/fi';
import personasHeroImg from '../assets/personasaqua-hd.jpg';
import salmonTablaImg from '../assets/bk_slider1.webp';
import mapaGlobalImg from '../assets/mapa-aquachile.png';
import salmonGrabadoImg from '../assets/Salmon-Atlantico.png';
import concesionesImg from '../assets/Foto-AquaChile.webp';
import pisciculturaImg from '../assets/Piscicultura.jpg';
import procesoImg from '../assets/Proceso-AquaChile.jpg';
import plantaAlimentosImg from '../assets/plantaalimentos.avif';
import LogoAquaChile from './LogoAquaChile';
import './SobreNosotros.css';

const REGIONES_SUR = [
  'La Araucanía',
  'Los Ríos',
  'Los Lagos',
  'Aysén',
  'Magallanes'
];

const CADENA_OPERATIVA = [
  {
    numero: '320',
    titulo: 'Concesiones',
    subtitulo: 'Centros de cultivo en aguas frías y limpias de la Patagonia.',
    imagen: concesionesImg,
    alt: 'Operaciones y concesiones de AquaChile en el sur de Chile'
  },
  {
    numero: '15',
    titulo: 'Pisciculturas',
    subtitulo: 'Crianza en agua dulce con control sanitario y tecnología de punta.',
    imagen: pisciculturaImg,
    alt: 'Estanques de piscicultura en agua dulce AquaChile'
  },
  {
    numero: '6',
    titulo: 'Plantas de Proceso',
    subtitulo: 'Procesamiento certificado con altos estándares de calidad e inocuidad.',
    imagen: procesoImg,
    alt: 'Colaboradores en planta de proceso de salmón AquaChile'
  },
  {
    numero: '1',
    titulo: 'Planta de Alimentos',
    subtitulo: 'Producción propia en Pargua, Región de Los Lagos, asegurando trazabilidad.',
    imagen: plantaAlimentosImg,
    alt: 'Alimento formulado en planta propia de AquaChile en Pargua'
  }
];

const SEDES_MUNDO = [
  {
    id: 'chile',
    region: 'Chile · Casa Matriz',
    etiquetaMapa: 'Chile · Casa Matriz',
    ubicacion: 'Puerto Montt & Sur de Chile',
    tipo: 'Operaciones y 3 Tiendas',
    mapPos: { top: '84.2%', left: '30.6%' },
    detalle:
      'Centro neurálgico productivo y administrativo en el sur de Chile, con presencia en cinco regiones australes y tres puntos de venta directa al público en el país.'
  },
  {
    id: 'usa',
    region: 'Estados Unidos',
    etiquetaMapa: 'Estados Unidos',
    ubicacion: 'Oficina Comercial Norteamérica',
    tipo: 'Equipo de Venta Local',
    mapPos: { top: '37.8%', left: '27.6%' },
    detalle:
      'Presencia comercial directa orientada a abastecer de forma fresca y congelada a los principales distribuidores, supermercados y foodservice del mercado estadounidense.'
  },
  {
    id: 'europa',
    region: 'Europa',
    etiquetaMapa: 'Europa',
    ubicacion: 'Oficina Comercial Europa',
    tipo: 'Equipo de Venta Local',
    mapPos: { top: '30.8%', left: '50.9%' },
    detalle:
      'Gestión comercial cercana a clientes europeos con foco en certificaciones de acuicultura sostenible, trazabilidad completa y altos estándares de calidad.'
  },
  {
    id: 'china',
    region: 'China',
    etiquetaMapa: 'China',
    ubicacion: 'Oficina Comercial Asia',
    tipo: 'Equipo de Venta Local',
    mapPos: { top: '43.8%', left: '78.6%' },
    detalle:
      'Equipo local enfocado en uno de los mercados de mayor crecimiento global para el salmón chileno, adaptando formatos y logística a la demanda asiática.'
  },
  {
    id: 'japon',
    region: 'Japón',
    etiquetaMapa: 'Japón',
    ubicacion: 'Oficina Comercial Japón',
    tipo: 'Equipo de Venta Local',
    mapPos: { top: '37.6%', left: '85.6%' },
    detalle:
      'Relación histórica de confianza en el exigente mercado japonés, donde el Salmón Coho y el Salmón Atlántico destacan por su color, frescura y aporte de Omega-3.'
  },
  {
    id: 'latam',
    region: 'América Latina',
    etiquetaMapa: 'América Latina',
    ubicacion: 'Red Regional',
    tipo: 'Distribución Regional',
    esRegion: true,
    mapPos: { top: '69%', left: '34.5%' },
    detalle:
      'Atención directa a mercados latinoamericanos llevando proteína saludable de origen austral con cadena de frío controlada desde el sur de Chile.'
  }
];

const PILARES_INNOVACION = [
  {
    numero: '01',
    titulo: 'Genética de Vanguardia',
    descripcion:
      'Selección orientada a peces más sanos, resistentes y adaptados a las condiciones del sur austral.'
  },
  {
    numero: '02',
    titulo: 'Nutrición Responsable',
    descripcion:
      'Formulación propia en nuestra planta de alimentos en Pargua con foco en eficiencia y valor nutricional.'
  },
  {
    numero: '03',
    titulo: 'Salud y Bienestar Animal',
    descripcion:
      'Monitoreo continuo y prácticas preventivas que cuidan cada etapa del ciclo de vida del salmón.'
  },
  {
    numero: '04',
    titulo: 'Sostenibilidad Marina',
    descripcion:
      'Tecnología aplicada al cuidado de los fiordos, uso responsable de recursos y vínculo con comunidades locales.'
  }
];

const VALORES_LISTA = [
  'Compromiso',
  'Excelencia',
  'Trabajo en equipo',
  'Respeto ambiental',
  'Integridad'
];

const SobreNosotros = () => {
  const [sedeActiva, setSedeActiva] = useState(SEDES_MUNDO[0].id);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  const sedeSeleccionada =
    SEDES_MUNDO.find((sede) => sede.id === sedeActiva) || SEDES_MUNDO[0];

  return (
    <div className="sobre-page">
      {/* ================= ZONA 1: HERO CON EQUIPO AQUACHILE HD ================= */}
      <div
        className="sobre-hero-banner"
        style={{ backgroundImage: `url(${personasHeroImg})` }}
      >
        <header className="sobre-navbar">
          <Link to="/" className="logo-section" aria-label="AquaChile Inicio">
            <LogoAquaChile size={28} className="navbar-diamonds" />
            <span className="logo-text">
              <span className="cap-big">A</span>QUA<span className="cap-big">C</span>HILE
            </span>
          </Link>

          <nav className="nav-menu">
            <Link to="/" className="nav-item">
              <FiHome className="nav-icon" />
              <span>Inicio</span>
            </Link>
            <Link to="/cargos" className="nav-item">
              <FiBriefcase className="nav-icon" />
              <span>Cargos</span>
            </Link>
            <Link to="/#contacto" className="nav-item">
              <FiMail className="nav-icon" />
              <span>Contacto</span>
            </Link>
            <Link to="/login" className="btn-iniciar-sesion">
              <FiLock className="btn-icon" />
              <span>Iniciar Sesión</span>
            </Link>
          </nav>
        </header>

        <section className="sobre-hero-content">
          <span className="sobre-hero-eyebrow">Origen Patagonia · Acuicultura Sostenible</span>
          <h1>Quiénes Somos</h1>
          <p>
            Orgullosos de nuestras raíces en el sur de Chile, impulsamos el talento de miles de personas para llevar lo mejor del mar austral a mesas de todo el mundo.
          </p>
        </section>

        <div className="sobre-wave-divider" aria-hidden="true">
          <svg viewBox="0 0 1440 100" preserveAspectRatio="none">
            <path
              d="M0,44 C260,96 520,8 820,50 C1060,84 1280,28 1440,52 L1440,100 L0,100 Z"
              fill="#fbf8f4"
              fillOpacity="0.45"
            />
            <path
              d="M0,62 C300,16 580,98 880,54 C1120,18 1310,64 1440,48 L1440,100 L0,100 Z"
              fill="#fbf8f4"
            />
          </svg>
        </div>
      </div>

      {/* ================= ZONA 2: NUESTRA EMPRESA + SALMÓN FRESCO ================= */}
      <section className="sobre-empresa-section">
        <div className="sobre-inner">
          <div className="empresa-split-grid">
            <div className="empresa-copy-col">
              <span className="sobre-pill-orange">Dónde operamos</span>
              <h2>Nacidos en el sur de Chile, líderes hacia el mundo</h2>
              <p>
                Somos una compañía nacida y profundamente comprometida con el sur austral. Como resultado de la integración de <strong>AquaChile, Los Fiordos, Salmones Magallanes y Friosur</strong>, nos hemos consolidado como el mayor productor de salmón en Chile y el segundo a nivel mundial.
              </p>
              <p>
                Nos define nuestro espíritu emprendedor, la sencillez, la austeridad y la pasión que ponemos en cada etapa del cultivo y procesamiento, generando desarrollo sostenible junto a las comunidades donde operamos.
              </p>

              <div className="regiones-sur-block">
                <span className="regiones-label">
                  <FiMapPin /> Presencia productiva en 5 regiones del sur de Chile
                </span>
                <div className="regiones-chips">
                  {REGIONES_SUR.map((region) => (
                    <span key={region} className="region-chip">
                      {region}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="empresa-photo-col">
              <div className="salmon-photo-frame">
                <img
                  src={salmonTablaImg}
                  alt="Salmón fresco AquaChile cultivado en el sur de Chile"
                  className="salmon-feature-photo"
                />
                <div className="salmon-photo-caption">
                  <span className="caption-dot" />
                  <span>Calidad de origen · Aguas frías de la Patagonia chilena</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= ZONA 3: DÓNDE OPERAMOS (TARJETAS FOTOGRÁFICAS) ================= */}
      <section className="operaciones-ocean-band">
        <img
          src={salmonGrabadoImg}
          alt=""
          aria-hidden="true"
          className="operaciones-watermark"
        />

        <div className="sobre-inner">
          <div className="operaciones-header">
            <span className="operaciones-eyebrow">Nuestra empresa</span>
            <h2>Cadena Productiva Integrada</h2>
            <p>
              Controlamos todo el ciclo de vida del salmón con infraestructura propia en el sur de Chile, asegurando frescura, bienestar animal y trazabilidad de extremo a extremo.
            </p>
          </div>

          <div className="operaciones-chain-grid">
            {CADENA_OPERATIVA.map((item, idx) => (
              <article key={item.titulo} className="operacion-photo-card">
                <div className="operacion-photo-wrap">
                  <img
                    src={item.imagen}
                    alt={item.alt}
                    className="operacion-photo-img"
                    loading="lazy"
                  />
                  <div className="operacion-photo-scrim" aria-hidden="true" />
                  <span className="operacion-step-badge">0{idx + 1}</span>
                </div>

                <div className="operacion-card-body">
                  <span className="operacion-number">{item.numero}</span>
                  <h3>{item.titulo}</h3>
                  <p>{item.subtitulo}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ================= ZONA 4: PRESENCIA GLOBAL INTERACTIVA ================= */}
      <section className="global-presence-section">
        <div className="sobre-inner">
          <div className="section-heading-center">
            <span className="sobre-pill-orange">Alcance Internacional</span>
            <h2>Presencia Alrededor del Mundo</h2>
            <p>
              Comercializamos nuestros productos a nivel global mediante equipos de venta locales en los principales mercados de destino, además de contar con tres puntos de venta directa en Chile.
            </p>
          </div>

          <div className="global-showcase-card">
            <div className="global-map-column">
              <div className="global-map-stage">
                <img
                  src={mapaGlobalImg}
                  alt="Mapa mundial de sedes y mercados comerciales de AquaChile"
                  className="global-world-map"
                />

                {SEDES_MUNDO.map((sede) => {
                  const activa = sede.id === sedeActiva;
                  return (
                    <button
                      key={sede.id}
                      type="button"
                      className={`map-hotspot ${sede.esRegion ? 'is-region' : ''} ${activa ? 'is-active' : ''}`}
                      style={{ top: sede.mapPos.top, left: sede.mapPos.left }}
                      onClick={() => setSedeActiva(sede.id)}
                      aria-label={`Seleccionar ${sede.region}`}
                      aria-pressed={activa}
                    >
                      <span className="map-hotspot-pulse" />
                      <span className="map-hotspot-core" />
                      <span className="map-hotspot-tooltip">{sede.etiquetaMapa}</span>
                    </button>
                  );
                })}
              </div>

              <div className="map-legend-bar">
                <span className="legend-pin" />
                <span>Haz clic en un punto del mapa o selecciona un mercado para explorar</span>
              </div>
            </div>

            <div className="global-sedes-column">
              <div className="sedes-selector-grid" role="tablist" aria-label="Sedes de AquaChile en el mundo">
                {SEDES_MUNDO.map((sede) => {
                  const activa = sede.id === sedeActiva;
                  return (
                    <button
                      key={sede.id}
                      type="button"
                      role="tab"
                      aria-selected={activa}
                      className={`sede-tab-btn ${activa ? 'is-active' : ''}`}
                      onClick={() => setSedeActiva(sede.id)}
                    >
                      <span className="sede-tab-dot" />
                      <div className="sede-tab-text">
                        <strong>{sede.region}</strong>
                        <span>{sede.tipo}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="sede-detail-panel" key={sedeSeleccionada.id}>
                <div className="sede-detail-top">
                  <span className="sede-detail-badge">
                    <FiGlobe /> {sedeSeleccionada.tipo}
                  </span>
                  <span className="sede-detail-loc">
                    <FiMapPin /> {sedeSeleccionada.ubicacion}
                  </span>
                </div>
                <h3>{sedeSeleccionada.region}</h3>
                <p>{sedeSeleccionada.detalle}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= ZONA 5: INNOVACIÓN + PROPÓSITO CORPORATIVO (EDITORIAL) ================= */}
      <section className="cultura-innovacion-section">
        <div className="sobre-inner">
          {/* Innovación — Layout editorial sin recuadros */}
          <div className="innovacion-editorial-grid">
            <div className="innovacion-editorial-lead">
              <span className="editorial-kicker">Innovación</span>
              <h2>La innovación es parte de nuestro ADN</h2>
              <div className="editorial-accent-bar" aria-hidden="true" />
              <p>
                Creemos en la mejora continua y aplicamos ciencia y tecnología en cada etapa de la acuicultura moderna para hacer nuestros procesos más eficientes, seguros y sostenibles.
              </p>
            </div>

            <ol className="innovacion-editorial-list">
              {PILARES_INNOVACION.map((pilar) => (
                <li key={pilar.numero} className="innovacion-row-item">
                  <span className="innovacion-row-num">{pilar.numero}</span>
                  <div className="innovacion-row-body">
                    <h3>{pilar.titulo}</h3>
                    <p>{pilar.descripcion}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Propósito Corporativo — Tres columnas arquitectónicas */}
          <div className="proposito-editorial-band">
            <div className="proposito-header-row">
              <span className="editorial-kicker">Cultura y Propósito</span>
              <h2>Lo que guía nuestro trabajo cada día</h2>
            </div>

            <div className="proposito-columns-grid">
              <article className="proposito-col">
                <span className="proposito-tag">01 · Misión</span>
                <h3>Alimentar de forma rica y saludable</h3>
                <p>
                  Llevar proteína marina de excelencia a millones de personas en todo el mundo, cuidando el entorno marino y aportando al desarrollo sostenible de nuestras comunidades en el sur de Chile.
                </p>
              </article>

              <article className="proposito-col">
                <span className="proposito-tag proposito-tag-orange">02 · Visión</span>
                <h3>Liderar la acuicultura sostenible</h3>
                <p>
                  Ser referentes globales en la industria del salmón, destacando por la calidad e inocuidad de nuestros productos, la innovación permanente y nuestra eficiencia operativa.
                </p>
              </article>

              <article className="proposito-col">
                <span className="proposito-tag">03 · Valores</span>
                <h3>Principios en cada decisión</h3>
                <p>
                  Actuamos con sencillez, cercanía y responsabilidad en cada paso de nuestra cadena productiva.
                </p>
                <div className="valores-inline-list">
                  {VALORES_LISTA.map((valor) => (
                    <span key={valor} className="valor-inline-pill">
                      {valor}
                    </span>
                  ))}
                </div>
              </article>
            </div>
          </div>

          {/* CTA de Talento */}
          <div className="sobre-cta-banner">
            <div className="sobre-cta-copy">
              <span className="sobre-cta-eyebrow">Únete a AquaChile</span>
              <h2>¿Quieres construir tu carrera junto a nuestro equipo?</h2>
              <p>
                Explora nuestras vacantes abiertas en planta, operaciones, jefaturas y áreas administrativas en el sur de Chile.
              </p>
            </div>
            <div className="sobre-cta-actions">
              <Link to="/cargos" className="btn-cta-ocean">
                <span>Ver Oportunidades Laborales</span>
                <FiArrowRight />
              </Link>
              <Link to="/estado" className="btn-cta-outline">
                <FiSearch />
                <span>Revisa tu Postulación</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="footer-landing">
        <p>© AquaChile S.A. — Todos los derechos reservados</p>
      </footer>
    </div>
  );
};

export default SobreNosotros;