import React from 'react';

const LogoAquaChile = ({ size = 28, conCaja = false, cajaSize, color = '#ffffff', className = '' }) => {
    const tamanoFinal = conCaja && cajaSize ? Math.round(cajaSize * 0.85) : size;

    return (
        <svg
            width={tamanoFinal}
            height={tamanoFinal}
            viewBox="0 0 112 100"
            fill="none"
            aria-hidden="true"
            className={className}
            style={{
                display: 'block',
                flexShrink: 0,
                color
            }}
        >
            <g fill={color}>
                {/* Columna 1 */}
                <polygon points="3.4,10 6,6.4 8.6,10 6,13.6" />
                <polygon points="3.4,30 6,26.4 8.6,30 6,33.6" />
                <polygon points="3.4,50 6,46.4 8.6,50 6,53.6" />
                <polygon points="3.4,70 6,66.4 8.6,70 6,73.6" />
                <polygon points="3.4,90 6,86.4 8.6,90 6,93.6" />

                {/* Columna 2 */}
                <polygon points="11.3,20 16.5,14.4 21.7,20 16.5,25.6" />
                <polygon points="11.3,40 16.5,34.4 21.7,40 16.5,45.6" />
                <polygon points="11.3,60 16.5,54.4 21.7,60 16.5,65.6" />
                <polygon points="11.3,80 16.5,74.4 21.7,80 16.5,85.6" />

                {/* Columna 3 */}
                <polygon points="23.3,30 31.5,22.8 39.7,30 31.5,37.2" />
                <polygon points="23.3,50 31.5,42.8 39.7,50 31.5,57.2" />
                <polygon points="23.3,70 31.5,62.8 39.7,70 31.5,77.2" />

                {/* Columna 4 */}
                <polygon points="39,40 51.5,31.8 64,40 51.5,48.2" />
                <polygon points="39,60 51.5,51.8 64,60 51.5,68.2" />

                {/* Columna 5 */}
                <polygon points="64,50 80,41.2 108,50 80,58.8" />
            </g>
        </svg>
    );
};

export default LogoAquaChile;