/* I.S.P – Ivoire Services & Protection – scripts du site (sans dépendance) */
(() => {
  'use strict';
  document.documentElement.classList.add('js');

  /* ---------- En-tête : ombre au défilement ---------- */
  const header = document.querySelector('[data-header]');
  const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Menu mobile ---------- */
  const nav = document.querySelector('[data-nav]');
  const toggle = document.querySelector('[data-nav-toggle]');
  const setMenu = (open) => {
    nav?.classList.toggle('is-open', open);
    toggle?.setAttribute('aria-expanded', String(open));
    toggle?.querySelector('.sr-only')?.replaceChildren(open ? 'Fermer le menu' : 'Ouvrir le menu');
  };
  toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  nav?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Lien actif selon la section visible ---------- */
  const links = [...document.querySelectorAll('.nav ul a[href^="#"]')];
  const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${entry.target.id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => spy.observe(s));
  }

  /* ---------- Apparition au défilement ---------- */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((el, i) => { el.style.transitionDelay = `${(i % 3) * 80}ms`; io.observe(el); });
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  /* ---------- Visionneuse d'images ---------- */
  const lightbox = document.querySelector('[data-lightbox]');
  if (lightbox && typeof lightbox.showModal === 'function') {
    const img = lightbox.querySelector('[data-lightbox-img]');
    const caption = lightbox.querySelector('[data-lightbox-caption]');
    document.querySelector('[data-gallery]')?.addEventListener('click', (e) => {
      const item = e.target.closest('a');
      if (!item) return;
      e.preventDefault();
      img.src = item.getAttribute('href');
      img.alt = item.querySelector('img')?.alt ?? '';
      caption.textContent = item.dataset.caption ?? '';
      lightbox.showModal();
    });
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.closest('[data-lightbox-close]')) lightbox.close();
    });
  }

  /* ---------- Année du pied de page ---------- */
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  /* ---------- Formulaire IZI Care ---------- */
  const form = document.querySelector('[data-izi-form]');
  if (!form) return;

  const status = form.querySelector('[data-status]');
  const submit = form.querySelector('[data-submit]');
  const consent = form.querySelector('input[name="consentement"]');
  const consentErr = form.querySelector('#f-consent-err');

  const messages = {
    valueMissing: 'Ce champ est obligatoire.',
    typeMismatch: 'Veuillez saisir une adresse e-mail valide.',
    tooShort: (el) => `Veuillez saisir au moins ${el.minLength} caractères.`,
  };

  const errorFor = (el) => {
    const v = el.validity;
    if (v.valueMissing) return messages.valueMissing;
    if (v.typeMismatch) return messages.typeMismatch;
    if (v.tooShort) return messages.tooShort(el);
    return '';
  };

  const showError = (el) => {
    const out = form.querySelector(`#${el.id}-err`);
    const msg = errorFor(el);
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (out) {
      out.textContent = msg;
      if (msg) el.setAttribute('aria-describedby', out.id); else el.removeAttribute('aria-describedby');
    }
    return !msg;
  };

  const fields = [...form.querySelectorAll('input[required]:not([type="checkbox"]), textarea[required]')];
  fields.forEach((el) => {
    el.addEventListener('blur', () => { if (el.value) showError(el); });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') showError(el); });
  });

  const setStatus = (type, text) => {
    status.className = `form__status ${type === 'ok' ? 'is-ok' : type === 'err' ? 'is-err' : ''}`;
    status.textContent = text;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatus('', '');

    // Validation côté client
    const invalid = fields.filter((el) => !showError(el));
    const consentOk = consent ? consent.checked : true;
    if (consentErr) consentErr.textContent = consentOk ? '' : 'Merci de cocher cette case pour envoyer votre demande.';
    if (invalid.length || !consentOk) {
      (invalid[0] ?? consent)?.focus();
      return;
    }

    // Clé non configurée : on évite un envoi voué à l'échec
    const key = form.querySelector('input[name="access_key"]')?.value ?? '';
    if (!key || key.startsWith('VOTRE_')) {
      setStatus('err', 'Le formulaire n’est pas encore relié à IZI Care. Contactez-nous par téléphone ou par e-mail en attendant.');
      return;
    }

    submit.classList.add('is-loading');
    submit.disabled = true;

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      let data = {};
      try { data = await res.json(); } catch { /* réponse non JSON */ }

      if (res.ok && data.success !== false) {
        form.reset();
        fields.forEach((el) => el.removeAttribute('aria-invalid'));
        setStatus('ok', 'Merci ! Votre demande a bien été envoyée. Notre équipe vous recontacte très vite.');
      } else {
        setStatus('err', data.message || 'L’envoi a échoué. Merci de réessayer ou de nous appeler au 01 03 45 41 19.');
      }
    } catch {
      setStatus('err', 'Connexion impossible. Vérifiez votre réseau puis réessayez, ou appelez-nous au 01 03 45 41 19.');
    } finally {
      submit.classList.remove('is-loading');
      submit.disabled = false;
      status.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
})();
