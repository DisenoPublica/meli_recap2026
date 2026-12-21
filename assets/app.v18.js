(function () {
  'use strict';
  var M = window.META;
  var URLS = {};                                   // blob: URLs (se decodifican una sola vez)
  function U(n) { return URLS[n] || window.IMGS[n]; }

  /* ------------------------------------------------------------ escena */
  // hojas blancas de la foto: el lomo cae en x = 813
  var PAGE = { x: 255, y: 77, w: 1116, h: 761 };
  var BS = PAGE.w / 1264, BX = PAGE.x, BY = PAGE.y + (PAGE.h - 848 * BS) / 2;
  var TURN = 1200;

  var ORDER = ['intro', 'idx', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
  var TITLES = { intro: 'PR Recap 2026', idx: 'Índice', p1: 'Ariel Szarfsztejn', p2: 'Expansión logística', p3: 'Sponsorship', p4: 'Mercado Pago', p5: 'Efecto MeLi', p6: 'Premios', p7: 'PR Summary' };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var scene = $('#scene'), book = $('#book'), pagesEl = $('#pages');
  book.style.transform = 'translate(' + BX + 'px,' + BY + 'px) scale(' + BS + ')';
  function fit() {
    var vw = innerWidth, vh = innerHeight;
    var s = Math.min(vw / 1460, vh / 900);
    scene.style.transform = 'translate(' + (vw / 2 - 813 * s) + 'px,' + (vh / 2 - 458 * s) + 'px) scale(' + s + ')';
  }
  addEventListener('resize', fit); fit();

  /* ------------------------------------------------------------ progreso */
  var KEY = 'pr-recap-2026-album-v18', got = {};
  try { got = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(got)); } catch (e) {} }
  function has(p, s) { return !!got[p + ':' + s]; }
  function set(p, s, v) { if (v === undefined) v = 1; got[p + ':' + s] = v; save(); }

  /* ------------------------------------------------------------ helpers */
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function pos(e, r) { e.style.left = r[0] + 'px'; e.style.top = r[1] + 'px'; e.style.width = r[2] + 'px'; e.style.height = r[3] + 'px'; return e; }
  function img(key, name, cls, parent) {
    var i = el('img', cls); i.src = U(key + '_' + name); i.alt = ''; i.draggable = false;
    if (M[key][name]) pos(i, M[key][name]);
    if (parent) parent.appendChild(i);
    return i;
  }
  function center(r) { return [r[0] + r[2] / 2, r[1] + r[3] / 2]; }
  function hot(parent, r, label, cls) {
    var b = pos(el('button', 'hot ' + (cls || '')), r); b.type = 'button'; b.setAttribute('aria-label', label);
    parent.appendChild(b); return b;
  }
  function group(pg, on) { var g = el('div', 'grp' + (on ? '' : ' off')); pg.appendChild(g); return g; }

  var cur = null, curEl = null, timers = [], busy = false;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  /* ------------------------------------------------------------ figuritas */
  // los contenedores amarillos salen desde su figurita y quedan para siempre
  function aimTip(t, key, tn, s) {
    var tr = M[key][tn], sr = M[key][s]; if (!tr || !sr) return;
    var tc = center(tr), sc = center(sr);
    var dx = sc[0] - tc[0], dy = sc[1] - tc[1], len = Math.max(1, Math.hypot(dx, dy));
    t.style.setProperty('--dx', (dx / len * 16) + 'px'); t.style.setProperty('--dy', (dy / len * 16) + 'px');
    t.style.setProperty('--ox', Math.max(0, Math.min(100, (sc[0] - tr[0]) / tr[2] * 100)) + '%');
    t.style.setProperty('--oy', Math.max(0, Math.min(100, (sc[1] - tr[1]) / tr[3] * 100)) + '%');
  }

  /* la figurita baja apenas, se apoya y la sombra se asienta */
  function paste(st, slot) {
    st.classList.add('on');
    if (st.animate) st.animate([
      { opacity: 0, transform: 'translate(0,-18px) scale(1.04) rotate(-1.6deg)', filter: 'drop-shadow(0 26px 22px rgba(40,30,10,.30))' },
      { opacity: 1, transform: 'translate(0,-4px) scale(1.012) rotate(-.4deg)', filter: 'drop-shadow(0 14px 14px rgba(40,30,10,.22))', offset: .45 },
      { opacity: 1, transform: 'translate(0,1px) scale(.998) rotate(.1deg)', filter: 'drop-shadow(0 3px 4px rgba(40,30,10,.12))', offset: .78 },
      { opacity: 1, transform: 'none', filter: 'drop-shadow(0 3px 6px rgba(40,30,10,.14))' }
    ], { duration: 900, easing: 'cubic-bezier(.22,.8,.3,1)' });
    if (slot) { slot.classList.add('gone'); }
  }

  /* figurita con sus contenedores. opts: slot, onPaste(firstTime), tipDelay */
  function sticker(pg, parent, key, s, tips, opts) {
    opts = opts || {};
    var r = M[key][s]; if (!r) return null;
    var st = img(key, s, 'stk', parent);
    var tipEls = (tips || []).map(function (tn) {
      var t = img(key, tn, 'tip', parent); aimTip(t, key, tn, s); return t;
    });
    var slot = opts.slot ? img(key, opts.slot, 'slot', parent) : null;
    if (slot) parent.insertBefore(slot, st);
    var hit = pos(el('button', 'hit'), r); hit.type = 'button'; hit.dataset.s = s;
    function paint() { var on = has(key, s); hit.classList.toggle('empty', !on); hit.setAttribute('aria-label', on ? 'Figurita pegada' : 'Pegar figurita'); }
    if (has(key, s)) {
      st.classList.add('on'); if (slot) slot.classList.add('gone');
      tipEls.forEach(function (t) { t.classList.add('show', 'still'); });
    }
    paint();
    hit.addEventListener('click', function () {
      if (has(key, s)) return;
      set(key, s); paint(); paste(st, slot);
      tipEls.forEach(function (t, j) { later(function () { t.classList.add('show'); }, (opts.tipDelay || 760) + j * 200); });
      if (opts.onPaste) opts.onPaste(true);
      if (pg._barS === s) playBar(pg, 900);
      if (pg._after) pg._after(s);
    });
    hit.addEventListener('mouseenter', function () { if (has(key, s)) st.classList.add('lift'); });
    hit.addEventListener('mouseleave', function () { st.classList.remove('lift'); });
    parent.appendChild(hit);
    if (has(key, s) && opts.onPaste) opts.onPaste(false);
    var o = { st: st, hit: hit, tips: tipEls, slot: slot };
    pg._stk[s] = o;
    return o;
  }
  function allPasted(key, list) { return list.every(function (s) { return has(key, s); }); }

  /* botón-imagen de Figma con halo de luz */
  function imgButton(pg, parent, key, name, label, onClick) {
    var i = img(key, name, 'btnimg halo', parent);
    var b = hot(parent, M[key][name], label, 'nohalo');
    b.addEventListener('click', onClick);
    return { img: i, btn: b, show: function (v, instant) {
      [i, b].forEach(function (e) { if (instant) e.classList.add('still'); e.classList.toggle('hidden', !v); if (instant) { void e.offsetWidth; e.classList.remove('still'); } });
      b.disabled = !v;
    } };
  }

  /* barras de porcentaje: se cargan al entrar */
  var BAR_STK = { p1: 's1', p3: 's11', p5: 's21', p7: 's32' };
  function buildBar(pg, key) {
    var b = M.bars && M.bars[key]; if (!b) return;
    pg._barKey = key; pg._barS = BAR_STK[key];
    var d = pos(el('div', 'bar'), [b[0], b[1], b[2], b[3]]);
    d.style.background = 'rgb(' + b[6].join(',') + ')';
    var f = el('i'); f.style.background = b[5]; f.style.width = b[4] + 'px'; d.appendChild(f);
    pg.appendChild(d); pg._bar = f;
    if (pg._barS && !has(key, pg._barS)) f.style.transform = 'scaleX(0)';
  }
  function playBar(pg, delay) {
    var f = pg._bar; if (!f) return;
    if (pg._barS && !has(pg._barKey, pg._barS)) return;
    f.style.transform = '';
    if (!f.animate) return;
    if (delay) { f.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1500, delay: delay, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' }); return; }
    f.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1500, delay: 250, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' });
  }

  /* ------------------------------------------------------------ páginas */
  var BUILD = {};

  BUILD.intro = function (pg) {};

  BUILD.idx = function (pg) {
    pg._auto = [];
    for (var i = 1; i <= 7; i++) (function (i) {
      var s = 's' + i, st = img('idx', s, 'stk', pg), target = 'p' + i;
      pg._auto.push(st);
      var hit = pos(el('button', 'hit'), M.idx[s]); hit.type = 'button';
      hit.setAttribute('aria-label', 'Ir a ' + TITLES[target]);
      hit.addEventListener('mouseenter', function () { st.classList.add('lift'); });
      hit.addEventListener('mouseleave', function () { st.classList.remove('lift'); });
      hit.addEventListener('click', function () { go(target); });
      pg.appendChild(hit);
    })(i);
  };

  /* 01 · Ariel Szarfsztejn */
  BUILD.p1 = function (pg) {
    buildBar(pg, 'p1');
    sticker(pg, pg, 'p1', 's1', ['t1a', 't1b']);
    sticker(pg, pg, 'p1', 's2', ['t2a']);
  };

  /* 02 · Expansión logística: el recuadro de Don Torcuato entra último, como un dato más */
  BUILD.p2 = function (pg) {
    var all = ['s03', 's04', 's05', 's06', 's07'];
    sticker(pg, pg, 'p2', 's03', ['t03']);
    sticker(pg, pg, 'p2', 's04', []);
    sticker(pg, pg, 'p2', 's05', ['t05']);
    sticker(pg, pg, 'p2', 's06', ['t06']);
    sticker(pg, pg, 'p2', 's07', []);
    var pr = M.p2.panel, panel = pos(el('div', 'tip'), pr); pg.appendChild(panel);
    var pi = img('p2', 'panel', '', panel); pi.style.left = '0'; pi.style.top = '0';
    var tk = img('p2', 'truck', 'truck', panel), tr = M.p2.truck;
    tk.style.left = (tr[0] - pr[0]) + 'px'; tk.style.top = (tr[1] - pr[1]) + 'px';
    aimTip(panel, 'p2', 'panel', 's07');
    // recorrido: sale del andén, se corre por el frente y se estaciona marcha atrás en el portón;
    // después vuelve por el mismo camino a su lugar de origen (en loop)
    var E = 'cubic-bezier(.45,0,.4,1)', K = [
      [0, 0, 0], [.10, 0, 0], [.22, -25.6, 19.2], [.36, -59.7, 9.6], [.44, -55.5, 6.5],
      [.60, -55.5, 6.5], [.68, -59.7, 9.6], [.82, -25.6, 19.2], [.93, 0, 0], [1, 0, 0]
    ];
    if (tk.animate) tk.animate(K.map(function (k) { return { offset: k[0], transform: 'translate(' + k[1] + 'px,' + k[2] + 'px)', easing: E }; }),
      { duration: 15000, iterations: Infinity });
    if (allPasted('p2', all)) panel.classList.add('show', 'still');
    pg._after = function () { if (allPasted('p2', all)) later(function () { panel.classList.add('show'); }, 1250); };
  };

  /* 03 · Sponsorship: "Ver alianza Conmebol" cambia el bloque de arriba (con X para volver) */
  BUILD.p3 = function (pg) {
    buildBar(pg, 'p3');
    var conm = got['p3:state'] === 'conm';
    var gM = group(pg, !conm), gC = group(pg, conm);
    img('p3', 'mund', 'layer', gM);
    var vc = hot(gM, [355, 332, 244, 38], 'Ver alianza Conmebol', 'pillhalo');
    vc.hidden = !has('p3', 's08');
    var s08 = sticker(pg, gM, 'p3', 's08', ['blockC'], { tipDelay: 500 });
    s08.tips[0].classList.add('flat');
    gM.appendChild(vc);
    pg._after = function (s) { if (s === 's08') setTimeout(function () { vc.hidden = false; }, 900); };
    vc.addEventListener('click', function () { got['p3:state'] = 'conm'; save(); gM.classList.add('off'); gC.classList.remove('off'); });
    img('p3', 'conm', 'layer', gC);
    sticker(pg, gC, 'p3', 's09', ['t09']);
    var xC = el('button', 'close show'); xC.type = 'button'; xC.setAttribute('aria-label', 'Volver al Mundial'); xC.innerHTML = '<span></span>';
    xC.style.left = '590px'; xC.style.top = '62px'; gC.appendChild(xC);
    xC.addEventListener('click', function () { got['p3:state'] = 'mund'; save(); gC.classList.add('off'); gM.classList.remove('off'); });
    sticker(pg, pg, 'p3', 's10', ['t10a', 't10b', 't10c']);
    sticker(pg, pg, 'p3', 's11', ['t11']);
    sticker(pg, pg, 'p3', 's12', ['t12']);
    sticker(pg, pg, 'p3', 's13', []);
  };

  /* 04 · Mercado Pago: unbranded (Aprender de Plata ⇄ Inteligencia Colectiva), Mago, Crisis de la mora */
  BUILD.p4 = function (pg) {
    var ic = got['p4:state'] === 'ic';
    var gA = group(pg, !ic), gI = group(pg, ic);
    img('p4', 'adp', 'layer', gA); sticker(pg, gA, 'p4', 's17', []);
    img('p4', 'ic', 'layer', gI); sticker(pg, gI, 'p4', 's18', []);
    function tab(v) { got['p4:state'] = v ? 'ic' : 'adp'; save(); gA.classList.toggle('off', v); gI.classList.toggle('off', !v); tA.classList.toggle('cur', !v); tI.classList.toggle('cur', v); }
    var tA = hot(pg, [707, 30, 209, 38], 'Aprender de Plata', 'tab');
    var tI = hot(pg, [921, 31, 247, 38], 'Inteligencia Colectiva', 'tab');
    tA.addEventListener('click', function () { tab(false); });
    tI.addEventListener('click', function () { tab(true); });
    tA.classList.toggle('cur', !ic); tI.classList.toggle('cur', ic);
    sticker(pg, pg, 'p4', 's14', []);
    sticker(pg, pg, 'p4', 's15', ['t15']);
    sticker(pg, pg, 'p4', 's16', ['t16']);
    var mago = img('p4', 'mago', 'mago', pg);
    sticker(pg, pg, 'p4', 's19', ['t19'], { onPaste: function (first) {
      if (!first) { mago.classList.add('show'); return; }
      later(function () { magoTrick(mago); }, 950);
    } });
    pg.appendChild(mago);
    sticker(pg, pg, 'p4', 's20', ['t20']);
    var mora = img('p4', 'mora', 'panel mora', pg);
    var mi = hot(pg, [1060, 780, 128, 32], 'Más info sobre la crisis de la mora', 'pillhalo');
    var cx = hot(pg, [1206, 574, 46, 46], 'Cerrar', 'nohalo closehot');
    cx.hidden = true;
    mi.addEventListener('click', function () { mora.classList.add('show'); cx.hidden = false; mi.hidden = true; });
    cx.addEventListener('click', function () { mora.classList.remove('show'); cx.hidden = true; mi.hidden = false; });
    mora.addEventListener('click', function () { cx.click(); });
  };
  /* el pendorcho del Mago aparece grande, girando, y vuela a su lugar */
  function magoTrick(m) {
    m.classList.add('show');
    var r = M.p4.mago, c = center(r);
    var dx = 900 - c[0], dy = 600 - c[1];
    if (!m.animate) return;
    m.animate([
      { opacity: 0, transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.4) rotateY(0deg) rotate(-30deg)', filter: 'drop-shadow(0 0 0 rgba(52,131,250,0))' },
      { opacity: 1, transform: 'translate(' + dx + 'px,' + (dy - 30) + 'px) scale(3.1) rotateY(540deg) rotate(0deg)', filter: 'drop-shadow(0 0 26px rgba(52,131,250,.85))', offset: .38 },
      { opacity: 1, transform: 'translate(' + dx + 'px,' + (dy - 36) + 'px) scale(3.2) rotateY(900deg) rotate(4deg)', filter: 'drop-shadow(0 0 34px rgba(120,190,255,.95))', offset: .56 },
      { opacity: 1, transform: 'translate(' + (dx * .25) + 'px,' + (dy * .25 - 40) + 'px) scale(1.5) rotateY(1080deg) rotate(-8deg)', filter: 'drop-shadow(0 0 18px rgba(52,131,250,.6))', offset: .82 },
      { opacity: 1, transform: 'translate(0,4px) scale(.92) rotateY(1080deg) rotate(3deg)', filter: 'drop-shadow(0 0 8px rgba(52,131,250,.35))', offset: .92 },
      { opacity: 1, transform: 'none', filter: 'drop-shadow(0 4px 6px rgba(20,30,90,.18))' }
    ], { duration: 2400, easing: 'cubic-bezier(.45,.05,.3,1)' });
    sparkle(m.parentNode, 900, 560, 1300);
  }
  function sparkle(parent, x, y, delay) {
    later(function () {
      for (var i = 0; i < 14; i++) {
        var s = el('i', 'spark'); s.style.left = x + 'px'; s.style.top = y + 'px'; parent.appendChild(s);
        var a = i / 14 * Math.PI * 2, d = 60 + Math.random() * 70;
        if (s.animate) s.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * d + 'px), calc(-50% + ' + Math.sin(a) * d + 'px)) scale(0)', opacity: 0 }], { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
        setTimeout(function (s) { return function () { s.remove(); }; }(s), 1500);
      }
    }, delay);
  }

  /* 05 · Efecto MeLi: papelitos amarillos, trofeo que gira y la ampliación de Galperin con flechas */
  BUILD.p5 = function (pg) {
    buildBar(pg, 'p5');
    var cvy = el('canvas', 'confetti-y'); cvy.width = 1264 * 1.5; cvy.height = 848 * 1.5;
    pg._confetti = makeConfetti(cvy, ['#FFE600', '#FFF159', '#FFD400', '#FFEA2E', '#F2C500', '#FFF6A3']);
    var s21 = sticker(pg, pg, 'p5', 's21', ['t21']);
    // el trofeo aparece con "El dato más citado" y gira al pasar el mouse
    var tw = el('div', 'trwrap'); pg.appendChild(tw);
    img('p5', 'troph', 'troph', tw); var disc = img('p5', 'disc', 'disc', tw);
    var th = hot(pg, M.p5.troph, 'Trofeo', 'nohalo trophot'), stop = false;
    th.addEventListener('mouseenter', function () { if (!has('p5', 's21')) return; stop = false; disc.classList.add('spin'); });
    th.addEventListener('mouseleave', function () { stop = true; });
    disc.addEventListener('animationiteration', function () { if (stop) disc.classList.remove('spin'); });
    if (has('p5', 's21')) tw.classList.add('show', 'still');
    var s22 = sticker(pg, pg, 'p5', 's22', []);
    var s23 = sticker(pg, pg, 'p5', 's23', []);
    pg._after = function (s) { if (s === 's21') later(function () { tw.classList.add('show'); }, 1150); };
    var car = img('p5', 'carpanel', 'panel car', pg);
    var A = [1, 2, 3].map(function (i) { return img('p5', 'pa' + i, 'post', pg); });
    var B = [1, 2, 3].map(function (i) { return img('p5', 'pb' + i, 'post', pg); });
    pg.appendChild(s22.st); pg.appendChild(s22.hit);
    var vm = hot(pg, [932, 445, 204, 38], 'Ver más publicaciones de Marcos Galperin', 'pillhalo');
    var aR = imgButton(pg, pg, 'p5', 'arrR', 'Ver las publicaciones siguientes', function () { showSet(2); });
    var aL = imgButton(pg, pg, 'p5', 'arrL', 'Ver las publicaciones anteriores', function () { showSet(1); });
    [aR, aL].forEach(function (o) { o.img.classList.add('arr'); o.btn.classList.add('arr'); });
    aR.show(false, true); aL.show(false, true);
    var x = el('button', 'close'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.innerHTML = '<span></span>';
    x.style.left = '1180px'; x.style.top = '198px'; pg.appendChild(x);
    pg.appendChild(cvy);
    var cur5 = 0;
    function showSet(n, instant) {
      var inn = n === 1 ? A : B, out = n === 1 ? B : A;
      out.forEach(function (p, i) {
        if (!p.classList.contains('on')) return;
        if (instant) { p.classList.remove('on', 'out'); return; }
        later(function () { p.classList.add('out'); }, i * 90);
        later(function () { p.classList.remove('on', 'out'); }, 650);
      });
      inn.forEach(function (p, i) {
        p.classList.remove('out');
        if (instant) p.classList.add('on'); else later(function () { paste(p); }, (cur5 ? 420 : 520) + i * 220);
      });
      aR.show(n === 1, instant); aL.show(n === 2, instant);
      cur5 = n; set('p5', 'car', n);
    }
    function open(v, instant) {
      if (instant) car.classList.add('still');
      car.classList.toggle('show', v); x.classList.toggle('show', v); vm.hidden = v;
      [s23.st, s23.hit].forEach(function (e) { e.classList.toggle('hidden', v); });
      [s22.st, s22.hit].forEach(function (e) { e.classList.toggle('front', v); });
      if (v) {
        if (!instant && has('p5', 's22') && s22.st.animate) s22.st.animate([
          { transform: 'perspective(900px) rotateY(0deg) scale(1)' },
          { transform: 'perspective(900px) rotateY(180deg) scale(1.08) translateY(-10px)', offset: .5 },
          { transform: 'perspective(900px) rotateY(360deg) scale(1)' }
        ], { duration: 900, easing: 'cubic-bezier(.45,.05,.3,1)' });
        cur5 = 0; showSet(instant ? (+got['p5:car'] || 1) : 1, instant);
      } else {
        A.concat(B).forEach(function (p) { p.classList.remove('on', 'out'); });
        aR.show(false); aL.show(false); cur5 = 0; set('p5', 'car', 0);
      }
      if (instant) requestAnimationFrame(function () { requestAnimationFrame(function () { car.classList.remove('still'); }); });
    }
    vm.addEventListener('click', function () { open(true); });
    x.addEventListener('click', function () { open(false); });
    if (+got['p5:car']) open(true, true);
  };

  /* 06 · Premios: papelitos al pegar cada figurita */
  BUILD.p6 = function (pg) {
    var cv = el('canvas', 'confetti'); cv.width = 1264 * 1.5; cv.height = 848 * 1.5;
    pg._confetti = makeConfetti(cv);
    var all = ['s24', 's25', 's26', 's27', 's28', 's29'];
    all.forEach(function (s, i) { sticker(pg, pg, 'p6', s, ['t' + (24 + i)]); });
    pg.appendChild(cv);
    pg._after = function (s) {
      var c = center(M.p6[s]); pg._confetti.burst(c[0], c[1] - 40, 70);
      if (allPasted('p6', all)) setTimeout(function () { pg._confetti.burst(320, 120, 160); pg._confetti.burst(950, 120, 160); }, 700);
    };
  };
  function makeConfetti(cv, pal) {
    var ctx = cv.getContext('2d'), k = cv.width / 1264, P = [], raf = 0, rain = false;
    var COL = pal || ['#FFE600', '#FFF159', '#FFD400', '#3483FA', '#2D3277', '#0A0080'];
    function add(x, y, vx, vy) {
      P.push({ x: x, y: y, vx: vx, vy: vy, r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, w: 7 + Math.random() * 8, h: 4 + Math.random() * 6, c: COL[(Math.random() * COL.length) | 0], f: Math.random() * 6.28, vf: .08 + Math.random() * .12 });
    }
    function tick() {
      raf = requestAnimationFrame(tick);
      if (rain) for (var q = 0; q < 3; q++) add(Math.random() * 1264, -20 - Math.random() * 40, (Math.random() - .5) * .8, 1.2 + Math.random() * 1.6);
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (var i = P.length - 1; i >= 0; i--) {
        var p = P[i];
        p.vy += .045; p.vy = Math.min(p.vy, 3.2); p.vx *= .985; p.x += p.vx + Math.sin(p.f) * .6; p.y += p.vy; p.r += p.vr; p.f += p.vf;
        if (p.y > 870) { P.splice(i, 1); continue; }
        ctx.save(); ctx.translate(p.x * k, p.y * k); ctx.rotate(p.r); ctx.scale(1, Math.cos(p.f));
        ctx.fillStyle = p.c; ctx.globalAlpha = p.y > 760 ? Math.max(0, (870 - p.y) / 110) : 1;
        ctx.fillRect(-p.w * k / 2, -p.h * k / 2, p.w * k, p.h * k); ctx.restore();
      }
      if (!rain && !P.length) { cancelAnimationFrame(raf); raf = 0; }
    }
    function run() { if (!raf) raf = requestAnimationFrame(tick); }
    return {
      start: function () { rain = true; run(); clearTimeout(this._t); this._t = setTimeout(function () { rain = false; }, 4200); },
      stop: function () { rain = false; },
      burst: function (x, y, n, wide) {
        for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * (wide ? 3 : 2.2), v = 3 + Math.random() * 6; add(x, y, Math.cos(a) * v * (wide ? 1.6 : 1), Math.sin(a) * v - (wide ? -2 : 1)); }
        run();
      }
    };
  }

  /* 07 · PR Summary + cierre */
  BUILD.p7 = function (pg) {
    buildBar(pg, 'p7');
    sticker(pg, pg, 'p7', 's30', ['t30']);
    sticker(pg, pg, 'p7', 's31', ['t31']);
    sticker(pg, pg, 'p7', 's32', ['t32']);
    var b = el('button', 'restart small'); b.type = 'button';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg><span>Volver a empezar</span>';
    b.style.left = '689px'; b.style.top = '757px';
    b.addEventListener('click', function () { got = {}; save(); go('intro'); });
    pg.appendChild(b);
  };

  function build(key) {
    var pg = el('div', 'page'); pg.dataset.key = key; pg._stk = {};
    var base = el('img', 'base'); base.src = U(key + '_base'); base.alt = ''; base.draggable = false; pg.appendChild(base);
    BUILD[key](pg);
    return pg;
  }

  /* al terminar de entrar a la página */
  function enter(pg) {
    var key = pg.dataset.key;
    if (key === 'idx') pg._auto.forEach(function (st, i) { later(function () { paste(st); }, 250 + i * 240); });
    if (pg._bar) playBar(pg);
    if (key === 'p5' && pg._confetti) pg._confetti.start();
  }
  function leave(pg) { if (pg && pg._confetti) pg._confetti.stop(); }

  /* ------------------------------------------------------------ pase de hoja
     Una sola cara por mitad de giro (sin backface ni visibility animada):
     1ª mitad la hoja vieja se dobla hasta quedar de canto, 2ª mitad la nueva se abre. */
  function decodeAll(root, cap) {
    var list = Array.prototype.slice.call(root.querySelectorAll('img')).map(function (i) { return i.decode ? i.decode().catch(function () {}) : Promise.resolve(); });
    return Promise.race([Promise.all(list), new Promise(function (r) { setTimeout(r, cap || 2500); })]);
  }
  function snapshot(pg) {
    var c = pg.cloneNode(true);
    c.querySelectorAll('button, canvas, .spark').forEach(function (b) { b.remove(); });
    c.classList.add('still-all');
    return c;
  }
  function turn(oldPg, newPg, dir) {
    var fwd = dir > 0;
    newPg.classList.add('still-all');
    pagesEl.insertBefore(newPg, oldPg);                     // la nueva queda debajo
    oldPg.classList.add('still-all');
    oldPg.style.clipPath = fwd ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)';
    var front = el('div', 'face'), back = el('div', 'face');
    front.style.left = fwd ? '632px' : '0'; back.style.left = fwd ? '0' : '632px';
    front.style.transformOrigin = fwd ? '0 50%' : '100% 50%';
    back.style.transformOrigin = fwd ? '100% 50%' : '0 50%';
    var f = snapshot(oldPg); f.style.clipPath = ''; f.style.left = fwd ? '-632px' : '0';
    var b = snapshot(newPg); b.style.left = fwd ? '0' : '-632px';
    front.appendChild(f); back.appendChild(b);
    var fs = el('div', 'shade ' + (fwd ? 'l' : 'r')), bs = el('div', 'shade ' + (fwd ? 'r' : 'l'));
    front.appendChild(fs); back.appendChild(bs);
    var castR = el('div', 'cast ' + (fwd ? 'onR' : 'onL')), castL = el('div', 'cast ' + (fwd ? 'onL' : 'onR'));
    back.style.opacity = '0';
    pagesEl.appendChild(castR); pagesEl.appendChild(front); pagesEl.appendChild(castL); pagesEl.appendChild(back);
    var P = 'perspective(4200px) ', s = fwd ? -1 : 1, half = TURN / 2;
    var A = { duration: half, fill: 'forwards' };
    front.animate([{ transform: P + 'rotateY(0deg)' }, { transform: P + 'rotateY(' + (s * 90) + 'deg)' }], { duration: half, easing: 'cubic-bezier(.42,0,.9,.55)', fill: 'forwards' });
    fs.animate([{ opacity: 0 }, { opacity: .75 }], { duration: half, easing: 'ease-in', fill: 'forwards' });
    castR.animate([{ opacity: 0 }, { opacity: 1, offset: .55 }, { opacity: 0 }], A);
    setTimeout(function () {
      front.style.visibility = 'hidden'; back.style.opacity = '1';
      back.animate([{ transform: P + 'rotateY(' + (-s * 90) + 'deg)' }, { transform: P + 'rotateY(0deg)' }], { duration: half, easing: 'cubic-bezier(.1,.45,.58,1)', fill: 'forwards' });
      bs.animate([{ opacity: .75 }, { opacity: 0 }], { duration: half, easing: 'ease-out', fill: 'forwards' });
      castL.animate([{ opacity: .9 }, { opacity: 0 }], { duration: half * .8, easing: 'ease-out', fill: 'forwards' });
    }, half);
    setTimeout(function () {
      oldPg.remove(); front.remove(); back.remove(); castR.remove(); castL.remove();
      newPg.classList.remove('still-all'); busy = false; enter(newPg); preloadAround(cur);
    }, TURN + 20);
  }

  function render(key, dir) {
    timers.forEach(clearTimeout); timers = [];
    busy = true;
    var pg = build(key), old = curEl;
    leave(old);
    curEl = pg; cur = key;
    var i = ORDER.indexOf(key);
    $('#prev').hidden = i <= 0; $('#next').hidden = i >= ORDER.length - 1;
    $('#btn-index').hidden = key === 'idx' || key === 'intro';
    $('#where').textContent = key === 'intro' ? 'Pasá la hoja para empezar' : (key === 'idx' ? 'Elegí una figurita' : ((i - 1) + ' / 7 · ' + TITLES[key]));
    document.title = (key === 'idx' ? '' : TITLES[key] + ' · ') + 'PR Recap 2026';
    decodeAll(pg).then(function () {
      if (old && dir) turn(old, pg, dir);
      else {
        if (old) old.remove(); pagesEl.appendChild(pg);
        if (introPending) { introPending = false; runIntro(pg, function () { busy = false; enter(pg); preloadAround(key); }); return; }
        if (pg.animate) pg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' });
        busy = false; enter(pg); preloadAround(key);
      }
    });
  }
  function go(key) { if (busy) return; if (location.hash !== '#/' + key) location.hash = '#/' + key; }
  function step(d) { var i = ORDER.indexOf(cur) + d; if (i >= 0 && i < ORDER.length) go(ORDER[i]); }
  function route() {
    var k = location.hash.replace(/^#\/?/, '') || 'intro'; if (!BUILD[k]) k = 'intro';
    if (k === cur) return;
    if (busy) { setTimeout(route, 200); return; }
    render(k, cur ? (ORDER.indexOf(k) < ORDER.indexOf(cur) ? -1 : 1) : 0);
  }

  /* mantiene decodificadas las imágenes de las páginas vecinas */
  var warm = {};
  function preloadAround(key) {
    var i = ORDER.indexOf(key), want = {};
    [ORDER[i - 1], ORDER[i + 1], key].forEach(function (k) { if (k) want[k] = 1; });
    Object.keys(warm).forEach(function (k) { if (!want[k]) delete warm[k]; });
    Object.keys(want).forEach(function (k) {
      if (warm[k]) return;
      warm[k] = Object.keys(window.IMGS).filter(function (n) { return n.indexOf(k + '_') === 0; }).map(function (n) {
        var im = new Image(); im.src = U(n); if (im.decode) im.decode().catch(function () {}); return im;
      });
    });
  }

  $('#prev').addEventListener('click', function () { step(-1); });
  $('#next').addEventListener('click', function () { step(1); });
  $('#btn-index').addEventListener('click', function () { go('idx'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  var sx = null;
  document.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 80) step(dx < 0 ? 1 : -1); sx = null; }, { passive: true });

  /* ------------------------------------------------------------ intro (v18)
     Plano cinematográfico: negro → se enciende un haz de luz volumétrico con polvo en suspensión →
     el libro baja lentamente dentro del haz hasta apoyarse en la mesa → brillo sobre la tapa →
     la tapa se abre sobre el lomo mientras la cámara se aleja y se encienden las luces del ambiente. */
  var introPending = false;
  function runIntro(pg, done) {
    var ended = false, cam = $('#cam'), anims = [], timers2 = [], raf = 0;
    document.body.classList.add('intro');
    var box = el('div', 'intro');
    // parche de mesa vacía (misma toma, mismo color) que tapa la mitad izquierda del libro abierto
    var far = el('img', 'i-far'); far.src = 'assets/intro-lejos-v18.webp'; far.alt = ''; cam.insertBefore(far, cam.firstChild);
    var patch = el('img', 'i-patch'); patch.src = 'assets/intro-mesa-v18.webp'; patch.alt = '';
    // dorso de la tapa = mitad izquierda del libro abierto (foto + página del índice)
    var back = el('div', 'i-back');
    var bp = el('img', 'i-bphoto'); bp.src = $('#photo').src; bp.alt = ''; back.appendChild(bp);
    var bb = el('div', 'i-bbook'); bb.style.transform = 'translate(' + (BX - 210) + 'px,' + BY + 'px) scale(' + BS + ')';
    var sn = snapshot(pg); sn.style.left = '0'; bb.appendChild(sn); back.appendChild(bb);
    var bshade = el('div', 'i-bshade'); back.appendChild(bshade);
    // libro cerrado: sombra suave, sombra de contacto y tapa
    var shadow = el('div', 'i-shadow'), contact = el('div', 'i-contact');
    var drop = el('div', 'i-drop');
    var front = el('div', 'i-front'); var fi = el('img'); fi.src = U('intro_libro'); fi.alt = 'PR Recap 2026'; front.appendChild(fi);
    var fshade = el('div', 'i-fshade'); front.appendChild(fshade);
    drop.appendChild(front);
    var cast = el('div', 'i-cast');
    // luz
    var dark = el('div', 'i-dark'), black = el('div', 'i-black'), pool = el('div', 'i-pool');
    var beamA = el('img', 'i-beam'); beamA.src = 'assets/intro-rayos0-v18.webp'; beamA.alt = '';
    var beamB = el('img', 'i-beam'); beamB.src = 'assets/intro-rayos1-v18.webp'; beamB.alt = '';
    var glow = el('div', 'i-glow');
    var cv = el('canvas', 'i-dust'); cv.width = 1632; cv.height = 1060;
    [patch, back, shadow, contact, cast, drop, dark, pool, black, beamA, beamB, cv].forEach(function (e) { box.appendChild(e); });
    cam.appendChild(box);
    var grain = el('canvas', 'i-grain'); grain.width = 480; grain.height = 270; document.body.appendChild(grain);
    var vig = el('div', 'i-vignette'); document.body.appendChild(vig);
    var skip = el('button', 'i-skip'); skip.type = 'button'; skip.textContent = 'Saltar intro'; document.body.appendChild(skip);

    function A(e, k, o) { if (!e.animate) return; var a = e.animate(k, o); anims.push(a); return a; }
    function T(fn, ms) { timers2.push(setTimeout(fn, ms)); }
    cam.style.transformOrigin = '1112px 457px';
    var CAMF = 'translate(-299px, 0) scale(.42)', CAM0 = 'translate(-299px, 0) scale(.93)';
    cam.style.transform = CAMF;

    /* ---- partículas: polvo en el haz + polvo que se levanta al apoyar el libro ---- */
    var ctx = cv.getContext('2d'), OX = 0, OY = -120;            // el canvas cubre la escena visible
    var AX = 150, AY = -650, DX = 962 / 1467, DY = 1107 / 1467;   // vértice y dirección del haz (en diagonal)
    var P = [], beamK = 0;                                        // beamK: intensidad global del haz (0..1)
    function sst(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
    function light(x, y) {
      var vx = x - AX, vy = y - AY, d = vx * DX + vy * DY, q = -vx * DY + vy * DX, th = Math.atan2(q, d);
      return Math.exp(-Math.pow(th / 0.2, 4)) * sst(650, 1050, d) * (1 - .55 * sst(1200, 1550, d));
    }
    function spawnDust(initial) {
      var d = initial ? 750 + Math.random() * 1100 : 650 + Math.random() * 80, q = (Math.random() * 2 - 1) * d * .21;
      var bok = Math.random() < .12;
      P.push({ x: AX + DX * d - DY * q, y: AY + DY * d + DX * q, vx: (Math.random() - .5) * .12 + .05, vy: .05 + Math.random() * .14, r: bok ? 3 + Math.random() * 6 : .6 + Math.random() * 1.7, a: bok ? .16 : .55 + Math.random() * .45, tw: Math.random() * 6.28, bok: bok, life: 1e9 });
    }
    for (var i = 0; i < 220; i++) spawnDust(true);
    function puff() {
      var L = 813, R = 1418, Tp = 57, B = 862;
      for (var i = 0; i < 90; i++) {
        var side = Math.random(), x, y, vx, vy;
        if (side < .4) { x = L + Math.random() * (R - L); y = B; vx = (Math.random() - .5) * .9; vy = .25 + Math.random() * .6; }
        else if (side < .7) { x = R; y = Tp + Math.random() * (B - Tp); vx = .3 + Math.random() * .8; vy = (Math.random() - .5) * .4; }
        else if (side < .85) { x = L + Math.random() * (R - L); y = Tp; vx = (Math.random() - .5) * .9; vy = -.25 - Math.random() * .5; }
        else { x = L; y = Tp + Math.random() * (B - Tp); vx = -.3 - Math.random() * .8; vy = (Math.random() - .5) * .4; }
        P.push({ x: x, y: y, vx: vx, vy: vy, r: .7 + Math.random() * 1.6, a: .7, tw: Math.random() * 6.28, bok: false, life: 90 + Math.random() * 90, puff: true });
      }
    }
    function frame() {
      raf = requestAnimationFrame(frame);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (beamK <= 0.001) return;
      for (var i = P.length - 1; i >= 0; i--) {
        var p = P[i];
        p.tw += .04; p.x += p.vx + Math.sin(p.tw * .7) * .05; p.y += p.vy;
        if (p.puff) { p.vx *= .985; p.vy *= .985; p.life--; if (p.life <= 0) { P.splice(i, 1); continue; } }
        else if (p.y > 940 || p.x > 1700) { P.splice(i, 1); spawnDust(false); continue; }
        var Lt = light(p.x, p.y) * beamK; if (Lt < .02) continue;
        var al = p.a * Lt * (p.bok ? 1 : (.65 + .35 * Math.sin(p.tw * 2.3))) * (p.puff ? Math.min(1, p.life / 60) : 1);
        var cx = p.x - OX, cy = p.y - OY;
        if (p.bok) {
          var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, p.r);
          g.addColorStop(0, 'rgba(255,246,222,' + al + ')'); g.addColorStop(1, 'rgba(255,246,222,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, p.r, 0, 6.283); ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,248,228,' + al + ')'; ctx.beginPath(); ctx.arc(cx, cy, p.r, 0, 6.283); ctx.fill();
        }
      }
    }
    raf = requestAnimationFrame(frame);
    /* ---- grano de película ---- */
    var gctx = grain.getContext('2d'), gimg = gctx.createImageData(480, 270), gt = 0;
    function grainTick() {
      if (ended) return;
      if ((gt++ & 1) === 0) { var d = gimg.data; for (var j = 0; j < d.length; j += 4) { var v = Math.random() * 255; d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255; } gctx.putImageData(gimg, 0, 0); }
      requestAnimationFrame(grainTick);
    }
    grainTick();
    function rampBeam(to, ms) {
      var from = beamK, t0 = performance.now();
      (function step(t) { var k = Math.min(1, (t - t0) / ms); beamK = from + (to - from) * (1 - Math.pow(1 - k, 2)); if (k < 1 && !ended) requestAnimationFrame(step); })(t0);
    }

    function begin() {
      var t = 350;
      // 0. la cámara arranca lejos y se acerca muy despacio al libro
      A(cam, [{ transform: CAMF }, { transform: CAM0 }], { duration: 5200, delay: 0, easing: 'cubic-bezier(.35,0,.15,1)', fill: 'forwards' });
      // 1. la luz sube como un dimmer (sin titileos ni destellos)
      A(beamA, [{ opacity: 0 }, { opacity: .42 }], { duration: 2000, delay: t, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' });
      A(beamB, [{ opacity: 0 }, { opacity: .22 }], { duration: 2000, delay: t + 200, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' });
      T(function () { rampBeam(.8, 1800); }, t + 300);
      A(beamB, [{ opacity: .22 }, { opacity: .1 }, { opacity: .26 }, { opacity: .16 }, { opacity: .22 }], { duration: 6000, delay: t + 2200, iterations: 2, easing: 'ease-in-out' });
      // 2. aparece la mesa en penumbra, iluminada por el haz
      A(black, [{ opacity: 1 }, { opacity: 0 }], { duration: 2200, delay: t + 200, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' });
      A(pool, [{ opacity: 0 }, { opacity: 1 }], { duration: 2000, delay: t + 300, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' });
      // 3. el libro baja muy despacio y se apoya
      var d0 = t + 600, DD = 3000;
      A(drop, [
        { transform: 'translate(0,-34px) scale(1.095)', filter: 'blur(2.2px) brightness(.8)' },
        { transform: 'translate(0,-10px) scale(1.03)', filter: 'blur(.8px) brightness(.95)', offset: .55 },
        { transform: 'translate(0,.6px) scale(.9985)', filter: 'blur(0px) brightness(1)', offset: .86 },
        { transform: 'translate(0,-.3px) scale(1.0006)', filter: 'blur(0px) brightness(1)', offset: .94 },
        { transform: 'translate(0,0) scale(1)', filter: 'blur(0px) brightness(1)' }
      ], { duration: DD, delay: d0, easing: 'cubic-bezier(.3,.05,.2,1)', fill: 'both' });
      A(shadow, [
        { transform: 'translate(34px,52px) scale(1.07)', filter: 'blur(38px)', opacity: .18 },
        { transform: 'translate(14px,22px) scale(1.02)', filter: 'blur(22px)', opacity: .38, offset: .55 },
        { transform: 'translate(7px,11px) scale(1)', filter: 'blur(13px)', opacity: .62, offset: .86 },
        { transform: 'translate(7px,11px) scale(1)', filter: 'blur(13px)', opacity: .6 }
      ], { duration: DD, delay: d0, easing: 'cubic-bezier(.3,.05,.2,1)', fill: 'both' });
      var land = d0 + DD * .86;
      A(contact, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: land - 120, fill: 'both' });
      T(puff, land - 60);
      // 5. se abre la tapa, la cámara se aleja y se encienden las luces
      var open = land + 1100, HALF = 950;
      A(cam, [{ transform: CAM0 }, { transform: 'translate(0,0) scale(1)' }], { duration: 2600, delay: open - 150, easing: 'cubic-bezier(.5,.02,.25,1)', fill: 'forwards' });
      A(front, [{ transform: 'perspective(2600px) rotateY(0deg)' }, { transform: 'perspective(2600px) rotateY(-10deg)', offset: .2 }, { transform: 'perspective(2600px) rotateY(-90deg)' }], { duration: HALF, delay: open, easing: 'cubic-bezier(.45,0,.85,.55)', fill: 'both' });
      A(fshade, [{ opacity: 0 }, { opacity: .62 }], { duration: HALF, delay: open, easing: 'ease-in', fill: 'both' });
      A(cast, [{ opacity: 0 }, { opacity: .9, offset: .75 }, { opacity: .45 }], { duration: HALF, delay: open, fill: 'both' });
      A(contact, [{ opacity: 1 }, { opacity: 0 }], { duration: HALF, delay: open, fill: 'forwards' });
      A(shadow, [{ opacity: .6 }, { opacity: 0 }], { duration: HALF * 1.2, delay: open, fill: 'forwards' });
      A(back, [{ transform: 'perspective(2600px) rotateY(90deg)', opacity: 0 }, { transform: 'perspective(2600px) rotateY(90deg)', opacity: 1, offset: .001 }, { transform: 'perspective(2600px) rotateY(6deg)', opacity: 1, offset: .82 }, { transform: 'perspective(2600px) rotateY(0deg)', opacity: 1 }], { duration: HALF * 1.1, delay: open + HALF, easing: 'cubic-bezier(.15,.5,.4,1)', fill: 'both' });
      A(bshade, [{ opacity: .5 }, { opacity: 0 }], { duration: HALF * 1.1, delay: open + HALF, easing: 'ease-out', fill: 'both' });
      A(cast, [{ opacity: .45 }, { opacity: 0 }], { duration: HALF * .7, delay: open + HALF, fill: 'forwards' });
      A(dark, [{ opacity: 1 }, { opacity: 0 }], { duration: 2000, delay: open + 350, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'both' });
      A(pool, [{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: open, easing: 'ease-in-out', fill: 'forwards' });
      A(beamA, [{ opacity: .42 }, { opacity: 0 }], { duration: 1800, delay: open + 300, easing: 'ease-in-out', fill: 'forwards' });
      A(beamB, [{ opacity: .22 }, { opacity: 0 }], { duration: 1500, delay: open + 300, easing: 'ease-in-out', fill: 'forwards' });
      T(function () { rampBeam(0, 1700); }, open + 300);
      A(grain, [{ opacity: .07 }, { opacity: 0 }], { duration: 1500, delay: open + 900, fill: 'forwards' });
      A(vig, [{ opacity: 1 }, { opacity: 0 }], { duration: 1800, delay: open + 600, fill: 'forwards' });
      var landed = open + HALF + HALF * 1.1;
      A(patch, [{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: landed - 100, easing: 'ease-in-out', fill: 'forwards' });
      T(finish, Math.max(landed + 850, open + 2400));
    }
    function finish() {
      if (ended) return; ended = true;
      timers2.forEach(clearTimeout); cancelAnimationFrame(raf);
      anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
      cam.style.transform = ''; cam.style.transformOrigin = '';
      box.remove(); far.remove(); skip.remove(); grain.remove(); vig.remove(); document.body.classList.remove('intro');
      done();
    }
    skip.addEventListener('click', function () {
      timers2.forEach(clearTimeout);
      [box, far, grain, vig].forEach(function (e) { if (e.animate) e.animate([{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }], { duration: 400, fill: 'forwards' }); });
      setTimeout(finish, 420);
    });
    // en un celular vertical espera a que lo giren
    var mq = window.matchMedia ? matchMedia('(orientation: portrait) and (max-width: 900px)') : null;
    var go = function () {
      var imgs = [patch, beamA, beamB, fi, far];   // arranca cuando las imágenes de la intro están listas
      Promise.race([Promise.all(imgs.map(function (i) { return i.decode ? i.decode().catch(function () {}) : 0; })), new Promise(function (r) { setTimeout(r, 2500); })]).then(begin);
    };
    if (mq && mq.matches) {
      var h = function () { if (!mq.matches) { if (mq.removeEventListener) mq.removeEventListener('change', h); else mq.removeListener(h); setTimeout(go, 400); } };
      if (mq.addEventListener) mq.addEventListener('change', h); else mq.addListener(h);
    } else go();
  }

  /* arranque: pasa las imágenes a blob: (más livianas de clonar y decodificar) */
  function boot() {
    var names = Object.keys(window.IMGS);
    var jobs = names.map(function (n) {
      return fetch(window.IMGS[n]).then(function (r) { return r.blob(); }).then(function (b) { URLS[n] = URL.createObjectURL(b); }).catch(function () {});
    });
    Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 4000); })]).then(function () {
      addEventListener('hashchange', route);
      var start = location.hash.replace(/^#\/?/, '') || 'intro';
      introPending = start === 'intro';
      route();
      setTimeout(function () { document.body.classList.add('ready'); }, 250);
    });
  }
  boot();
})();
