(function () {
  'use strict';
  var M = window.META;
  var IMG = 'assets/p-v4/';
  var O = 88;                       // los frames de Figma empiezan la hoja en x = y = 88
  var SW = 1632, SH = 913;          // foto de la mesa
  var PAGE = { x: 201, y: 155, w: 910, h: 654 };   // hojas blancas dentro de la foto
  var BS = PAGE.w / 1264;
  var BX = PAGE.x, BY = PAGE.y + (PAGE.h - 848 * BS) / 2;

  var ORDER = ['idx', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
  var TITLES = { idx: 'Índice', p1: 'Ariel Szarfsztejn', p2: 'Envíos aéreos y Hot Sale', p3: 'Expansión logística', p4: 'Efecto MeLi', p5: 'Commerce y deportes', p6: 'Mercado Pago', p7: 'Premios' };
  var IDX_LINKS = { s1: 'p1', s2: 'p2', s3: 'p3', s4: 'p4', s5: 'p5', s6: 'p6', s7: 'p7' };

  // geolocalizadores de "Envíos aéreos" (centro del pin, coordenadas de Figma) → contenedor que muestran
  var PINS = { p2: [
    { x: 351, y: 412, g: 'mendoza', n: 'Mendoza' }, { x: 471, y: 452, g: 'ezeiza', n: 'Ezeiza' },
    { x: 338, y: 491, g: 'neuquen', n: 'Neuquén' }, { x: 323, y: 562, g: 'bariloche', n: 'Bariloche' },
    { x: 387, y: 603, g: 'trelew', n: 'Trelew' }, { x: 363, y: 846, g: 'ushuaia', n: 'Ushuaia' }
  ] };
  // estados alternativos: botón que lo activa (estado normal) y botón para volver (estado alternativo)
  var ALT = {
    p5: { label: 'Ver Road Show', on: [1146, 860, 166, 42], off: [758, 612, 180, 46], hideSlots: ['2'], needs: null },
    p6: { label: 'Ver Inteligencia Colectiva', on: [533, 866, 48, 48], off: [533, 866, 48, 48], hideSlots: ['0'], needs: '0' }
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var scene = $('#scene'), book = $('#book'), pagesEl = $('#pages');
  book.style.transform = 'translate(' + BX + 'px,' + BY + 'px) scale(' + BS + ')';

  function fit() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var s = Math.min(vw / SW, vh / SH);
    scene.style.transform = 'translate(' + (vw - SW * s) / 2 + 'px,' + (vh - SH * s) / 2 + 'px) scale(' + s + ')';
  }
  window.addEventListener('resize', fit); fit();

  /* progreso guardado (figuritas pegadas) */
  var KEY = 'pr-recap-2026-album-v4', got = {};
  try { got = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(got)); } catch (e) {} }
  function has(p, k) { return !!got[p + ':' + k]; }

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function box(e, r) { e.style.left = (r[0] - O) + 'px'; e.style.top = (r[1] - O) + 'px'; e.style.width = r[2] + 'px'; e.style.height = r[3] + 'px'; return e; }
  function img(src, cls, r) { var i = el('img', cls); i.src = src; i.alt = ''; i.decoding = 'async'; if (r) box(i, r); return i; }

  // precarga de todas las imágenes del álbum
  setTimeout(function () {
    ORDER.forEach(function (k) {
      var m = M[k]; (new Image()).src = IMG + k + '_base.webp';
      Object.keys(m.stick).forEach(function (s) { (new Image()).src = IMG + k + '_s' + s + '.webp'; });
      Object.keys(m.groups).forEach(function (g) { (new Image()).src = IMG + k + '_g_' + g + '.webp'; });
      if (m.alt) (new Image()).src = IMG + k + '_alt.webp';
    });
  }, 600);

  var cur = null, curEl = null, timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function build(key) {
    var m = M[key], pg = el('div', 'page'); pg.dataset.key = key;
    pg.appendChild(img(IMG + key + '_base.webp', 'base'));
    if (m.alt) pg.appendChild(img(IMG + key + '_alt.webp', 'alt'));

    // contenedores (ocultos hasta el hover)
    var tips = {};
    Object.keys(m.groups).forEach(function (g) { var t = img(IMG + key + '_g_' + g + '.webp', 'tip', m.groups[g]); tips[g] = t; pg.appendChild(t); });

    // figuritas
    var stks = {};
    Object.keys(m.stick).forEach(function (s) {
      var st = img(IMG + key + '_s' + s + '.webp', 'stk', m.stick[s]); stks[s] = st; pg.appendChild(st);
    });

    if (key === 'idx') { buildIndex(pg, m, stks); return pg; }

    Object.keys(m.stick).forEach(function (s, i) {
      var r = m.slots[+s] || m.stick[s];
      var b = box(el('button', 'slot'), r); b.type = 'button'; b.dataset.s = s;
      var groups = (m.hov[s] || []);
      function paint() {
        var on = has(key, s);
        b.classList.toggle('empty', !on); b.classList.toggle('filled', on);
        b.innerHTML = on ? '' : '<span class="hint">Pegar figurita</span>';
        b.setAttribute('aria-label', on ? 'Figurita pegada' : 'Pegar figurita');
        if (on) box(b, m.stick[s]);
      }
      if (has(key, s)) stks[s].classList.add('on');
      paint();
      b.addEventListener('click', function () {
        if (!has(key, s)) {
          got[key + ':' + s] = 1; save();
          stks[s].classList.add('on', 'paste'); paint(); refreshAlt(pg, key);
          if (groups.length) later(function () { show(groups, true); later(function () { if (!b.matches(':hover')) show(groups, false); }, 1600); }, 700);
        } else if (groups.length) { show(groups, !tips[groups[0]].classList.contains('show')); }
      });
      b.addEventListener('mouseenter', function () { if (has(key, s)) show(groups, true); });
      b.addEventListener('mouseleave', function () { show(groups, false); });
      pg.appendChild(b);
    });
    function show(gs, on) { gs.forEach(function (g) { if (tips[g]) tips[g].classList.toggle('show', on); }); }

    (PINS[key] || []).forEach(function (p) {
      var b = el('button', 'pin'); b.type = 'button'; b.style.left = (p.x - O) + 'px'; b.style.top = (p.y - O) + 'px';
      b.setAttribute('aria-label', p.n);
      b.addEventListener('mouseenter', function () { show([p.g], true); });
      b.addEventListener('mouseleave', function () { show([p.g], false); });
      b.addEventListener('click', function () { show([p.g], !tips[p.g].classList.contains('show')); });
      pg.appendChild(b);
    });

    if (ALT[key]) {
      var a = ALT[key];
      var on = box(el('button', 'hot pulse'), a.on); on.type = 'button'; on.setAttribute('aria-label', a.label); on.dataset.role = 'on';
      var off = box(el('button', 'hot'), a.off); off.type = 'button'; off.setAttribute('aria-label', 'Volver'); off.dataset.role = 'off'; off.hidden = true;
      on.addEventListener('click', function () { setAlt(pg, key, true); });
      off.addEventListener('click', function () { setAlt(pg, key, false); });
      pg.appendChild(on); pg.appendChild(off);
      pg._stks = stks; refreshAlt(pg, key);
    }

    if (key === 'p4') buildDots(pg, tips);
    return pg;
  }

  function refreshAlt(pg, key) {
    var a = ALT[key]; if (!a) return;
    var on = $('[data-role=on]', pg), off = $('[data-role=off]', pg), isAlt = pg.classList.contains('is-alt');
    on.hidden = isAlt || (a.needs != null && !has(key, a.needs));
    off.hidden = !isAlt;
  }
  function setAlt(pg, key, v) {
    pg.classList.toggle('is-alt', v);
    ALT[key].hideSlots.forEach(function (s) {
      var st = pg._stks[s], sl = $('.slot[data-s="' + s + '"]', pg);
      if (st) { st.classList.remove('paste'); st.style.transition = 'opacity .6s'; st.style.opacity = v ? '0' : ''; }
      if (sl) sl.style.visibility = v ? 'hidden' : '';
    });
    refreshAlt(pg, key);
  }

  /* índice: las 7 figuritas se pegan solas y llevan a cada sección */
  function buildIndex(pg, m, stks) {
    Object.keys(m.stick).forEach(function (s, i) {
      later(function () { stks[s].classList.add('on', 'paste'); }, 500 + i * 260);
      var b = box(el('button', 'slot filled'), m.stick[s]); b.type = 'button';
      b.setAttribute('aria-label', 'Ir a ' + TITLES[IDX_LINKS[s]]);
      b.style.cursor = 'pointer';
      b.addEventListener('mouseenter', function () { stks[s].style.transition = 'transform .3s cubic-bezier(.22,.7,.2,1)'; stks[s].style.transform = 'translateY(-6px) rotate(-1deg)'; });
      b.addEventListener('mouseleave', function () { stks[s].style.transform = ''; });
      b.addEventListener('click', function () { go(IDX_LINKS[s]); });
      pg.appendChild(b);
    });
  }

  /* Efecto MeLi: el gráfico de 100 puntos se completa al entrar */
  function buildDots(pg, tips) {
    var d = el('div', 'dots'); d.style.left = (150 - O) + 'px'; d.style.top = (433 - O) + 'px';
    var dots = [];
    for (var i = 0; i < 100; i++) {
      var c = el('i', i === 0 ? 'y' : ''); c.style.left = (i % 10) * 26.67 + 'px'; c.style.top = Math.floor(i / 10) * 26.67 + 'px';
      d.appendChild(c); dots.push(c);
    }
    pg.appendChild(d);
    later(function () { dots[0].classList.add('on'); }, 650);
    for (var k = 1; k < 100; k++) (function (k) { later(function () { dots[k].classList.add('on'); }, 900 + k * 16); })(k);
    if (tips.dato) later(function () { tips.dato.classList.add('stay'); }, 900 + 100 * 16 + 300);
  }

  /* navegación */
  function render(key, dir) {
    timers.forEach(clearTimeout); timers = [];
    var pg = build(key);
    if (curEl) {
      var old = curEl; old.classList.add(dir < 0 ? 'out-prev' : 'out-next');
      setTimeout(function () { old.remove(); }, 620);
      var sh = el('div', 'sheet ' + (dir < 0 ? 'back' : 'fwd')); book.appendChild(sh); setTimeout(function () { sh.remove(); }, 760);
      pg.classList.add(dir < 0 ? 'in-prev' : 'in-next');
    }
    pagesEl.appendChild(pg); curEl = pg; cur = key;
    var i = ORDER.indexOf(key);
    $('#prev').hidden = i <= 0; $('#next').hidden = i >= ORDER.length - 1;
    $('#btn-index').hidden = key === 'idx';
    $('#where').textContent = key === 'idx' ? 'Elegí una figurita para empezar' : (i + ' / 7 · ' + TITLES[key]);
    document.title = (key === 'idx' ? '' : TITLES[key] + ' · ') + 'PR Recap 2026';
  }
  function go(key) { if (location.hash !== '#/' + key) location.hash = '#/' + key; }
  function step(d) { var i = ORDER.indexOf(cur) + d; if (i >= 0 && i < ORDER.length) go(ORDER[i]); }
  function route() {
    var k = location.hash.replace(/^#\/?/, '') || 'idx'; if (!M[k]) k = 'idx';
    if (k === cur) return;
    var dir = cur ? (ORDER.indexOf(k) < ORDER.indexOf(cur) ? -1 : 1) : 0;
    render(k, dir);
  }
  $('#prev').addEventListener('click', function () { step(-1); });
  $('#next').addEventListener('click', function () { step(1); });
  $('#btn-index').addEventListener('click', function () { go('idx'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  var sx = null;
  document.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 80) step(dx < 0 ? 1 : -1); sx = null; }, { passive: true });
  window.addEventListener('hashchange', route);
  route();
})();
