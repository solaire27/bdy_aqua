import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  FiMail, FiUser, FiLock, FiSearch, FiBriefcase,
  FiPhone, FiMapPin, FiArrowRight, FiArrowLeft
} from 'react-icons/fi';
import { FaHandshake } from 'react-icons/fa';
import bgImage from '../assets/herov2.jpg';
import salmonAtlanticoImg from '../assets/Salmon-Atlantico.png';
import salmonCohoImg from '../assets/Salmon-Coho-1.png';
import LogoAquaChile from './LogoAquaChile';
import './InicioPublico.css';

const PRODUCTOS_SALMON = [
  {
    id: 'atlantico',
    nombre: 'Salmón Atlántico',
    imagen: salmonAtlanticoImg,
    alt: 'Ilustración de Salmón Atlántico AquaChile',
    descripcion:
      'Las aguas frescas y limpias del sur de Chile son ideales para el cultivo del Salmón Atlántico, reconocido por su cuerpo alargado, su versatilidad en distintos cortes y su alto aporte de proteínas y Omega-3.'
  },
  {
    id: 'coho',
    nombre: 'Salmón Coho (Salmón Plateado)',
    imagen: salmonCohoImg,
    alt: 'Ilustración de Salmón Coho o Salmón Plateado AquaChile',
    descripcion:
      'Altamente valorado a nivel internacional por su color intenso y textura firme, el Salmón Coho destaca por su alto contenido de DHA y ácidos grasos Omega-3 provenientes de las aguas australes.'
  }
];

const InicioPublico = () => {
  const location = useLocation();
  const [indiceProducto, setIndiceProducto] = useState(0);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '');
      const element = document.getElementById(targetId);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location]);

  const handleScrollContacto = (e) => {
    e.preventDefault();
    const element = document.getElementById('contacto');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.pushState(null, '', '#contacto');
    }
  };

  const anteriorProducto = () => {
    setIndiceProducto((prev) =>
      prev === 0 ? PRODUCTOS_SALMON.length - 1 : prev - 1
    );
  };

  const siguienteProducto = () => {
    setIndiceProducto((prev) =>
      prev === PRODUCTOS_SALMON.length - 1 ? 0 : prev + 1
    );
  };

  const productoActual = PRODUCTOS_SALMON[indiceProducto];

  return (
    <div className="landing-page">
      {/* ================= ZONA 1: HERO OCEÁNICO (AZUL) ================= */}
      <div className="hero-ocean-zone" style={{ backgroundImage: `url(${bgImage})` }}>
        <header className="navbar-landing">
          <Link to="/" className="logo-section" aria-label="AquaChile Inicio">
            <LogoAquaChile size={28} className="navbar-diamonds" />
            <span className="logo-text">
                <span className="cap-big">A</span>QUA<span className="cap-big">C</span>HILE
            </span>
          </Link>
          <nav className="nav-menu">
            <Link to="/cargos" className="nav-item">
              <FiBriefcase className="nav-icon" />
              <span>Cargos</span>
            </Link>
            <Link to="/sobre-nosotros" className="nav-item">
              <FiUser className="nav-icon" />
              <span>Sobre Nosotros</span>
            </Link>
            <a href="#contacto" onClick={handleScrollContacto} className="nav-item">
              <FiMail className="nav-icon" />
              <span>Contacto</span>
            </a>
            <Link to="/login" className="btn-iniciar-sesion">
              <FiLock className="btn-icon" />
              <span>Iniciar Sesión</span>
            </Link>
          </nav>
        </header>

        <main className="hero-section">
          <div className="hero-wrapper">
            <span className="hero-eyebrow-clean">Acuicultura Sostenible · Sur de Chile</span>

                        <div className="hero-brand-lockup">
                          <h1 className="hero-title-serif" aria-label="AquaChile">
                            <span className="cap-big">A</span>QUA<span className="cap-big">C</span>HILE
                          </h1>

                          <svg
                            className="hero-brand-diamonds"
                            viewBox="0 0 112 100"
                            fill="none"
                            aria-hidden="true"
                          >
                            {/* Columna 1 (5 rombos pequeños) */}
                            <polygon points="3.4,10 6,6.4 8.6,10 6,13.6" fill="currentColor" />
                            <polygon points="3.4,30 6,26.4 8.6,30 6,33.6" fill="currentColor" />
                            <polygon points="3.4,50 6,46.4 8.6,50 6,53.6" fill="currentColor" />
                            <polygon points="3.4,70 6,66.4 8.6,70 6,73.6" fill="currentColor" />
                            <polygon points="3.4,90 6,86.4 8.6,90 6,93.6" fill="currentColor" />

                            {/* Columna 2 (4 rombos) */}
                            <polygon points="11.3,20 16.5,14.4 21.7,20 16.5,25.6" fill="currentColor" />
                            <polygon points="11.3,40 16.5,34.4 21.7,40 16.5,45.6" fill="currentColor" />
                            <polygon points="11.3,60 16.5,54.4 21.7,60 16.5,65.6" fill="currentColor" />
                            <polygon points="11.3,80 16.5,74.4 21.7,80 16.5,85.6" fill="currentColor" />

                            {/* Columna 3 (3 rombos medianos) */}
                            <polygon points="23.3,30 31.5,22.8 39.7,30 31.5,37.2" fill="currentColor" />
                            <polygon points="23.3,50 31.5,42.8 39.7,50 31.5,57.2" fill="currentColor" />
                            <polygon points="23.3,70 31.5,62.8 39.7,70 31.5,77.2" fill="currentColor" />

                            {/* Columna 4 (2 rombos alargados) */}
                            <polygon points="39,40 51.5,31.8 64,40 51.5,48.2" fill="currentColor" />
                            <polygon points="39,60 51.5,51.8 64,60 51.5,68.2" fill="currentColor" />

                            {/* Columna 5 (punta derecha) */}
                            <polygon points="64,50 80,41.2 108,50 80,58.8" fill="currentColor" />
                          </svg>
                        </div>

            <div className="hero-glass-card">
              <p className="hero-subtitle">
                Compromiso, innovación y excelencia en la acuicultura sostenible desde el sur de Chile hacia el mundo.
              </p>

              <div className="hero-actions">
                <Link to="/cargos" className="btn-trabaja-nosotros">
                  <FaHandshake className="btn-icon-large" />
                  <span>Trabaja Con Nosotros</span>
                  <FiArrowRight className="btn-arrow" />
                </Link>
              </div>
            </div>

            <div className="status-check-bar">
              <span className="status-question">¿Ya postulaste con nosotros?</span>
              <Link to="/estado" className="btn-revisa-estado" style={{ textDecoration: 'none' }}>
                <FiSearch className="btn-icon-search" />
                <span>Revisa tu Estado</span>
              </Link>
            </div>
          </div>
        </main>

        {/* Ola de transición del mar hacia el fondo crema */}
        <div className="hero-wave-divider" aria-hidden="true">
          <svg viewBox="0 0 1440 110" preserveAspectRatio="none">
            <path
              d="M0,48 C240,104 480,4 760,52 C1020,96 1260,36 1440,56 L1440,110 L0,110 Z"
              fill="#fbf8f4"
              fillOpacity="0.45"
            />
            <path
              d="M0,66 C280,18 540,106 840,58 C1100,16 1300,68 1440,52 L1440,110 L0,110 Z"
              fill="#fbf8f4"
            />
          </svg>
        </div>
      </div>

      {/* ================= ZONA 2: PRODUCTOS — CARRUSEL SALMÓN (CREMA + NARANJO) ================= */}
      <section className="productos-salmon-section">
        <div className="productos-salmon-inner">
          <div className="productos-section-header">
            <span className="productos-eyebrow">Productos</span>
          </div>

          <div className="productos-layout-row">
            {/* Carrusel con flechas a los lados */}
            <div className="salmon-carousel-stage">
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={anteriorProducto}
                aria-label="Producto anterior"
              >
                <FiArrowLeft />
              </button>

              <div className="salmon-showcase-card" key={productoActual.id}>
                <div className="artwork-halo" aria-hidden="true" />
                <img
                  src={productoActual.imagen}
                  alt={productoActual.alt}
                  className="editorial-salmon-img"
                />
                <div className="salmon-card-footer">
                  <h3 className="salmon-name-title">{productoActual.nombre}</h3>
                  <div className="carousel-dots" role="tablist" aria-label="Seleccionar especie">
                    {PRODUCTOS_SALMON.map((prod, idx) => (
                      <button
                        key={prod.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === indiceProducto}
                        aria-label={prod.nombre}
                        className={`carousel-dot ${idx === indiceProducto ? 'is-active' : ''}`}
                        onClick={() => setIndiceProducto(idx)}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={siguienteProducto}
                aria-label="Siguiente producto"
              >
                <FiArrowRight />
              </button>
            </div>

            {/* Columna derecha: reseña + botón Conoce más sobre nosotros */}
            <div className="salmon-cta-column" key={`desc-${productoActual.id}`}>
              <p className="salmon-species-desc">{productoActual.descripcion}</p>
              <Link to="/sobre-nosotros" className="btn-conoce-mas-orange">
                <span>Conoce más sobre nosotros</span>
                <FiArrowRight />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================= ZONA 3: CONTÁCTANOS (CREMA + NARANJO) ================= */}
      <section id="contacto" className="info-section-cream">
        <div className="contact-wrapper-cream">
          <div className="contact-header-block">
            <span className="contact-eyebrow">Atención a Postulantes</span>
            <h2 className="section-title-cream">Contáctanos</h2>
            <p className="section-desc-cream">
              Estamos aquí para resolver tus dudas y ayudarte en tu proceso de postulación.
            </p>
          </div>

          <div className="contact-grid">
            <div className="contact-item-cream">
              <div className="contact-icon-wrapper"><FiMapPin /></div>
              <div className="contact-text">
                <h3>Dirección</h3>
                <p>Cardonal S/N, Lote B</p>
                <span className="sub-text">Puerto Montt, Región de Los Lagos</span>
              </div>
            </div>

            <div className="contact-item-cream">
              <div className="contact-icon-wrapper"><FiPhone /></div>
              <div className="contact-text">
                <h3>Teléfono</h3>
                <p>+56 65 2433500</p>
                <span className="sub-text">Lunes a Viernes · Horario de oficina</span>
              </div>
            </div>

            <div className="contact-item-cream">
              <div className="contact-icon-wrapper"><FiMail /></div>
              <div className="contact-text">
                <h3>Email</h3>
                <p>contacto@aquachile.com</p>
                <span className="sub-text">Consultas sobre postulaciones</span>
              </div>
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

export default InicioPublico;