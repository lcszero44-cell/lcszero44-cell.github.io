// Lightweight Auto-Detect i18n Engine + Discreet Glassmorphism Switcher + Universal Fallback
(function () {
  const STORAGE_KEY = 'lucas_portfolio_lang';
  const SUPPORTED = ['pt', 'en', 'zh', 'es', 'it', 'fr', 'de'];
  const DEFAULT_FALLBACK = 'en';

  function getNested(obj, path) {
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
  }

  function normalizeLangTag(tag) {
    if (!tag || typeof tag !== 'string') return null;
    const base = tag.toLowerCase().trim().split(/[-_]/)[0];
    return SUPPORTED.includes(base) ? base : null;
  }

  function detectInitialLanguage() {
    // 1. Optional URL override (?lang=en, ?lang=zh, etc.)
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = normalizeLangTag(params.get('lang'));
      if (fromUrl) return { lang: fromUrl, isFallback: false };
    } catch (_) {}

    // 2. Previously saved manual selection in localStorage
    try {
      const saved = normalizeLangTag(localStorage.getItem(STORAGE_KEY));
      if (saved) return { lang: saved, isFallback: false };
    } catch (_) {}

    // 3. Browser language list (navigator.languages -> navigator.language)
    const candidates = [];
    if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
      candidates.push(...navigator.languages);
    }
    if (navigator.language) {
      candidates.push(navigator.language);
    }

    for (const raw of candidates) {
      const matched = normalizeLangTag(raw);
      if (matched) return { lang: matched, isFallback: false };
    }

    // 4. Universal international fallback -> English + native browser translate="yes"
    return { lang: DEFAULT_FALLBACK, isFallback: true };
  }

  let currentLang = 'pt';

  function applyLanguage(lang, { persist = false, isFallback = false } = {}) {
    const dicts = window.PORTFOLIO_TRANSLATIONS || {};
    const resolved = dicts[lang] ? lang : DEFAULT_FALLBACK;
    const dict = dicts[resolved];
    if (!dict) return;

    currentLang = resolved;

    // Update HTML attributes for SEO, accessibility, and native browser auto-translate support
    const htmlEl = document.documentElement;
    htmlEl.setAttribute('lang', dict.htmlLang || resolved);
    htmlEl.setAttribute('translate', 'yes');
    if (isFallback) {
      htmlEl.setAttribute('data-i18n-fallback', 'true');
    } else {
      htmlEl.removeAttribute('data-i18n-fallback');
    }

    // Update <title> and <meta name="description">
    if (dict.metaTitle) {
      document.title = dict.metaTitle;
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && dict.metaDescription) {
      metaDesc.setAttribute('content', dict.metaDescription);
    }

    // Translate plain text nodes
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const val = getNested(dict, key);
      if (typeof val === 'string') {
        el.textContent = val;
      }
    });

    // Translate rich HTML nodes (controlled dictionary strings with emphasis tags)
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      const val = getNested(dict, key);
      if (typeof val === 'string') {
        el.innerHTML = val;
      }
    });

    // Translate title tooltips and aria-labels
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      const val = getNested(dict, key);
      if (typeof val === 'string') {
        el.setAttribute('title', val);
      }
    });

    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      const val = getNested(dict, key);
      if (typeof val === 'string') {
        el.setAttribute('aria-label', val);
      }
    });

    // Localize WhatsApp pre-filled greeting
    const waLink = document.getElementById('whatsapp-contact-link');
    if (waLink && dict.waMessage) {
      waLink.href = 'https://wa.me/5591981633202?text=' + encodeURIComponent(dict.waMessage);
    }

    // Update switcher button label & active checkmarks
    const codeLabel = document.getElementById('lang-current-code');
    if (codeLabel) {
      codeLabel.textContent = dict.code;
    }

    document.querySelectorAll('.lang-option').forEach((btn) => {
      const optLang = btn.getAttribute('data-lang');
      const isSelected = optLang === resolved;
      btn.setAttribute('aria-checked', String(isSelected));
      const check = btn.querySelector('.lang-check');
      if (check) {
        check.classList.toggle('opacity-0', !isSelected);
        check.classList.toggle('opacity-100', isSelected);
      }
      btn.classList.toggle('bg-cyan-500/15', isSelected);
      btn.classList.toggle('text-cyan-200', isSelected);
    });

    // Save preference if user manually chose a language
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, resolved);
      } catch (_) {}
    }

    // Expose active translator helper for dynamic JS interactions (e.g., Copy Email toast)
    window.__PORTFOLIO_I18N__ = {
      lang: resolved,
      t: (path) => getNested(dict, path) || '',
      setLanguage: (nextLang) => applyLanguage(nextLang, { persist: true, isFallback: false })
    };
  }

  // Lazy-load lightweight Google Translate fallback ONLY if user clicks "Other language (Auto)"
  let gtLoaded = false;
  function loadUniversalTranslateFallback() {
    const host = document.getElementById('universal-translate-host');
    if (!host) return;
    host.classList.remove('hidden');

    if (gtLoaded) return;
    gtLoaded = true;

    window.googleTranslateElementInit = function () {
      if (window.google && window.google.translate) {
        new window.google.translate.TranslateElement(
          {
            pageLanguage: currentLang === 'pt' ? 'pt' : 'en',
            autoDisplay: false
          },
          'google_translate_element'
        );
      }
    };

    const script = document.createElement('script');
    script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.async = true;
    document.head.appendChild(script);
  }

  function bindSwitcherUI() {
    const toggleBtn = document.getElementById('lang-switcher-btn');
    const dropdown = document.getElementById('lang-dropdown');
    const autoBtn = document.getElementById('lang-auto-translate-btn');
    const closeHostBtn = document.getElementById('close-translate-host');

    if (!toggleBtn || !dropdown) return;

    function closeMenu() {
      dropdown.classList.add('hidden');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }

    function openMenu() {
      dropdown.classList.remove('hidden');
      toggleBtn.setAttribute('aria-expanded', 'true');
    }

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = !dropdown.classList.contains('hidden');
      if (isOpen) closeMenu();
      else openMenu();
    });

    document.querySelectorAll('.lang-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-lang');
        applyLanguage(chosen, { persist: true, isFallback: false });
        closeMenu();
      });
    });

    if (autoBtn) {
      autoBtn.addEventListener('click', () => {
        closeMenu();
        loadUniversalTranslateFallback();
      });
    }

    if (closeHostBtn) {
      closeHostBtn.addEventListener('click', () => {
        const host = document.getElementById('universal-translate-host');
        if (host) host.classList.add('hidden');
      });
    }

    document.addEventListener('click', (e) => {
      if (!dropdown.classList.contains('hidden') && !dropdown.contains(e.target) && !toggleBtn.contains(e.target)) {
        closeMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
  }

  // Initialize synchronously right after DOM exists so visitors see zero delay
  function init() {
    const { lang, isFallback } = detectInitialLanguage();
    applyLanguage(lang, { persist: false, isFallback });
    bindSwitcherUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
