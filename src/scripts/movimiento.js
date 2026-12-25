// El único movimiento al bajar: los títulos marcados con data-rv suben un poco, una sola vez.
import { $$, quieto } from './dom.js';

if (!quieto()) {
  const ojo = new IntersectionObserver((vistos) => vistos.filter((v) => v.isIntersecting).forEach(({ target }) => {
    ojo.unobserve(target);
    target.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.23, 1, .32, 1)' });
  }));
  $$('[data-rv]').filter((n) => n.getBoundingClientRect().top > innerHeight).forEach((n) => ojo.observe(n));
}
