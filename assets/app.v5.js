(function () {
  'use strict';
  var M = window.META, O = 88;
  function U(n) { return window.IMGS[n]; }
  var SW = 1632, SH = 918;
  // hojas blancas de la foto: el lomo cae en x = 810
  var PAGE = { x: 270, y: 70, w: 1080, h: 776 };
  var BS = PAGE.w / 1264, BX = PAGE.x, BY = PAGE.y + (PAGE.h - 848 * BS) / 2;
  var TURN = 1150, EASE = 'cubic-bezier(.45,.05,.25,1)';

  var ORDER = ['idx', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
  var TITLES = { idx: 'Índice', p1: 'Ariel Szarfsztejn', p2: 'Envíos aéreos y Hot Sale', p3: 'Expansión logística', p4: 'Efecto MeLi', p5: 'Commerce y deportes', p6: 'Mercado Pago', p7: 'Premios' };

  // qué contenedores amarillos abre cada figurita
  var TIPS = {
    p1: { s0: ['t_prensa', 't_duplico'], s1: ['t_anuncio'] },
    p2: { s0: ['t_titulos'], s2: ['t_q2'] },
    p3: { s0: ['t_mendozaTip'], s1: ['t_cordobaTip'], s2: ['t_escobarTip'] },
    p6: { s1: ['t_licencia'], s5: ['t_amplificaron'], s2: ['t_sentiment', 't_asistente'], s3: ['t_fixture41'] }
  };
  // geolocalizadores del mapa de envíos (centro del pin en coordenadas de Figma)
  var PINS = { p2: [
    { x: 351, y: 417, t: 't_mendoza', n: 'Mendoza' }, { x: 471, y: 457, t: 't_ezeiza', n: 'Ezeiza' },
    { x: 338, y: 496, t: 't_neuquen', n: 'Neuquén' }, { x: 323, y: 567, t: 't_bariloche', n: 'Bariloche' },
    { x: 387, y: 608, t: 't_trelew', n: 'Trelew' }, { x: 363, y: 851, t: 't_ushuaia', n: 'Ushuaia' }
  ] };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var scene = $('#scene'), book = $('#book'), pagesEl = $('#pages');
  book.style.transform = 'translate(' + BX + 'px,' + BY + 'px) scale(' + BS + ')';
  function fit() {
    var vw = innerWidth, vh = innerHeight, s = Math.min(vw / SW, vh / SH);
    scene.style.transform = 'translate(' + (vw - SW * s) / 2 + 'px,' + (vh - SH * s) / 2 + 'px) scale(' + s + ')';
  }
  addEventListener('resize', fit); fit();

  var KEY = 'pr-recap-2026-album-v5', got = {};
  try { got = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(got)); } catch (e) {} }
  function has(p, s) { return !!got[p + ':' + s]; }

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function pos(e, r) { e.style.left = (r[0] - O) + 'px'; e.style.top = (r[1] - O) + 'px'; e.style.width = r[2] + 'px'; e.style.height = r[3] + 'px'; return e; }
  function img(key, name, cls) { var i = el('img', cls); i.src = U(key + '_' + name); i.alt = ''; i.decoding = 'async'; i.draggable = false; if (M[key][name]) pos(i, M[key][name]); return i; }
  function center(r) { return [r[0] + r[2] / 2, r[1] + r[3] / 2]; }


  var cur = null, curEl = null, timers = [], busy = false;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  /* ------------------------------------------------------------ páginas */
  function build(key) {
    var m = M[key], pg = el('div', 'page'); pg.dataset.key = key;
    var base = el('img', 'base'); base.src = U(key + '_base'); base.alt = ''; base.draggable = false; pg.appendChild(base);
    pg._stk = {}; pg._tips = {};
    var stickers = Object.keys(m).filter(function (n) { return /^s\d+$/.test(n); });

    // contenedores (ocultos) con origen de la animación hacia su figurita
    Object.keys(m).filter(function (n) { return n.indexOf('t_') === 0; }).forEach(function (n) {
      var t = img(key, n, 'tip'); pg._tips[n] = t; pg.appendChild(t);
    });

    if (key === 'idx') {
      stickers.forEach(function (s) { var st = img(key, s, 'stk'); pg._stk[s] = st; pg.appendChild(st); });
      return pg;
    }

    stickers.forEach(function (s) {
      var i = s.slice(1), slotName = 'slot' + i, tipNames = (TIPS[key] || {})[s] || [];
      var slot = m[slotName] ? img(key, slotName, 'slot') : null;
      var st = img(key, s, 'stk'); pg._stk[s] = st;
      if (has(key, s)) { st.classList.add('on'); if (slot) slot.style.opacity = '0'; }
      if (slot) pg.appendChild(slot);
      pg.appendChild(st);

      // los contenedores salen desde la figurita
      tipNames.forEach(function (tn) {
        var t = pg._tips[tn]; if (!t) return;
        var tc = center(m[tn]), sc = center(m[s]);
        var dx = (sc[0] - tc[0]), dy = (sc[1] - tc[1]), len = Math.max(1, Math.hypot(dx, dy));
        t.style.setProperty('--dx', (dx / len * 14) + 'px'); t.style.setProperty('--dy', (dy / len * 14) + 'px');
        t.style.setProperty('--ox', Math.max(0, Math.min(100, (sc[0] - m[tn][0]) / m[tn][2] * 100)) + '%');
        t.style.setProperty('--oy', Math.max(0, Math.min(100, (sc[1] - m[tn][1]) / m[tn][3] * 100)) + '%');
      });

      var area = slot && !has(key, s) ? m[slotName] : m[s];
      var hit = pos(el('button', 'hit'), area); hit.type = 'button'; hit.dataset.s = s;
      var hideT = null;
      function showTips(v) {
        clearTimeout(hideT);
        if (v) { tipNames.forEach(function (tn) { pg._tips[tn] && pg._tips[tn].classList.add('show'); }); st.classList.add('lift'); }
        else hideT = setTimeout(function () { tipNames.forEach(function (tn) { pg._tips[tn] && pg._tips[tn].classList.remove('show'); }); st.classList.remove('lift'); }, 140);
      }
      tipNames.forEach(function (tn) { var t = pg._tips[tn]; if (!t) return; t.addEventListener('mouseenter', function () { showTips(true); }); t.addEventListener('mouseleave', function () { showTips(false); }); });
      function paint() {
        var on = has(key, s); hit.classList.toggle('empty', !on);
        hit.setAttribute('aria-label', on ? 'Figurita pegada' : 'Pegar figurita');
        pos(hit, on ? m[s] : area);
      }
      paint();
      hit.addEventListener('click', function () {
        if (!has(key, s)) {
          got[key + ':' + s] = 1; save(); paint();
          paste(st, slot);
          if (key === 'p6' && s === 's0') refreshHot(pg);
          if (tipNames.length) later(function () { showTips(true); later(function () { if (!hit.matches(':hover')) showTips(false); }, 1700); }, 820);
        } else if (tipNames.length) {
          var open = pg._tips[tipNames[0]].classList.contains('show'); showTips(!open);
        }
      });
      hit.addEventListener('mouseenter', function () { if (has(key, s)) showTips(true); });
      hit.addEventListener('mouseleave', function () { showTips(false); });
      pg.appendChild(hit);
    });

    if (PINS[key]) buildPins(pg, key);
    if (key === 'p3') buildVerMas(pg, m);
    if (key === 'p4') buildDots(pg);
    if (key === 'p5') buildSwap(pg, 'p5', 'l_pilotos', 'l_road', [1148, 867, 156, 31], [764, 619, 156, 31], ['s2'], 'Ver Road Show');
    if (key === 'p6') buildSwap(pg, 'p6', 'l_aprender', 'l_ic', [538, 871, 38, 38], [537, 871, 38, 38], ['s0'], 'Ver Inteligencia Colectiva', 's0');
    return pg;
  }

  /* la figurita baja apenas, se apoya y la sombra se asienta */
  function paste(st, slot) {
    st.classList.add('on');
    if (st.animate) st.animate([
      { opacity: 0, transform: 'translate(0,-16px) scale(1.035) rotate(-1.4deg)', filter: 'drop-shadow(0 26px 22px rgba(40,30,10,.30))' },
      { opacity: 1, transform: 'translate(0,-4px) scale(1.012) rotate(-.4deg)', filter: 'drop-shadow(0 14px 14px rgba(40,30,10,.22))', offset: .45 },
      { opacity: 1, transform: 'translate(0,1px) scale(.998) rotate(.1deg)', filter: 'drop-shadow(0 3px 4px rgba(40,30,10,.12))', offset: .78 },
      { opacity: 1, transform: 'none', filter: 'drop-shadow(0 0 0 rgba(40,30,10,0))' }
    ], { duration: 900, easing: 'cubic-bezier(.22,.8,.3,1)' });
    if (slot) { if (slot.animate) slot.animate([{ opacity: 1 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: 700, easing: 'ease-out', fill: 'forwards' }); slot.style.opacity = '0'; }
  }

  /* mapa de envíos: cada pin despliega su etiqueta y su ruta */
  function buildPins(pg, key) {
    PINS[key].forEach(function (p) {
      var t = pg._tips[p.t]; if (!t) return;
      var r = M[key][p.t];
      t.classList.add('route');
      // la ruta se dibuja desde el pin
      var ox = (p.x - r[0]) / r[2] * 100, oy = (p.y - r[1]) / r[3] * 100;
      t.style.transformOrigin = ox + '% ' + oy + '%';
      var fromL = p.x < r[0] + r[2] / 2, fromT = p.y < r[1] + r[3] / 2;
      t.style.clipPath = 'inset(' + (fromT ? '0 0 100% 0' : '100% 0 0 0') + ')';
      if (!fromL && !fromT) t.style.clipPath = 'inset(100% 0 0 0)';
      var b = el('button', 'pin'); b.type = 'button'; b.style.left = (p.x - O) + 'px'; b.style.top = (p.y - O) + 'px'; b.setAttribute('aria-label', p.n);
      var hideT;
      function show(v) {
        clearTimeout(hideT);
        if (v) { t.classList.add('show'); t.style.clipPath = 'inset(-30px -30px -30px -30px)'; b.classList.add('active'); }
        else hideT = setTimeout(function () { t.classList.remove('show'); t.style.clipPath = 'inset(' + (fromT ? '0 0 100% 0' : '100% 0 0 0') + ')'; b.classList.remove('active'); }, 160);
      }
      b.addEventListener('mouseenter', function () { show(true); });
      b.addEventListener('mouseleave', function () { show(false); });
      b.addEventListener('click', function () { show(!t.classList.contains('show')); });
      pg.appendChild(b);
    });
  }

  /* Expansión logística: botón "Ver más" abre el contenedor blanco */
  function buildVerMas(pg, m) {
    var panel = img('p3', 'l_panel', 'panel'), vm = img('p3', 'l_vermas', 'vermas');
    var b = pos(el('button', 'hot'), m.l_vermas); b.type = 'button'; b.setAttribute('aria-label', 'Ver más');
    function open(v) { panel.classList.toggle('show', v); vm.classList.toggle('hide', v); b.hidden = v; }
    b.addEventListener('click', function () { open(true); });
    panel.addEventListener('click', function () { open(false); });
    pg.appendChild(panel); pg.appendChild(vm); pg.appendChild(b);
  }

  /* Efecto MeLi: los 100 puntos se completan al entrar */
  function buildDots(pg) {
    var d = el('div', 'dots'); d.style.left = (150 - O) + 'px'; d.style.top = (433 - O) + 'px';
    for (var i = 0; i < 100; i++) { var c = el('i', i === 0 ? 'y' : ''); c.style.left = (i % 10) * 26.67 + 'px'; c.style.top = Math.floor(i / 10) * 26.67 + 'px'; d.appendChild(c); }
    pg.appendChild(d); pg._dots = d;
  }
  function playDots(pg) {
    var dots = pg._dots.children;
    later(function () { dots[0].classList.add('on'); }, 100);
    for (var k = 1; k < 100; k++) (function (k) {
      var row = Math.floor(k / 10), col = k % 10;
      later(function () { dots[k].classList.add('on'); }, 500 + (row + col) * 55 + Math.random() * 40);
    })(k);
    later(function () { var t = pg._tips.t_dato; if (t) t.classList.add('show'); }, 1700);
  }

  /* cambio de bloque (Road Show / Inteligencia Colectiva) */
  function buildSwap(pg, key, a, b, onR, offR, hideStk, label, needs) {
    var la = img(key, a, 'layer'), lb = img(key, b, 'layer off');
    pg.appendChild(la); pg.appendChild(lb);
    var on = pos(el('button', 'hot'), onR); on.type = 'button'; on.setAttribute('aria-label', label); on.dataset.role = 'on';
    var off = pos(el('button', 'hot'), offR); off.type = 'button'; off.setAttribute('aria-label', 'Volver'); off.dataset.role = 'off'; off.hidden = true;
    pg._swap = { needs: needs, alt: false };
    function set(v) {
      pg._swap.alt = v;
      la.classList.toggle('off', v); lb.classList.toggle('off', !v);
      hideStk.forEach(function (s) {
        var st = pg._stk[s], h = $('.hit[data-s="' + s + '"]', pg), sl = st && st.previousSibling && st.previousSibling.classList && st.previousSibling.classList.contains('slot') ? st.previousSibling : null;
        [st, sl].forEach(function (e) { if (!e) return; e.style.transition = 'opacity .6s cubic-bezier(.25,.8,.25,1)'; e.style.visibility = ''; });
        if (st) st.classList.toggle('layer-gone', v), st.style.opacity = v ? '0' : '';
        if (sl && !has(key, s)) sl.style.opacity = v ? '0' : '';
        if (h) h.style.visibility = v ? 'hidden' : '';
      });
      refreshHot(pg);
    }
    on.addEventListener('click', function () { set(true); });
    off.addEventListener('click', function () { set(false); });
    pg.appendChild(on); pg.appendChild(off);
    refreshHot(pg);
  }
  function refreshHot(pg) {
    if (!pg._swap) return;
    var on = $('[data-role=on]', pg), off = $('[data-role=off]', pg), k = pg.dataset.key;
    on.hidden = pg._swap.alt || (pg._swap.needs && !has(k, pg._swap.needs));
    off.hidden = !pg._swap.alt;
  }

  /* al terminar de entrar a la página */
  function enter(pg) {
    var key = pg.dataset.key;
    if (key === 'idx') {
      Object.keys(pg._stk).sort().forEach(function (s, i) {
        later(function () { paste(pg._stk[s]); }, 250 + i * 230);
        var hit = pos(el('button', 'hit'), M.idx[s]); hit.type = 'button';
        var target = 'p' + s.slice(1);
        hit.setAttribute('aria-label', 'Ir a ' + TITLES[target]);
        hit.addEventListener('mouseenter', function () { pg._stk[s].classList.add('lift'); });
        hit.addEventListener('mouseleave', function () { pg._stk[s].classList.remove('lift'); });
        hit.addEventListener('click', function () { go(target); });
        pg.appendChild(hit);
      });
    }
    if (key === 'p4') playDots(pg);
  }

  /* ------------------------------------------------------------ pase de hoja */
  function snapshot(pg) {
    var c = pg.cloneNode(true); c.querySelectorAll('button').forEach(function (b) { b.remove(); });
    c.querySelectorAll('.tip.show,.panel.show').forEach(function (t) { t.classList.remove('show'); });
    return c;
  }
  function turn(oldPg, newPg, dir) {
    busy = true;
    var fwd = dir > 0;
    pagesEl.insertBefore(newPg, oldPg);                     // la nueva queda debajo
    oldPg.style.clipPath = fwd ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)';  // queda la mitad que no gira
    var leaf = el('div', 'leaf ' + (fwd ? 'fwd' : 'bwd'));
    var front = el('div', 'face front'), back = el('div', 'face back');
    var f = snapshot(oldPg); f.style.clipPath = ''; f.style.left = fwd ? '-632px' : '0';
    var b = snapshot(newPg); b.style.left = fwd ? '0' : '-632px';
    front.appendChild(f); back.appendChild(b);
    var fs = el('div', 'shade'), bs = el('div', 'shade'); front.appendChild(fs); back.appendChild(bs);
    leaf.appendChild(front); leaf.appendChild(back);
    var castUnder = el('div', 'cast ' + (fwd ? 'fwd-r' : 'bwd-l')), castOver = el('div', 'cast ' + (fwd ? 'fwd' : 'bwd'));
    pagesEl.appendChild(castUnder); pagesEl.appendChild(leaf); pagesEl.appendChild(castOver);
    var sign = fwd ? -1 : 1, o = { duration: TURN, easing: EASE, fill: 'forwards' };
    leaf.animate([
      { transform: 'rotateY(0deg) translateZ(0)' },
      { transform: 'rotateY(' + (sign * 90) + 'deg) translateZ(12px)', offset: .5 },
      { transform: 'rotateY(' + (sign * 180) + 'deg) translateZ(0)' }
    ], o);
    fs.animate([{ opacity: 0 }, { opacity: .9, offset: .5 }, { opacity: .9 }], o);
    bs.animate([{ opacity: .9 }, { opacity: .9, offset: .5 }, { opacity: 0 }], o);
    castUnder.animate([{ opacity: 0 }, { opacity: 1, offset: .45 }, { opacity: 0, offset: .7 }, { opacity: 0 }], o);
    castOver.animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1, offset: .62 }, { opacity: 0 }], o);
    setTimeout(function () {
      oldPg.remove(); leaf.remove(); castUnder.remove(); castOver.remove(); busy = false; enter(newPg);
    }, TURN + 30);
  }

  function render(key, dir) {
    timers.forEach(clearTimeout); timers = [];
    var pg = build(key);
    if (curEl && dir) turn(curEl, pg, dir);
    else { if (curEl) curEl.remove(); pagesEl.appendChild(pg); if (pg.animate) pg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' }); enter(pg); }
    curEl = pg; cur = key;
    var i = ORDER.indexOf(key);
    $('#prev').hidden = i <= 0; $('#next').hidden = i >= ORDER.length - 1;
    $('#btn-index').hidden = key === 'idx';
    $('#where').textContent = key === 'idx' ? 'Elegí una figurita para empezar' : (i + ' / 7 · ' + TITLES[key]);
    document.title = (key === 'idx' ? '' : TITLES[key] + ' · ') + 'PR Recap 2026';
  }
  function go(key) { if (busy) return; if (location.hash !== '#/' + key) location.hash = '#/' + key; }
  function step(d) { var i = ORDER.indexOf(cur) + d; if (i >= 0 && i < ORDER.length) go(ORDER[i]); }
  function route() {
    var k = location.hash.replace(/^#\/?/, '') || 'idx'; if (!M[k]) k = 'idx';
    if (k === cur) return;
    if (busy) { setTimeout(route, TURN); return; }
    render(k, cur ? (ORDER.indexOf(k) < ORDER.indexOf(cur) ? -1 : 1) : 0);
  }
  $('#prev').addEventListener('click', function () { step(-1); });
  $('#next').addEventListener('click', function () { step(1); });
  $('#btn-index').addEventListener('click', function () { go('idx'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  var sx = null;
  document.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 80) step(dx < 0 ? 1 : -1); sx = null; }, { passive: true });
  addEventListener('hashchange', route);
  route();
})();
