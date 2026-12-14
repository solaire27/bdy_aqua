import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;

    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    const subirAlInicio = () => {
      const html = document.documentElement;
      const comportamientoPrevio = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';

      window.scrollTo(0, 0);
      html.scrollTop = 0;
      document.body.scrollTop = 0;

      const root = document.getElementById('root');
      if (root) {
        root.scrollTop = 0;
        Array.from(root.children).forEach((hijo) => {
          if (hijo.scrollTop > 0) hijo.scrollTop = 0;
        });
      }

      html.style.scrollBehavior = comportamientoPrevio;
    };

    subirAlInicio();
    const frameId = requestAnimationFrame(subirAlInicio);
    const timerId = setTimeout(subirAlInicio, 60);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
    };
  }, [pathname, hash]);

  return null;
};

export default ScrollToTop;