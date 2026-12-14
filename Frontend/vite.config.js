import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true
      }
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: './setupTests.js',
    globals: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: [
        'src/main.jsx',
        'src/App.jsx',
        'src/**/*.test.{js,jsx}',
        'src/assets/**',
        'src/componentes/AquaLoader.jsx',
        'src/componentes/LogoAquaChile.jsx',
        'src/componentes/ScrollToTop.jsx',
        'src/componentes/SobreNosotros.jsx',
        'src/componentes/InicioPublico.jsx',
        'src/componentes/SelectorFecha.jsx'
      ]
    }
  }
})