// Animação de entrada: fotos e blocos surgem suavemente ao rolar a página.
// Melhoria progressiva: sem JavaScript, sem IntersectionObserver ou com
// "reduzir movimento" ativado no aparelho, tudo aparece normalmente, sem animação.
(() => {
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Vídeos decorativos (sem som): no celular usam um arquivo menor; começam a
  // baixar um pouco antes de aparecer, tocam quando aparecem e pausam quando saem.
  // Com "reduzir movimento" fica só a imagem parada (poster).
  const smallScreen = window.matchMedia && window.matchMedia('(max-width: 700px)').matches;
  document.querySelectorAll('video[data-ambient]').forEach(video => {
    video.muted = true;
    if (reduceMotion) return;
    if (smallScreen && video.dataset.srcMobile) video.src = video.dataset.srcMobile;
    let visible = false;
    const preload = () => {
      if (video.preload === 'auto') return;
      video.preload = 'auto';
      video.autoplay = true;
      if (video.readyState === 0) video.load();
    };
    const play = () => {
      preload();
      if (!visible || !video.paused) return;
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
    };
    // O iPhone às vezes recusa o primeiro play enquanto o vídeo ainda carrega:
    // tenta de novo assim que houver dados e a cada toque na tela.
    ['loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough'].forEach(ev => video.addEventListener(ev, play));
    ['touchend', 'click'].forEach(ev => document.addEventListener(ev, play, { passive: true }));
    if (!('IntersectionObserver' in window)) { visible = true; play(); return; }
    // Pré-carrega quando o vídeo está a ~1 tela de distância.
    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { preload(); near.disconnect(); }
    }, { rootMargin: '100% 0px 100% 0px' });
    near.observe(video);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play(); else video.pause();
    }, { threshold: 0.15 }).observe(video);
    // Se o navegador pausar sozinho com o vídeo na tela (ex.: travou ao carregar), retoma.
    let resumes = 0;
    video.addEventListener('playing', () => { resumes = 0; });
    video.addEventListener('pause', () => { if (visible && resumes++ < 5) setTimeout(play, 300); });
  });

  if (reduceMotion || !('IntersectionObserver' in window)) return;

  // [contêiner, itens dentro dele, efeito]
  const groups = [
    ['.stats-grid', ':scope > .stat'],
    ['.about-collage', ':scope > img, :scope > video', 'zoom'],
    ['.pricing-grid', ':scope > .price-card'],
    ['.menu-layout', ':scope > .menu-card'],
    ['.gallery-grid', ':scope > .gallery-item', 'zoom'],
    ['.team-grid', ':scope > .team-card'],
    ['.trust-strip', ':scope > div'],
    ['.process-grid', ':scope > .step'],
  ];
  const singles = [
    'main .section .eyebrow',
    'main .section .section-title',
    'main .section .section-copy',
    '.check-list',
    '#sobre .btn-outline',
    '.notice',
    '.menu-actions',
    '.availability-legend',
    '.privacy-note',
    '.full-date-contact',
    '.availability-card',
    '.gallery-category-heading',
    '.contact-list',
    '.contact-card',
  ];

  const targets = new Set();
  const viewportBottom = window.innerHeight;
  const mark = (el, effect) => {
    if (targets.has(el)) return;
    // O que já está na tela ao abrir a página não é escondido (evita "piscar").
    if (el.getBoundingClientRect().top < viewportBottom) return;
    el.classList.add('reveal');
    if (effect === 'zoom') el.classList.add('reveal-zoom');
    targets.add(el);
  };
  groups.forEach(([container, items, effect]) => {
    document.querySelectorAll(container).forEach(box => {
      box.querySelectorAll(items).forEach(el => mark(el, effect));
    });
  });
  singles.forEach(selector => document.querySelectorAll(selector).forEach(el => mark(el)));
  if (!targets.size) return;

  // Depois de aparecer, devolve o elemento ao estilo original (efeitos de hover etc.).
  const finish = el => {
    el.classList.remove('reveal', 'reveal-zoom', 'is-visible');
    el.style.removeProperty('--reveal-delay');
  };

  const pending = new Set(targets);

  const show = (el, index) => {
    if (!pending.delete(el)) return;
    observer.unobserve(el);
    const delay = Math.min(index, 4) * 70;
    el.style.setProperty('--reveal-delay', `${delay}ms`);
    el.classList.add('is-visible');
    const onEnd = event => {
      if (event.target === el && event.propertyName === 'opacity') done();
    };
    const timer = window.setTimeout(() => done(), delay + 1400);
    const done = () => {
      window.clearTimeout(timer);
      el.removeEventListener('transitionend', onEnd);
      finish(el);
    };
    el.addEventListener('transitionend', onEnd);
  };

  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach((entry, index) => show(entry.target, index));
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });

  // Rede de segurança: com rolagem muito rápida ou pulo pelo menu, um bloco pode
  // passar pela tela sem ser detectado. Tudo que já ficou para trás aparece direto,
  // e o que estiver na tela anima normalmente. Nada fica escondido.
  let sweepQueued = false;
  const sweep = () => {
    sweepQueued = false;
    const limit = window.innerHeight * 0.9;
    let index = 0;
    pending.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= 0) {
        pending.delete(el);
        observer.unobserve(el);
        finish(el);
      } else if (rect.top < limit) {
        show(el, index++);
      }
    });
    if (!pending.size) window.removeEventListener('scroll', queueSweep);
  };
  const queueSweep = () => {
    if (sweepQueued) return;
    sweepQueued = true;
    window.setTimeout(sweep, 200);
  };

  document.documentElement.classList.add('reveal-on');
  targets.forEach(el => observer.observe(el));
  window.addEventListener('scroll', queueSweep, { passive: true });
})();
