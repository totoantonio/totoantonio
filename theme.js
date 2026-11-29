/* Shared behaviour: theme toggle, scroll reveal, hero badge veil.
   Loaded in <head> so the saved theme is applied before first paint. */

(() => {
  'use strict';

  const root = document.documentElement;
  const STORAGE_KEY = 'maceq-theme';
  const CONSENT_STORAGE_KEY = 'site-privacy-consent-v1';
  const GOOGLE_TAG_ID = 'G-MVT06V95WT';
  const META_PIXEL_ID = '4743844149273433';

  root.classList.add('js');

  // --- Apply the theme immediately, before anything renders. ---
  // Follows the Mac/phone appearance until the visitor picks one with the toggle.
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  let saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* blocked storage: follow the system */ }
  root.dataset.theme = saved === 'dark' || saved === 'light' ? saved : (systemDark.matches ? 'dark' : 'light');
  systemDark.addEventListener('change', e => { if (!saved) root.dataset.theme = e.matches ? 'dark' : 'light'; });

  const currentTheme = () => root.dataset.theme || 'light';

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', () => {
    /* Skip link: first thing a keyboard user tabs to, jumps past the menus to the page's main heading */
    const skipTarget = document.querySelector('main') || document.querySelector('h1');
    if (skipTarget) {
      if (!skipTarget.id) skipTarget.id = 'content';
      if (!skipTarget.hasAttribute('tabindex')) skipTarget.tabIndex = -1;
      skipTarget.classList.add('skip-target');
      const skip = document.createElement('a');
      skip.className = 'skip-link';
      skip.href = '#' + skipTarget.id;
      skip.textContent = 'Skip to Content';
      document.body.prepend(skip);
    }

    let consent = { analytics: false, marketing: false };
    let hasSavedConsent = false;
    let googleInitialized = false;
    let metaInitialized = false;

    try {
      const savedConsent = JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) || 'null');
      if (
        savedConsent &&
        savedConsent.version === 1 &&
        typeof savedConsent.analytics === 'boolean' &&
        typeof savedConsent.marketing === 'boolean'
      ) {
        consent = { analytics: savedConsent.analytics, marketing: savedConsent.marketing };
        hasSavedConsent = true;
      }
    } catch {
      // Treat unreadable consent state as no consent.
    }


    const siteNav = document.querySelector('.site-nav');
    const siteNavToggle = siteNav?.querySelector('.site-nav-toggle');
    const siteNavLinks = siteNav?.querySelector('.site-nav-links');
    const sitePageHeading = document.querySelector('.site-page-heading');
    const mobileNavigation = window.matchMedia('(max-width: 600px)');

    if (siteNav && siteNavToggle && siteNavLinks) {
      let siteNavAnimationFrame = 0;

      const setSiteNavOpen = (open) => {
        const isOpen = mobileNavigation.matches && open;
        siteNavToggle.setAttribute('aria-expanded', String(isOpen));
        siteNavToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
        siteNavLinks.classList.toggle('is-open', isOpen);
      };

      const updateDockedSiteTitle = () => {
        siteNavAnimationFrame = 0;
        const shouldDock = mobileNavigation.matches && sitePageHeading &&
          sitePageHeading.getBoundingClientRect().top <= siteNav.getBoundingClientRect().bottom + 8;
        siteNav.classList.toggle('is-docked', Boolean(shouldDock));
        siteNav.classList.toggle('is-scrolled', window.scrollY > 4);
        document.body.classList.toggle('site-brand-docked', Boolean(shouldDock));
      };

      const requestDockedSiteTitleUpdate = () => {
        if (siteNavAnimationFrame) return;
        siteNavAnimationFrame = requestAnimationFrame(updateDockedSiteTitle);
      };

      siteNavToggle.addEventListener('click', () => {
        setSiteNavOpen(siteNavToggle.getAttribute('aria-expanded') !== 'true');
      });

      siteNavLinks.addEventListener('click', (event) => {
        if (event.target instanceof Element && event.target.closest('a')) setSiteNavOpen(false);
      });

      document.addEventListener('click', (event) => {
        if (
          siteNavToggle.getAttribute('aria-expanded') === 'true' &&
          event.target instanceof Element &&
          !event.target.closest('.site-nav')
        ) setSiteNavOpen(false);
      });

      document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || siteNavToggle.getAttribute('aria-expanded') !== 'true') return;
        setSiteNavOpen(false);
        siteNavToggle.focus();
      });

      mobileNavigation.addEventListener('change', () => {
        setSiteNavOpen(false);
        requestDockedSiteTitleUpdate();
      });
      window.addEventListener('scroll', requestDockedSiteTitleUpdate, { passive: true });
      window.addEventListener('resize', requestDockedSiteTitleUpdate);
      setSiteNavOpen(false);
      requestDockedSiteTitleUpdate();
    }

    const removeCookies = (matches) => {
      const names = document.cookie
        .split(';')
        .map((cookie) => cookie.split('=')[0].trim())
        .filter((name) => matches(name));

      names.forEach((name) => {
        document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
        document.cookie = `${name}=; Max-Age=0; path=/; domain=${location.hostname}; SameSite=Lax`;
      });
    };

    const updateGoogleConsent = (granted) => {
      if (!granted) {
        if (window.gtag && googleInitialized) {
          window.gtag('consent', 'update', {
            analytics_storage: 'denied',
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied'
          });
        }
        removeCookies((name) => name === '_ga' || name === '_gid' || name === '_gat' || name.startsWith('_ga_'));
        return;
      }

      if (!window.gtag) {
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () {
          window.dataLayer.push(arguments);
        };
      }

      if (!googleInitialized) {
        window.gtag('consent', 'default', {
          analytics_storage: 'denied',
          ad_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied'
        });
      }

      window.gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });

      if (!googleInitialized) {
        window.gtag('js', new Date());
        window.gtag('config', GOOGLE_TAG_ID);
        googleInitialized = true;

        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`;
        document.head.appendChild(script);
      } else {
        window.gtag('event', 'page_view', { page_location: location.href });
      }
    };

    const updateMetaConsent = (granted) => {
      if (!granted) {
        if (window.fbq && metaInitialized) window.fbq('consent', 'revoke');
        removeCookies((name) => name === '_fbp' || name === '_fbc');
        return;
      }

      if (!window.fbq) {
        const fbq = function () {
          if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
          else fbq.queue.push(arguments);
        };
        fbq.push = fbq;
        fbq.loaded = true;
        fbq.version = '2.0';
        fbq.queue = [];
        window.fbq = fbq;
        window._fbq = fbq;

        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.appendChild(script);
      }

      window.fbq('consent', 'grant');
      if (!metaInitialized) {
        window.fbq('init', META_PIXEL_ID);
        metaInitialized = true;
      }
      window.fbq('track', 'PageView');
    };

    const settingsButton = document.createElement('button');
    settingsButton.type = 'button';
    settingsButton.className = 'privacy-settings';
    settingsButton.innerHTML = `
      <svg class="privacy-settings-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <defs>
          <mask id="cookie-bites">
            <rect width="32" height="32" fill="white" />
            <circle cx="27.5" cy="5" r="4.2" fill="black" />
            <circle cx="29.5" cy="12.5" r="3.5" fill="black" />
          </mask>
        </defs>
        <circle cx="16" cy="16" r="13" fill="#D99A52" stroke="#A9682D" stroke-width="1.5" mask="url(#cookie-bites)" />
        <circle cx="11" cy="10" r="1.8" fill="#70401F" />
        <circle cx="18" cy="8" r="1.5" fill="#70401F" />
        <circle cx="20.5" cy="17" r="2" fill="#70401F" />
        <circle cx="10" cy="20" r="1.6" fill="#70401F" />
        <circle cx="16" cy="25" r="1.4" fill="#70401F" />
      </svg>
    `;
    settingsButton.hidden = true; /* shown only if no footer Privacy Choices link exists */
    settingsButton.setAttribute('aria-label', 'Privacy Settings: change analytics and advertising consent');
    settingsButton.title = 'Privacy Settings';

    const consentPanel = document.createElement('section');
    consentPanel.className = 'privacy-consent';
    consentPanel.setAttribute('aria-label', 'Privacy Choices');
    consentPanel.hidden = true; /* opens from footer link or settings button; optional cookies stay off until chosen */
    consentPanel.innerHTML = `
      <h2>Privacy Choices</h2>
      <p>This site serves its fonts locally with no third-party font requests. Analytics and advertising are optional; choose each separately. <a href="website-privacy">Privacy policy</a></p>
      <div class="privacy-consent-options">
        <label><input type="checkbox" data-analytics-choice> Analytics (Google)</label>
        <label><input type="checkbox" data-marketing-choice> Advertising (Meta)</label>
      </div>
      <div class="privacy-consent-actions">
        <button type="button" data-reject-optional>Reject Optional</button>
        <button type="button" data-save-choices>Save Choices</button>
        <button type="button" data-accept-all>Allow All</button>
      </div>
    `;

    const analyticsChoice = consentPanel.querySelector('[data-analytics-choice]');
    const marketingChoice = consentPanel.querySelector('[data-marketing-choice]');

    /* Cookie panel: closed vs open. Every open/close goes through here;
       openedAtY tracks scroll position when opened. */
    let openedAtY = null;
    let lastPrivacyOpener = settingsButton;
    const hasFooterPrivacyTrigger = () => Boolean(document.querySelector('.footer-privacy'));
    const setPanelOpen = (open) => {
      consentPanel.hidden = !open;
      settingsButton.hidden = open || hasFooterPrivacyTrigger();
      openedAtY = open ? window.scrollY : null;
    };

    const saveConsent = (nextConsent) => {
      consent = nextConsent;
      hasSavedConsent = true;
      try {
        localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ version: 1, ...consent, updatedAt: new Date().toISOString() }));
      } catch {
        // Keep the choice for this page view when storage is unavailable.
      }

      updateGoogleConsent(consent.analytics);
      updateMetaConsent(consent.marketing);
      setPanelOpen(false);
    };

    const openPrivacyPanel = (opener) => {
      lastPrivacyOpener = opener || settingsButton;
      analyticsChoice.checked = consent.analytics;
      marketingChoice.checked = consent.marketing;
      setPanelOpen(true);
      analyticsChoice.focus();
    };

    window.openPrivacyChoices = openPrivacyPanel;

    settingsButton.addEventListener('click', () => {
      openPrivacyPanel(settingsButton);
    });

    consentPanel.querySelector('[data-reject-optional]').addEventListener('click', () => {
      saveConsent({ analytics: false, marketing: false });
    });
    consentPanel.querySelector('[data-save-choices]').addEventListener('click', () => {
      saveConsent({ analytics: analyticsChoice.checked, marketing: marketingChoice.checked });
    });
    consentPanel.querySelector('[data-accept-all]').addEventListener('click', () => {
      saveConsent({ analytics: true, marketing: true });
    });

    document.body.append(settingsButton, consentPanel);
    requestAnimationFrame(() => {
      if (!hasFooterPrivacyTrigger() && consentPanel.hidden) settingsButton.hidden = false;
    });

    /* closing without saving keeps the previous choice */
    const dismissConsentPanel = () => {
      if (!consentPanel.hidden) setPanelOpen(false);
    };

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (
        consentPanel.hidden ||
        !(target instanceof Node) ||
        consentPanel.contains(target) ||
        settingsButton.contains(target) ||
        (target instanceof Element && target.closest('.footer-privacy'))
      ) return;

      dismissConsentPanel();
    });

    /* scrolling 30px either way closes it; smaller jitter (a thumb resting on a phone) does not */
    window.addEventListener('scroll', () => {
      if (openedAtY !== null && Math.abs(window.scrollY - openedAtY) >= 30) dismissConsentPanel();
    }, { passive: true });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || consentPanel.hidden) return;
      dismissConsentPanel();
      if (lastPrivacyOpener && typeof lastPrivacyOpener.focus === 'function') lastPrivacyOpener.focus();
    });

    if (hasSavedConsent) {
      updateGoogleConsent(consent.analytics);
      updateMetaConsent(consent.marketing);
    } else {
      updateGoogleConsent(false);
      updateMetaConsent(false);
    }

    document.addEventListener('click', (event) => {
      const link = event.target instanceof Element ? event.target.closest('a[data-analytics-event]') : null;
      if (!link || (!consent.analytics && !consent.marketing)) return;

      const eventName = link.dataset.analyticsEvent;
      const itemId = link.dataset.itemId;
      const itemName = link.dataset.itemName;
      if (!['select_item', 'begin_checkout'].includes(eventName) || !itemId || !itemName) return;

      event.preventDefault();
      let navigated = false;
      let fallbackId = 0;
      let navigationId = 0;
      const navigate = () => {
        if (navigated) return;
        navigated = true;
        window.clearTimeout(fallbackId);
        window.clearTimeout(navigationId);
        window.location.assign(link.href);
      };
      const scheduleNavigation = () => {
        if (!navigationId) navigationId = window.setTimeout(navigate, 180);
      };
      fallbackId = window.setTimeout(navigate, 800);
      const item = { item_id: itemId, item_name: itemName, item_category: 'Mac apps' };

      if (consent.analytics && window.gtag) {
        const params = { items: [item], transport_type: 'beacon', event_callback: scheduleNavigation, event_timeout: 650 };
        if (eventName === 'select_item') params.item_list_name = 'Selected work';
        window.gtag('event', eventName, params);
      } else {
        scheduleNavigation();
      }

      if (consent.marketing && window.fbq) {
        const metaEvent = eventName === 'select_item' ? 'ViewContent' : 'InitiateCheckout';
        window.fbq('track', metaEvent, { content_ids: [itemId], content_name: itemName, content_type: 'product' });
      }

    });

    // --- Theme toggle ---
    const toggle = document.querySelector('.theme-toggle');

    if (toggle) {
      const label = () => {
        const next = currentTheme() === 'dark' ? 'light' : 'dark';
        toggle.setAttribute('aria-label', `Switch to ${next} appearance`);
      };

      toggle.addEventListener('click', () => {
        const next = currentTheme() === 'dark' ? 'light' : 'dark';
        root.dataset.theme = next;
        saved = next;
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // Not fatal — the theme still applies for this page view.
        }
        label();
      });

      label();
    }

    // --- Testimonial rotator ---
    const rotators = document.querySelectorAll('[data-testimonial-rotator]');

    rotators.forEach((rotator) => {
      const items = Array.from(rotator.querySelectorAll('.testimonial-item'));
      const dots = Array.from(rotator.querySelectorAll('.testimonial-dot'));

      if (items.length < 2) return;

      let currentIndex = 0;
      let timerId = null;

      const showSlide = (nextIndex) => {
        currentIndex = nextIndex;
        items.forEach((item, index) => {
          const isActive = index === nextIndex;
          item.classList.toggle('active', isActive);
          item.setAttribute('aria-hidden', String(!isActive));
        });
        dots.forEach((dot, index) => {
          const isActive = index === nextIndex;
          dot.classList.toggle('active', isActive);
          dot.setAttribute('aria-selected', String(isActive));
          dot.setAttribute('tabindex', String(isActive ? 0 : -1));
        });
      };

      const restartTimer = () => {
        if (reduceMotion) return;
        if (timerId) window.clearInterval(timerId);
        timerId = window.setInterval(() => {
          showSlide((currentIndex + 1) % items.length);
        }, 4200);
      };

      dots.forEach((dot, index) => {
        dot.addEventListener('click', () => {
          showSlide(index);
          restartTimer();
        });
      });

      rotator.addEventListener('mouseenter', () => {
        if (timerId) window.clearInterval(timerId);
      });

      rotator.addEventListener('mouseleave', () => {
        restartTimer();
      });

      showSlide(0);
      restartTimer();
    });

    // --- Scroll reveal ---
    const targets = document.querySelectorAll('.reveal');

    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('visible'));
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -12% 0px', threshold: 0.08 }
      );

      targets.forEach((el) => observer.observe(el));
    }
  });
})();
