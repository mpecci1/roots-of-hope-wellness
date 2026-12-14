/* Roots of Hope & Wellness — interactions
   No framework, no build step. Progressive enhancement only. */
(function () {
  'use strict';

  /* --- sticky header shadow on scroll --- */
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('scrolled', window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* --- mobile nav panel --- */
  var toggle = document.querySelector('.nav-toggle');
  var panel = document.querySelector('.mobile-panel');
  if (toggle && panel) {
    var close = panel.querySelector('[data-close]');
    var open = function () { panel.removeAttribute('inert'); panel.classList.add('open'); document.body.style.overflow = 'hidden'; toggle.setAttribute('aria-expanded', 'true'); };
    var shut = function () { panel.classList.remove('open'); panel.setAttribute('inert', ''); document.body.style.overflow = ''; toggle.setAttribute('aria-expanded', 'false'); };
    toggle.addEventListener('click', open);
    if (close) close.addEventListener('click', shut);
    panel.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', shut); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  }

  /* --- scroll reveal (progressive enhancement) ---
     Content is visible by default. Only elements below the fold get hidden
     (.pre) and then animate in on scroll, so nothing is ever stuck invisible
     if JS is slow or disabled. */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    /* Hero / page-hero reveal on LOAD, so a primary CTA that falls below a
       short mobile fold still appears on first paint instead of waiting for a
       scroll. */
    var heroReveals = document.querySelectorAll('.hero .reveal, .page-hero .reveal');
    heroReveals.forEach(function (el) { el.classList.add('pre'); });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        heroReveals.forEach(function (el) { el.classList.add('in'); el.classList.remove('pre'); });
      });
    });

    /* Everything else animates in on scroll. */
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          entry.target.classList.remove('pre');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) {
      if (el.closest('.hero, .page-hero')) return;
      if (el.getBoundingClientRect().top < window.innerHeight * 0.95) return;
      el.classList.add('pre');
      io.observe(el);
    });
  }

  /* --- current year --- */
  var y = document.querySelector('[data-year]');
  if (y) y.textContent = new Date().getFullYear();

  /* --- inquiry forms (Workshops, Contact) ---
     The site has no mail server, so by default the form writes an email in the
     visitor's own mail app and says so. Nothing claims to be sent until it is.
     To deliver straight to the inbox instead, add
     data-endpoint="https://formspree.io/f/XXXX" to the <form>. */
  document.querySelectorAll('form.inquiry').forEach(function (form) {
    var btn = form.querySelector('button[type="submit"]');
    var after = form.querySelector('.form-after');
    var msg = after.querySelector('.form-msg');
    var copyBox = after.querySelector('textarea');
    var copyBtn = after.querySelector('[data-copy]');
    var endpoint = form.getAttribute('data-endpoint');
    var to = form.getAttribute('data-mailto');
    var subject = form.getAttribute('data-subject');

    if (endpoint) {
      btn.firstChild.textContent = 'Send to Elyse';
      form.querySelector('.form-how').hidden = true;
    }

    var compose = function () {
      var lines = [];
      new FormData(form).forEach(function (value, name) {
        if (String(value).trim()) lines.push(name + ': ' + String(value).trim());
      });
      return lines.join('\n');
    };
    var show = function (text, body) {
      copyBox.value = body;
      msg.textContent = '';
      after.hidden = false;
      // a live region has to be visible before its text changes, or it is not announced
      setTimeout(function () { msg.textContent = text; }, 100);
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var body = compose();
      if (!endpoint) {
        // show the copy first, so it is there even if no mail app answers
        show('Your email app should be open with everything filled in. Press send there to finish. If nothing opened, copy your message and email it to ' + to + '.', body);
        window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        return;
      }
      btn.disabled = true;
      fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); })
        .then(function () {
          form.reset();
          show('Thank you. Your message is on its way to Elyse.', body);
        })
        .catch(function () {
          show('That didn’t go through. Please copy your message and email it to ' + to + '.', body);
        })
        .then(function () { btn.disabled = false; });
    });

    copyBtn.addEventListener('click', function () {
      copyBox.select();
      var copied = function () { copyBtn.textContent = 'Copied'; setTimeout(function () { copyBtn.textContent = 'Copy message'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(copyBox.value).then(copied, function () {});
      else if (document.execCommand('copy')) copied();
    });
  });

  /* --- Contact: a reason card preselects the form's topic --- */
  document.querySelectorAll('[data-reason]').forEach(function (card) {
    card.addEventListener('click', function () {
      var select = document.getElementById('c-reason');
      if (select) select.value = card.getAttribute('data-reason');
    });
  });

  /* --- latest essays from Elyse's Substack ---
     The cards in the HTML are the fallback; they are replaced only when the
     feed answers with posts. Text goes in as text, never as HTML. */
  document.querySelectorAll('[data-substack]').forEach(function (grid) {
    if (!window.fetch) return;
    var cards = grid.querySelectorAll('a.post-card[target="_blank"]');
    var plain = grid.querySelector('.post-thumb-plain');
    var limit = parseInt(grid.getAttribute('data-substack'), 10);
    if (!cards.length) return;
    fetch('/api/journal').then(function (r) { return r.ok ? r.json() : { posts: [] }; }).then(function (data) {
      var posts = (data.posts || []).slice(0, limit);
      if (!posts.length) return;
      var anchor = document.createComment('substack');
      grid.insertBefore(anchor, cards[0]);
      posts.forEach(function (post) {
        var card = cards[0].cloneNode(true);
        card.className = 'post-card';
        card.href = post.url;
        card.querySelector('h3').textContent = post.title;
        card.querySelector('p').textContent = post.subtitle;
        var when = post.date ? new Date(post.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
        card.querySelector('.post-meta').textContent = 'Substack' + (when ? ' · ' + when : '');
        var thumb = card.querySelector('.post-thumb');
        if (post.image) {
          var img = document.createElement('img');
          img.alt = ''; img.loading = 'lazy'; img.width = 640; img.height = 400;
          img.src = 'https://substackcdn.com/image/fetch/w_800,c_limit,f_auto,q_auto:good/' + encodeURIComponent(post.image);
          thumb.className = 'post-thumb';
          thumb.replaceChildren(img);
        } else if (plain) {
          thumb.replaceWith(plain.cloneNode(true));
        }
        grid.insertBefore(card, anchor);
      });
      cards.forEach(function (card) { card.remove(); });
      anchor.remove();
    }).catch(function () { /* keep the cards that are already on the page */ });
  });

  /* --- MailerLite newsletter signups ---
     MailerLite answers with { success: true } or the reason it refused, so the
     message says what really happened. Without JS the form still posts into the
     hidden iframe. */
  document.querySelectorAll('form.ml-newsletter').forEach(function (form) {
    var msg = form.querySelector('.form-msg');
    var btn = form.querySelector('button[type="submit"]');
    var say = function (ok, text) { msg.className = 'form-msg ' + (ok ? 'ok' : 'err'); msg.textContent = text; };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      btn.disabled = true; btn.style.opacity = '.7';
      fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)), headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.success) { say(true, form.getAttribute('data-success')); form.reset(); return; }
          var fields = data.errors && data.errors.fields;
          say(false, (fields && fields.email && fields.email[0]) || 'That didn’t go through. Please try again in a moment.');
        })
        .catch(function () { say(false, 'That didn’t go through. Please try again, or email RHW@rootsofhopeandwellness.com to be added.'); })
        .then(function () { btn.disabled = false; btn.style.opacity = ''; });
    });
  });
})();
