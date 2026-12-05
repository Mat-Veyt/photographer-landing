/* YAZZ LAB — landing interactions
   Vanilla JS, no dependencies. */
(() => {
  'use strict';

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = motionQuery.matches;

  const header = document.querySelector('[data-header]');
  const progressBar = document.querySelector('[data-scroll-progress]');
  const menuToggle = document.querySelector('[data-menu-toggle]');
  const menu = document.querySelector('[data-menu]');
  const lightbox = document.querySelector('[data-lightbox-modal]');
  const body = document.body;

  let menuOpen = false;
  let lightboxOpen = false;
  let lastScrollY = window.scrollY;
  let scrollTicking = false;
  let anchorScrolling = false;
  let anchorTimer = 0;

  /* ---------------------------------------------------------
     Header, scroll progress and parallax
     --------------------------------------------------------- */

  const parallaxBlocks = Array.from(document.querySelectorAll('[data-parallax]'));
  const parallaxImages = Array.from(document.querySelectorAll('[data-parallax-img]'));

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function updateParallax() {
    if (reduceMotion) return;

    const viewportH = window.innerHeight;

    parallaxBlocks.forEach((el) => {
      const holder = el.parentElement || el;
      const rect = holder.getBoundingClientRect();

      if (rect.bottom < -160 || rect.top > viewportH + 160) return;

      const speed = parseFloat(el.dataset.parallax) || 0;
      const centered = rect.top + rect.height / 2 - viewportH / 2;
      const shift = clamp(
        -centered * speed,
        -el.offsetHeight * 0.09,
        el.offsetHeight * 0.09
      );

      el.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0)`;
    });

    parallaxImages.forEach((img) => {
      const holder = img.parentElement;
      if (!holder) return;

      const rect = holder.getBoundingClientRect();

      if (rect.bottom < -120 || rect.top > viewportH + 120) return;

      const speed = parseFloat(img.dataset.parallaxImg) || 0;
      const centered = rect.top + rect.height / 2 - viewportH / 2;
      /* The image is scaled to 1.06, so keep the shift inside that buffer. */
      const buffer = Math.max(0, (rect.height * 0.06) / 2 - 2);
      const shift = clamp(-centered * speed, -buffer, buffer);

      img.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0) scale(1.06)`;
    });
  }

  function onScrollFrame() {
    const y = window.scrollY;

    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? clamp(y / max, 0, 1) : 0;
      progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    if (header) {
      header.classList.toggle('is-scrolled', y > 24);

      if (menuOpen || anchorScrolling || y < 180) {
        header.classList.remove('is-hidden');
      } else if (y > lastScrollY + 6) {
        header.classList.add('is-hidden');
      } else if (y < lastScrollY - 6) {
        header.classList.remove('is-hidden');
      }
    }

    updateParallax();
    lastScrollY = y;
    scrollTicking = false;
  }

  function requestScrollUpdate() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });
  window.addEventListener('load', requestScrollUpdate);

  /* Keep the header visible while an in-page link scrolls to its target. */
  function stopAnchorScroll() {
    anchorScrolling = false;
    window.clearTimeout(anchorTimer);
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;

    const hash = link.getAttribute('href');
    if (!hash || hash === '#' || hash.length < 2) return;
    if (!document.querySelector(hash)) return;

    anchorScrolling = true;
    header?.classList.remove('is-hidden');
    window.clearTimeout(anchorTimer);
    anchorTimer = window.setTimeout(stopAnchorScroll, 5000);
  });

  if ('onscrollend' in window) {
    window.addEventListener('scrollend', stopAnchorScroll, { passive: true });
  }

  ['wheel', 'touchstart', 'keydown'].forEach((eventName) => {
    window.addEventListener(eventName, stopAnchorScroll, { passive: true });
  });

  /* ---------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------- */

  /* The floating hero card has its own rotation; leave it untouched. */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]')).filter(
    (el) => !el.classList.contains('hero__float')
  );

  function showRevealedElement(el) {
    if (el.dataset.revealed === 'true') return;
    el.dataset.revealed = 'true';
    el.classList.add('is-visible');

    /* Once the entrance is done, drop the helper classes so each
       component's own hover transitions take over again. */
    const cleanup = () => {
      window.clearTimeout(el._revealTimer);
      el.classList.remove('reveal-init', 'is-visible');
      el.removeEventListener('transitionend', onTransitionEnd);
    };

    const onTransitionEnd = (event) => {
      if (event.target === el && event.propertyName === 'opacity') cleanup();
    };

    el.addEventListener('transitionend', onTransitionEnd);
    el._revealTimer = window.setTimeout(cleanup, 1600);
  }

  if ('IntersectionObserver' in window && !reduceMotion) {
    revealEls.forEach((el) => el.classList.add('reveal-init'));

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          showRevealedElement(entry.target);
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.01 }
    );

    revealEls.forEach((el) => revealObserver.observe(el));
  }

  /* ---------------------------------------------------------
     Mobile menu
     --------------------------------------------------------- */

  function setMenu(open, returnFocus) {
    if (!menu || !menuToggle) return;

    menuOpen = open;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    menu.setAttribute('aria-hidden', String(!open));
    menu.classList.toggle('is-open', open);
    body.classList.toggle('menu-open', open);

    window.clearTimeout(menu._focusTimer);

    if (open) {
      header?.classList.remove('is-hidden');
      const firstLink = menu.querySelector('a');
      if (firstLink) {
        /* Wait for the overlay to become visible before moving focus. */
        menu._focusTimer = window.setTimeout(() => {
          firstLink.focus({ preventScroll: true });
        }, 60);
      }
    } else if (returnFocus) {
      menuToggle.focus({ preventScroll: true });
    }
  }

  if (menuToggle && menu) {
    menuToggle.addEventListener('click', () => setMenu(!menuOpen, true));

    header?.addEventListener('focusin', () => header.classList.remove('is-hidden'));

    menu.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!link) return;
      setMenu(false, true);
    });

    menuToggle.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuOpen) setMenu(false, true);
    });

    const desktopQuery = window.matchMedia('(min-width: 1081px)');
    const closeMenuOnDesktop = (event) => {
      if (event.matches && menuOpen) setMenu(false, false);
    };

    if (desktopQuery.addEventListener) {
      desktopQuery.addEventListener('change', closeMenuOnDesktop);
    } else {
      desktopQuery.addListener(closeMenuOnDesktop);
    }
  }

  /* ---------------------------------------------------------
     FAQ accordion
     --------------------------------------------------------- */

  document.querySelectorAll('.accordion').forEach((accordion) => {
    const items = Array.from(accordion.querySelectorAll('.accordion__item'));

    items.forEach((item) => {
      const button = item.querySelector('button');
      if (!button) return;

      const panel = document.getElementById(button.getAttribute('aria-controls'));
      const isOpen = item.classList.contains('is-open');

      button.setAttribute('aria-expanded', String(isOpen));
      if (panel) {
        panel.setAttribute('aria-hidden', String(!isOpen));
        panel.inert = !isOpen;
      }

      button.addEventListener('click', () => {
        const shouldOpen = !item.classList.contains('is-open');

        items.forEach((other) => {
          const otherButton = other.querySelector('button');
          const otherPanel = otherButton
            ? document.getElementById(otherButton.getAttribute('aria-controls'))
            : null;
          const open = other === item && shouldOpen;

          other.classList.toggle('is-open', open);
          if (otherButton) otherButton.setAttribute('aria-expanded', String(open));
          if (otherPanel) {
            otherPanel.setAttribute('aria-hidden', String(!open));
            otherPanel.inert = !open;
          }
        });
      });
    });
  });

  /* ---------------------------------------------------------
     Gallery lightbox
     --------------------------------------------------------- */

  const triggers = Array.from(document.querySelectorAll('[data-lightbox]'));

  if (lightbox && triggers.length) {
    const image = lightbox.querySelector('[data-lightbox-image]');
    const caption = lightbox.querySelector('[data-lightbox-caption]');
    const closeBtn = lightbox.querySelector('[data-lightbox-close]');
    const prevBtn = lightbox.querySelector('[data-lightbox-prev]');
    const nextBtn = lightbox.querySelector('[data-lightbox-next]');
    const focusables = [closeBtn, prevBtn, nextBtn].filter(Boolean);

    let currentIndex = 0;
    let lastFocused = null;
    let touchStartX = 0;
    let touchStartY = 0;

    function render(index) {
      currentIndex = (index + triggers.length) % triggers.length;
      const trigger = triggers[currentIndex];
      const thumbnail = trigger.querySelector('img');
      const full = trigger.dataset.full;

      if (!full || !image) return;

      image.src = full;
      image.alt = thumbnail ? thumbnail.alt : '';
      if (caption) caption.textContent = trigger.dataset.caption || '';

      /* Warm the neighbouring full-size files. */
      [-1, 1].forEach((step) => {
        const neighbour = triggers[(currentIndex + step + triggers.length) % triggers.length];
        if (!neighbour || !neighbour.dataset.full) return;
        const preload = new Image();
        preload.src = neighbour.dataset.full;
      });
    }

    function openLightbox(index) {
      lastFocused = document.activeElement;
      render(index);

      lightbox.classList.add('is-open');
      lightbox.inert = false;
      lightbox.setAttribute('aria-hidden', 'false');
      body.classList.add('lightbox-open');
      lightboxOpen = true;

      window.clearTimeout(lightbox._focusTimer);
      lightbox._focusTimer = window.setTimeout(() => {
        closeBtn?.focus({ preventScroll: true });
      }, 60);
    }

    function closeLightbox() {
      window.clearTimeout(lightbox._focusTimer);
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      lightbox.inert = true;
      body.classList.remove('lightbox-open');
      lightboxOpen = false;

      if (lastFocused instanceof HTMLElement) {
        lastFocused.focus({ preventScroll: true });
      }
    }

    function step(direction) {
      render(currentIndex + direction);
    }

    triggers.forEach((trigger, index) => {
      trigger.addEventListener('click', () => openLightbox(index));
    });

    closeBtn?.addEventListener('click', closeLightbox);
    prevBtn?.addEventListener('click', () => step(-1));
    nextBtn?.addEventListener('click', () => step(1));

    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) closeLightbox();
    });

    lightbox.addEventListener(
      'touchstart',
      (event) => {
        const touch = event.changedTouches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
      },
      { passive: true }
    );

    lightbox.addEventListener(
      'touchend',
      (event) => {
        const touch = event.changedTouches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;

        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          step(dx < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );

    document.addEventListener('keydown', (event) => {
      if (lightboxOpen) {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeLightbox();
          return;
        }

        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          step(-1);
          return;
        }

        if (event.key === 'ArrowRight') {
          event.preventDefault();
          step(1);
          return;
        }

        if (event.key === 'Tab' && focusables.length) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];

          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }

        return;
      }

      if (event.key === 'Escape' && menuOpen) {
        setMenu(false, true);
      }
    });
  } else if (menuToggle && menu) {
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuOpen) setMenu(false, true);
    });
  }

  /* ---------------------------------------------------------
     Active section in the header nav
     --------------------------------------------------------- */

  const navLinks = Array.from(document.querySelectorAll('.nav a[href^="#"]'));
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          navLinks.forEach((link) => {
            const active = link.getAttribute('href') === `#${entry.target.id}`;
            link.classList.toggle('is-active', active);
            if (active) {
              link.setAttribute('aria-current', 'true');
            } else {
              link.removeAttribute('aria-current');
            }
          });
        });
      },
      { rootMargin: '-42% 0px -50% 0px', threshold: 0 }
    );

    sections.forEach((section) => sectionObserver.observe(section));
  }

  /* ---------------------------------------------------------
     Motion preference changes
     --------------------------------------------------------- */

  const onMotionPreferenceChange = (event) => {
    reduceMotion = event.matches;

    if (reduceMotion) {
      revealEls.forEach((el) => {
        window.clearTimeout(el._revealTimer);
        el.classList.remove('reveal-init');
        el.classList.add('is-visible');
      });
      parallaxBlocks.forEach((el) => {
        el.style.transform = '';
      });
      parallaxImages.forEach((img) => {
        img.style.transform = '';
      });
    } else {
      updateParallax();
    }
  };

  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', onMotionPreferenceChange);
  } else {
    motionQuery.addListener(onMotionPreferenceChange);
  }

  /* Initial paint. */
  onScrollFrame();
})();
