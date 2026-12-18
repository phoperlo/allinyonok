/* ALLINYONOK — интерактив сайта-визитки */
(() => {
  'use strict';

  document.documentElement.classList.add('js');

  const TWITCH_LOGIN = 'allinyonok';
  const LIVE_API = 'https://decapi.me/twitch';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /* ---------- Мобильное меню ---------- */
  const menuBtn = $('.menu-btn');
  const mobileMenu = $('#mobile-menu');

  const closeMenu = () => {
    if (!menuBtn || !mobileMenu) return;
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Открыть меню');
    mobileMenu.hidden = true;
    document.body.classList.remove('menu-open');
  };

  const openMenu = () => {
    if (!menuBtn || !mobileMenu) return;
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'Закрыть меню');
    mobileMenu.hidden = false;
    document.body.classList.add('menu-open');
  };

  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => {
      const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
      isOpen ? closeMenu() : openMenu();
    });

    $$('a', mobileMenu).forEach((link) => link.addEventListener('click', closeMenu));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });

    document.addEventListener('pointerdown', (event) => {
      if (menuBtn.getAttribute('aria-expanded') !== 'true') return;
      if (event.target.closest('.site-header')) return;
      closeMenu();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 980) closeMenu();
    });
  }

  /* ---------- Появление блоков при скролле ---------- */
  const revealItems = $$('.reveal');

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    );

    revealItems.forEach((item) => revealObserver.observe(item));

    // Страховка: если элемент почему-то не попал в зону наблюдения
    window.setTimeout(() => {
      revealItems.forEach((item) => item.classList.add('is-visible'));
    }, 4000);
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  /* ---------- Активный пункт меню ---------- */
  const navLinks = $$('.main-nav a');
  const navSections = navLinks
    .map((link) => $(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && navSections.length) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('href') === id);
          });
        });
      },
      { rootMargin: '-38% 0px -55% 0px', threshold: 0 }
    );

    navSections.forEach((section) => sectionObserver.observe(section));
  }

  /* ---------- Сегодняшний день в расписании ---------- */
  const today = new Date().getDay() || 7;
  const todayCell = $(`[data-day="${today}"]`);
  if (todayCell) {
    todayCell.classList.add('is-today');
    todayCell.setAttribute('title', 'Сегодня');
  }

  /* ---------- Статус эфира (DecAPI → Twitch) ---------- */
  const setLiveState = (online, game) => {
    $$('[data-live-pill]').forEach((pill) => {
      pill.classList.toggle('is-live', online);
      pill.classList.toggle('is-offline', !online);
      pill.title = online ? 'Сейчас в эфире на Twitch' : 'Сейчас не в эфире';
    });

    $$('[data-live-label]').forEach((label) => {
      label.textContent = online ? 'в эфире' : 'офлайн';
    });

    $$('[data-live-game]').forEach((label) => {
      label.textContent = online ? game || 'на Twitch' : 'скоро вернусь';
    });
  };

  const refreshLiveStatus = async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);

    try {
      const [uptimeResponse, gameResponse] = await Promise.all([
        fetch(`${LIVE_API}/uptime/${TWITCH_LOGIN}`, { signal: controller.signal, cache: 'no-store' }),
        fetch(`${LIVE_API}/game/${TWITCH_LOGIN}`, { signal: controller.signal, cache: 'no-store' }),
      ]);

      if (!uptimeResponse.ok) return;

      const uptime = (await uptimeResponse.text()).trim();
      const online = Boolean(uptime) && !/offline|офлайн|not live|не в эфире|not found|error/i.test(uptime);

      let game = '';
      if (gameResponse.ok) {
        const rawGame = (await gameResponse.text()).trim();
        if (rawGame && !/offline|not found|error|unknown/i.test(rawGame)) game = rawGame;
      }

      setLiveState(online, game);
    } catch (_error) {
      // Если внешний сервис недоступен, остаётся состояние, указанное в разметке.
    } finally {
      window.clearTimeout(timer);
    }
  };

  refreshLiveStatus();
  window.setInterval(refreshLiveStatus, 3 * 60 * 1000);

  /* ---------- Копирование адреса USDT ---------- */
  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_error) {
        // пробуем запасной способ ниже
      }
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (_error) {
      copied = false;
    }
    textarea.remove();
    return copied;
  };

  $$('[data-copy-target]').forEach((button) => {
    button.addEventListener('click', async () => {
      const target = document.getElementById(button.dataset.copyTarget);
      const label = $('.copy-label', button);
      const status = $('[data-copy-status]');
      if (!target || !label) return;

      const text = target.textContent.trim();
      const copied = await copyText(text);

      window.clearTimeout(button._copyTimer);

      if (copied) {
        button.classList.add('is-copied');
        label.textContent = 'Скопировано';
        if (status) status.textContent = 'Адрес USDT TRC20 скопирован в буфер обмена';
      } else {
        label.textContent = 'Скопируй выделенное';
        if (status) status.textContent = 'Не удалось скопировать автоматически. Выделите адрес и скопируйте вручную.';

        const range = document.createRange();
        range.selectNodeContents(target);
        const selection = window.getSelection();
        if (selection) {
          selection.removeAllRanges();
          selection.addRange(range);
        }
      }

      button._copyTimer = window.setTimeout(() => {
        button.classList.remove('is-copied');
        label.textContent = 'Скопировать';
        if (status) status.textContent = '';
      }, 2600);
    });
  });
})();
