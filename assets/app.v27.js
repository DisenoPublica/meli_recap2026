(function () {
  'use strict';
  var M = window.META;
  var URLS = {};                                   // blob: URLs (se decodifican una sola vez)
  function U(n) { return URLS[n] || window.IMGS[n]; }

  /* ------------------------------------------------------------ escena */
  // hojas blancas de la foto: el lomo cae en x = 813
  var PAGE = { x: 255, y: 77, w: 1116, h: 761 };
  var BS = PAGE.w / 1264, BX = PAGE.x, BY = PAGE.y + (PAGE.h - 848 * BS) / 2;
  var TURN = 1200, FX = window.PaperFX, now = FX ? FX.now : function () { return performance.now(); };
  var CALM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ORDER = ['intro', 'idx', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
  var TITLES = { intro: 'PR Recap 2026', idx: 'Índice', p1: 'Ariel Szarfsztejn', p2: 'Expansión logística', p3: 'Sponsorship', p4: 'Mercado Pago', p5: 'Efecto MeLi', p6: 'Premios', p7: 'PR Summary' };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var scene = $('#scene'), book = $('#book'), pagesEl = $('#pages');
  book.style.transform = 'translate(' + BX + 'px,' + BY + 'px) scale(' + BS + ')';
  var ROOT = document.documentElement, PHONE = ROOT.classList.contains('phone'), CK = PHONE ? .7 : 1.5;
  // en el celular los controles van a los costados de la pantalla: el libro aprovecha toda la altura
  function sceneScale() { return PHONE ? Math.min(innerWidth / 1400, innerHeight / 820) : Math.min(innerWidth / 1460, innerHeight / 900); }
  function zoomed() { return window.visualViewport && visualViewport.scale > 1.05; }
  function fit() {
    if (PHONE && zoomed()) return;
    var vw = innerWidth, vh = innerHeight, s = sceneScale();
    scene.style.transform = 'translate(' + (vw / 2 - 813 * s) + 'px,' + (vh / 2 - 458 * s) + 'px) scale(' + s + ')';
  }
  if (PHONE) ['#prev', '#next', '#bar'].forEach(function (q) { document.body.appendChild($(q)); });
  addEventListener('resize', fit); fit();

  /* escenario 3D del papel, encima de las páginas. Si el navegador no tiene WebGL2 se usan las animaciones CSS */
  var paper = null;
  function stage() {
    if (paper && paper.ok()) return paper;
    if (!FX || CALM || paper === false) return null;
    paper = FX.Stage(book, { x: -250, y: -210, w: 1764, h: 1268, D: 3300, cell: PHONE ? 20 : 12, lite: PHONE, max: PHONE ? .9 : 0, cls: 'fx-book', scale: function () { return sceneScale() * BS; } }) || false;
    return paper || null;
  }

  /* ------------------------------------------------------------ progreso */
  var got = {};
  // el álbum arranca siempre vacío: lo pegado dura mientras la página está abierta, no queda guardado en el navegador
  try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('pr-recap-2026-album') === 0) localStorage.removeItem(k); }); } catch (e) {}
  function save() {}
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

  /* curva de resorte amortiguado (0 → 1) para objetos con peso */
  function spring(x, z, w) { var d = w * Math.sqrt(1 - z * z); return x >= 1 ? 1 : 1 - Math.exp(-z * w * x) * (Math.cos(d * x) + z * w / d * Math.sin(d * x)); }
  function keys(n, fn) { var k = []; for (var i = 0; i <= n; i++) k.push(fn(i / n)); return k; }

  /* la figurita llega arqueada, apoya una esquina y se alisa contra la hoja */
  function paste(st, slot, o) {
    o = o || {};
    var g = !document.body.classList.contains('intro') && stage();
    if (slot) later(function () { slot.classList.add('gone'); }, 300);
    if (!g || !st.complete || !st.naturalWidth) return pasteCSS(st);
    var x = parseFloat(st.style.left), y = parseFloat(st.style.top), w = parseFloat(st.style.width), h = parseFloat(st.style.height), side = x + w / 2 > 632 ? 1 : -1;
    var cv = el('canvas'); cv.width = st.naturalWidth; cv.height = st.naturalHeight; cv.getContext('2d').drawImage(st, 0, 0);
    st._fly = true;
    var sh = g.add({ A: cv, w: w, h: h, dur: o.dur || 760, gloss: .16, cut: true, shadow: .42, onEnd: function () {
      st._fly = false; if (st._sheet !== sh) return; st._sheet = null;
      st.style.transition = 'none'; st.classList.add('on');
      if (st.animate) st.animate([{ filter: 'drop-shadow(0 0 0 rgba(40,30,10,0))' }, { filter: 'drop-shadow(0 3px 6px rgba(40,30,10,.14))' }], { duration: 260, easing: 'ease-out' });
      requestAnimationFrame(function () { requestAnimationFrame(function () { st.style.transition = ''; }); });
    }, fill: FX.stickerFill(x, y, w, h, { z: 92, bend: .36, R: 300, ox: 8 * side, oy: -20, rot: -.03 * side, angle: side > 0 ? .62 : .5 }) });
    st._sheet = sh;
  }
  /* pegado mínimo: aparece y se apoya. Es el del índice y el de los navegadores sin 3D */
  function pasteCSS(st) {
    st.classList.add('on'); if (!st.animate) return;
    st.style.transition = 'none';
    st.animate([
      { opacity: 0, transform: 'translateY(-7px) scale(1.022)', filter: 'drop-shadow(0 9px 12px rgba(40,30,10,.16))' },
      { opacity: 1, offset: .55 },
      { opacity: 1, transform: 'none', filter: 'drop-shadow(0 3px 6px rgba(40,30,10,.14))' }
    ], { duration: 620, easing: 'cubic-bezier(.25,.7,.3,1)' }).onfinish = function () { st.style.transition = ''; };
  }

  /* los contenedores salen desde la figurita con un rebote corto (transición .tip de los estilos) */
  function popTip(t) { t.classList.add('show'); }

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
      tipEls.forEach(function (t, j) { later(function () { popTip(t); }, (opts.tipDelay || 760) + j * 200); });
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

  /* botón de Figma: la tapa va separada de su sombra, así se hunde al apretarlo.
     La sombra de atrás está siempre que se puede clickear. sh: [dx, dy, ancho, color] */
  function pbtn(parent, key, name, sh, label, onClick, cls) {
    var r = M[key][name], b = pos(el('button', 'pbtn ' + (cls || '')), r); b.type = 'button'; b.setAttribute('aria-label', label);
    var i = el('i'); i.style.cssText = 'left:' + (sh[0] + 1) + 'px;top:' + (sh[1] + 1) + 'px;width:' + sh[2] + 'px;height:' + (sh[4] || 33) + 'px;background:' + sh[3]; b.appendChild(i);
    b.style.setProperty('--px', sh[0] * .8 + 'px'); b.style.setProperty('--py', sh[1] * .8 + 'px');
    var m = el('img'); m.src = U(key + '_' + name); m.alt = ''; m.draggable = false; m.style.cssText = 'left:0;top:0;width:' + r[2] + 'px;height:' + r[3] + 'px'; b.appendChild(m);
    b.addEventListener('click', onClick); parent.appendChild(b);
    return b;
  }
  function closeBtn(parent, x, y, label, onClick, cls) {
    var b = el('button', 'close ' + (cls || '')); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = '<span></span>';
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.addEventListener('click', onClick); parent.appendChild(b); return b;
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

  /* 02 · Expansión logística: el recuadro de envíos aéreos entra último, como un dato más */
  BUILD.p2 = function (pg) {
    var all = ['s03', 's04', 's05', 's06', 's07'];
    sticker(pg, pg, 'p2', 's03', ['t03']);
    sticker(pg, pg, 'p2', 's04', ['t04']);
    sticker(pg, pg, 'p2', 's05', ['t05']);
    sticker(pg, pg, 'p2', 's06', ['t06']);
    sticker(pg, pg, 'p2', 's07', ['t07']);
    var pr = M.p2.panel, panel = pos(el('div', 'tip'), pr); pg.appendChild(panel);
    var pi = img('p2', 'panel', '', panel); pi.style.left = '0'; pi.style.top = '0';
    aimTip(panel, 'p2', 'panel', 's07');
    if (allPasted('p2', all)) panel.classList.add('show', 'still');
    pg._after = function () { if (allPasted('p2', all)) later(function () { popTip(panel); }, 1250); };
  };

  /* aparece con un rebote corto */
  function popIn(e, wait) { if (e.animate) e.animate(keys(26, function (x) { var q = spring(x, .5, 10); return { opacity: Math.min(1, x * 6), transform: 'scale(' + (.7 + .3 * q).toFixed(4) + ')' }; }), { duration: 700, delay: wait || 0, fill: 'backwards' }); }
  /* cambio de estado: la capa vieja se levanta de la hoja y la nueva se apoya en su lugar */
  function swap(a, b) {
    a.classList.add('off'); b.classList.remove('off');
    if (!a.animate) return;
    a.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px) scale(1.018)' }], { duration: 260, easing: 'cubic-bezier(.5,0,.9,.6)' });
    b.animate([{ opacity: 0, transform: 'translateY(-16px) scale(1.03)' }, { opacity: 0, transform: 'translateY(-16px) scale(1.03)', offset: .2 }].concat(keys(22, function (x) { var q = spring(x, .68, 9); return { opacity: Math.min(1, x * 5), transform: 'translateY(' + (-16 * (1 - q)).toFixed(2) + 'px) scale(' + (1 + .03 * (1 - q)).toFixed(4) + ')', offset: .2 + .8 * x }; }).slice(1)), { duration: 900 });
  }

  /* 03 · Sponsorship: "Ver alianza Conmebol" cambia el bloque de arriba (con X para volver) */
  BUILD.p3 = function (pg) {
    buildBar(pg, 'p3');
    var conm = got['p3:state'] === 'conm';
    var gM = group(pg, !conm), gC = group(pg, conm);
    img('p3', 'mund', 'layer', gM);
    var vc = pbtn(gM, 'p3', 'bver3', [15, 5, 229, '#000'], 'Ver alianza Conmebol', function () { got['p3:state'] = 'conm'; save(); swap(gM, gC); });
    vc.hidden = !has('p3', 's08');
    var s08 = sticker(pg, gM, 'p3', 's08', ['blockC'], { tipDelay: 500 });
    s08.tips[0].classList.add('flat');
    gM.appendChild(vc);
    pg._after = function (s) { if (s === 's08') later(function () { vc.hidden = false; popIn(vc); }, 1500); };
    img('p3', 'conm', 'layer', gC);
    sticker(pg, gC, 'p3', 's09', ['t09']);
    closeBtn(gC, 590, 62, 'Volver al Mundial', function () { got['p3:state'] = 'mund'; save(); swap(gC, gM); }, 'show');
    sticker(pg, pg, 'p3', 's10', ['t10a', 't10b', 't10c']);
    sticker(pg, pg, 'p3', 's11', ['t11']);
    sticker(pg, pg, 'p3', 's12', []);
    sticker(pg, pg, 'p3', 's13', []);
  };

  /* 04 · Mercado Pago: unbranded (Aprender de Plata ⇄ Inteligencia Colectiva), Mago, Crisis de la mora */
  BUILD.p4 = function (pg) {
    var ic = got['p4:state'] === 'ic';
    var gA = group(pg, !ic), gI = group(pg, ic);
    img('p4', 'adp', 'layer', gA); sticker(pg, gA, 'p4', 's17', []);
    img('p4', 'ic', 'layer', gI); sticker(pg, gI, 'p4', 's18', []);
    // pestañas: la activa queda plana; la que se puede clickear lleva su sombra de color
    img('p4', 'btabA', 'btnimg', gA); img('p4', 'btabI', 'btnimg', gI);
    pbtn(gA, 'p4', 'btabIgo', [11, 5, 266, '#1865F0'], 'Ver Inteligencia Colectiva', function () { got['p4:state'] = 'ic'; save(); swap(gA, gI); });
    pbtn(gI, 'p4', 'btabAgo', [10, 5, 236, '#F96A39'], 'Ver Aprender de Plata', function () { got['p4:state'] = 'adp'; save(); swap(gI, gA); });
    sticker(pg, pg, 'p4', 's14', ['t14']);
    sticker(pg, pg, 'p4', 's15', ['t15']);
    sticker(pg, pg, 'p4', 's16', ['t16']);
    var mago = img('p4', 'mago', 'mago', pg);
    sticker(pg, pg, 'p4', 's19', ['t19'], { onPaste: function (first) {
      if (!first) { mago.classList.add('show'); return; }
      later(function () { magoTrick(mago); }, 950);
    } });
    pg.appendChild(mago);
    var off = img('p4', 'off', 'panel mora', pg);
    var mas = closeBtn(pg, 1184.5, 710.5, 'Ver los datos de la respuesta', function () { openOff(true); }, 'gold mas');
    var menos = closeBtn(pg, 1230.5, 599.5, 'Cerrar los datos', function () { openOff(false); }, 'gold menos');
    function plus(v) { mas.classList.toggle('show', v); }
    function openOff(v) { off.classList.toggle('show', v); menos.classList.toggle('show', v); plus(!v); if (v) unfold(off, 'x'); }
    off.addEventListener('click', function () { openOff(false); });
    var mora = img('p4', 'mora', 'panel mora', pg);
    var mi = pbtn(pg, 'p4', 'bmas', [5, 5, 128, '#fff'], 'Más info sobre la crisis de la mora', function () { open4(true); });
    var cx = closeBtn(pg, 1213, 612, 'Cerrar', function () { open4(false); }, 'gold');
    function open4(v) { if (v && off.classList.contains('show')) openOff(false); if (has('p4', 's20')) plus(!v); mora.classList.toggle('show', v); cx.classList.toggle('show', v); mi.disabled = v; if (v) unfold(mora, 'x'); }
    mora.addEventListener('click', function () { open4(false); });
    // crisis de mora: el + abre los datos de la respuesta y el − los cierra
    sticker(pg, pg, 'p4', 's20', ['t20', 't20b'], { onPaste: function (first) {
      if (!first) { plus(true); return; }
      later(function () { plus(true); popIn(mas); }, 1450);
    } });
  };
  /* panel que se despliega como un cartón: bisagra abajo (x) o a la izquierda (y) */
  function unfold(e, ax) {
    if (!e.animate) return;
    e.style.transition = 'none';
    var a = e.animate(keys(40, function (x) { var f = 1 - spring(x, .62, 10); return { opacity: Math.min(1, x * 6), transform: 'perspective(1500px) rotate' + (ax === 'x' ? 'X(' + (-72 * f).toFixed(2) : 'Y(' + (66 * f).toFixed(2)) + 'deg) scale(' + (1 - .08 * Math.max(0, f)).toFixed(4) + ')', filter: 'brightness(' + (1 - .3 * Math.min(1, Math.abs(f))).toFixed(3) + ') drop-shadow(0 ' + (10 + 24 * Math.abs(f)).toFixed(0) + 'px ' + (16 + 26 * Math.abs(f)).toFixed(0) + 'px rgba(20,16,40,.26))' }; }), { duration: 1000 });
    a.onfinish = function () { e.style.transition = ''; };
  }
  /* el pendorcho del Mago entra girando grande, pierde velocidad y cae en arco a su lugar, con peso */
  function magoTrick(m) {
    m.classList.add('show');
    if (!m.animate || CALM) return;
    var r = M.p4.mago, c = center(r), x0 = 900 - c[0], y0 = 600 - c[1], cl = FX ? FX.cl : function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    m.animate(keys(120, function (t) {
      var up = spring(cl(t / .36, 0, 1), .62, 9), go = cl((t - .52) / .28, 0, 1), e = go * go * (3 - 2 * go), b = t > .8 ? t - .8 : 0;
      var hop = b ? Math.exp(-b * 15) * Math.abs(Math.sin(b * 34)) : 0, sq = b ? Math.exp(-b * 20) * Math.cos(b * 60) * .14 : 0;
      var S = .3 + 2.75 * up, sc = S + (1 - S) * e, turns = 1440 * (1 - Math.pow(1 - cl(t / .8, 0, 1), 2.4)), ry = turns, fl = Math.sin(t * 14) * 4 * (1 - e);
      var X = x0 * (1 - e), Y = (y0 - 30 + fl) * (1 - e) - Math.sin(Math.PI * e) * 70 - hop * 16, face = Math.abs(Math.cos(ry * Math.PI / 180));
      return { opacity: cl(t * 14, 0, 1), transform: 'perspective(1100px) translate(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px) rotateZ(' + (-12 * (1 - up) + 8 * Math.sin(Math.PI * e)).toFixed(2) + 'deg) rotateY(' + ry.toFixed(1) + 'deg) scale(' + (sc * (1 + sq)).toFixed(3) + ',' + (sc * (1 - sq)).toFixed(3) + ')', filter: 'brightness(' + (.72 + .4 * face).toFixed(3) + ') drop-shadow(0 ' + (4 + 16 * (1 - e)).toFixed(1) + 'px ' + (6 + 14 * (1 - e)).toFixed(1) + 'px rgba(20,30,90,' + (.18 + .16 * (1 - e)).toFixed(2) + '))' };
    }), { duration: 2700 });
    sparkle(m.parentNode, r[0] + r[2] / 2, r[1] + r[3] / 2, 2180);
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

  /* moneda con canto: dos caras, espesor y una física simple de giro (empuje, rozamiento y freno de frente) */
  function makeCoin(parent, r) {
    var c = pos(el('div', 'coin'), r), s = el('div', 'cspin'); c.appendChild(s); parent.appendChild(c);
    for (var i = -4; i <= 4; i++) { var e = el('i'); e.style.transform = 'translateZ(' + i * 1.15 + 'px)'; s.appendChild(e); }
    var f = el('img', 'cf'), b = el('img', 'cb'); f.src = b.src = U('p5_disc'); f.alt = b.alt = ''; s.appendChild(f); s.appendChild(b);
    var a = 0, w = 0, on = false, raf = 0, last = 0, T = Math.PI * 2;
    function step(t) {
      raf = 0; var dt = Math.min(.04, (t - last) / 1000 || .016); last = t;
      if (on) w += (7.2 - w) * Math.min(1, dt * 2.6);
      else {
        w -= w * dt * .75;
        if (Math.abs(w) < 5) { var h = Math.PI, goal = Math.round((a + w * .32) / h) * h; w += ((goal - a) * 26 - w * 5.2) * dt; if (Math.abs(goal - a) < .003 && Math.abs(w) < .02) { a = goal % T; w = 0; } }
      }
      a += w * dt; var k = Math.cos(a), sn = Math.sin(a);
      s.style.transform = 'rotateY(' + a.toFixed(4) + 'rad)';
      f.style.filter = 'brightness(' + (.58 + .42 * Math.abs(k) + .30 * Math.max(0, Math.pow(Math.max(0, k * .86 - sn * .5), 14))).toFixed(3) + ')';
      b.style.filter = 'brightness(' + (.58 + .42 * Math.abs(k) + .30 * Math.max(0, Math.pow(Math.max(0, -k * .86 + sn * .5), 14))).toFixed(3) + ')';
      if ((w || on) && c.isConnected) raf = requestAnimationFrame(step);
    }
    function go() { if (!raf && !CALM) { last = performance.now(); raf = requestAnimationFrame(step); } }
    return { push: function (v) { on = v; go(); }, kick: function (v) { w = Math.max(w, v); go(); } };
  }

  /* 05 · Efecto MeLi: papelitos amarillos, trofeo que gira y la ampliación de Galperin con flechas */
  BUILD.p5 = function (pg) {
    buildBar(pg, 'p5');
    var cvy = el('canvas', 'confetti-y'); cvy.width = 1264 * CK; cvy.height = 848 * CK;
    pg._confetti = makeConfetti(cvy, ['#FFE600', '#FFF159', '#FFD400', '#FFEA2E', '#F2C500', '#FFF6A3']);
    var s21 = sticker(pg, pg, 'p5', 's21', ['t21b', 't21']);
    // el trofeo cae con peso junto a "El dato más citado"; la moneda tiene canto y gira con inercia
    var tw = el('div', 'trwrap'); pg.appendChild(tw);
    img('p5', 'troph', 'troph', tw); var coin = makeCoin(tw, M.p5.disc);
    pg._coin = coin;
    var th = hot(pg, M.p5.troph, 'Girar el trofeo', 'nohalo trophot');
    th.addEventListener('mouseenter', function () { if (has('p5', 's21')) coin.push(true); });
    th.addEventListener('mouseleave', function () { coin.push(false); });
    th.addEventListener('click', function () { if (has('p5', 's21')) coin.kick(16); });
    if (has('p5', 's21')) tw.classList.add('show', 'still');
    var s22 = sticker(pg, pg, 'p5', 's22', []);
    var s23 = sticker(pg, pg, 'p5', 's23', []);
    pg._after = function (s) { if (s !== 's21') return; later(function () {
      tw.classList.add('show');
      if (tw.animate) tw.animate(keys(60, function (t) {
        var f = t < .38 ? 1 - Math.pow(t / .38, 2) : 0, b = t >= .38 ? (t - .38) / .62 : 0, h = b ? Math.exp(-b * 6) * Math.abs(Math.sin(b * 9.4)) * 5 : 0, sq = b ? Math.exp(-b * 9) * Math.cos(b * 22) * .035 : 0;
        return { opacity: Math.min(1, t * 9), transform: 'translateY(' + (-46 * f - h).toFixed(2) + 'px) scale(' + (1 + .12 * f + sq).toFixed(4) + ',' + (1 + .12 * f - sq).toFixed(4) + ')', filter: 'drop-shadow(0 ' + (3 + 40 * f + h).toFixed(1) + 'px ' + (4 + 26 * f + h * .7).toFixed(1) + 'px rgba(30,18,0,' + (.42 - .22 * f).toFixed(2) + '))' };
      }), { duration: 1000 });
      later(function () { coin.kick(8); }, 330);
    }, 950); };
    // "Ver más": se va la sección de Milei (la tapa el fondo limpio) y el contenedor amarillo se estira hacia abajo.
    // La 22 no se mueve. Las publicaciones entran de a tres con un rebote corto
    var fondo = img('p5', 'fondo', 'fondo5', pg), ext = el('div', 'gext'); pg.appendChild(ext);
    var A = [1, 2, 3].map(function (i) { return img('p5', 'pa' + i, 'post', pg); });
    var B = [1, 2, 3].map(function (i) { return img('p5', 'pb' + i, 'post', pg); });
    var vm = pbtn(pg, 'p5', 'bver5', [8, 5, 196, '#000'], 'Ver más publicaciones de Marcos Galperin', function () { open(true); });
    var aR = pbtn(pg, 'p5', 'arrR', [4, 4, 40, '#000', 40], 'Ver las publicaciones siguientes', function () { showSet(2); }, 'arr');
    var aL = pbtn(pg, 'p5', 'arrL', [-3, 4, 40, '#000', 40], 'Ver las publicaciones anteriores', function () { showSet(1); }, 'arr');
    aR.hidden = aL.hidden = true;
    var x = closeBtn(pg, 1193, 178, 'Cerrar', function () { open(false); });
    pg.appendChild(cvy);
    function stopAnims(p) { if (p.getAnimations) p.getAnimations().forEach(function (a) { a.cancel(); }); }
    function hidePosts(list) {
      list.forEach(function (p) {
        var was = p.classList.contains('on'); stopAnims(p); p.classList.remove('on');
        if (was && p.animate) p.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: 150, easing: 'ease-in' });
      });
    }
    function showPosts(list, wait, amp) {
      list.forEach(function (p, i) {
        stopAnims(p); p.classList.add('on');
        if (p.animate && !CALM) p.animate(keys(34, function (x) { var q = spring(x, .5, 11); return { opacity: Math.min(1, x * 6), transform: 'translateY(' + (16 * amp * (1 - q)).toFixed(2) + 'px) scale(' + (1 - .10 * amp * (1 - q)).toFixed(4) + ')' }; }), { duration: 640, delay: wait + i * 70, fill: 'backwards', easing: 'linear' });
      });
    }
    // un solo estado manda: 0 cerrado, 1 primeras tres, 2 las otras tres. No hay temporizadores que se pisen
    var cur5 = 0;
    function setPosts(n) {
      if (n === cur5) return;
      var first = !cur5; hidePosts(cur5 === 1 ? A : cur5 === 2 ? B : []);
      if (n) showPosts(n === 1 ? A : B, first ? 330 : 90, first ? 1 : .6);
      aR.hidden = n !== 1; aL.hidden = n !== 2;
      if (first && n) popIn(aR, 460);
      cur5 = n;
    }
    function showSet(n) { setPosts(n); }
    function open(v) {
      [fondo, ext, x].forEach(function (e) { e.classList.toggle('show', v); });
      vm.hidden = v; if (!v) popIn(vm);
      [s23.st, s23.hit].forEach(function (e) { e.classList.toggle('hidden', v); });
      setPosts(v ? 1 : 0);
    }
  };

  /* 06 · Premios: papelitos al pegar cada figurita */
  BUILD.p6 = function (pg) {
    var cv = el('canvas', 'confetti'); cv.width = 1264 * CK; cv.height = 848 * CK;
    pg._confetti = makeConfetti(cv);
    var all = ['s24', 's25', 's26', 's27', 's28', 's29'];
    all.forEach(function (s, i) { sticker(pg, pg, 'p6', s, ['t' + (24 + i)]); });
    pg.appendChild(cv);
    pg._after = function (s) {
      var c = center(M.p6[s]); later(function () { pg._confetti.burst(c[0], c[1] - 65, 55); }, 520);
      if (allPasted('p6', all)) later(function () { pg._confetti.burst(320, 285, 105, true); pg._confetti.burst(950, 285, 105, true); }, 1200);
    };
  };
  /* papelitos: cada uno es una lámina que rota en 3D, planea según su ángulo y refleja la luz */
  function makeConfetti(cv, pal) {
    var ctx = cv.getContext('2d'), k = cv.width / 1264, P = [], raf = 0, rain = false, last = 0, acc = 0;
    var COL = (pal || ['#FFE600', '#FFF159', '#FFD400', '#3483FA', '#2D3277', '#0A0080']).map(function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; });
    function R(a, b) { return a + Math.random() * (b - a); }
    function add(x, y, vx, vy, far) {
      var d = far === undefined ? R(.7, 1.25) : far;
      P.push({ x: x, y: y, vx: vx, vy: vy, a: R(0, 6.28), b: R(0, 6.28), g: R(0, 6.28), wa: R(-7, 7), wb: R(-5, 5), wg: R(-2.4, 2.4), w: R(7, 12) * d, h: R(5, 8.5) * d, t: Math.random() < .16 ? 1 : 0, c: COL[(Math.random() * COL.length) | 0], d: d, m: R(.8, 1.25), cu: R(-.5, .5) });
    }
    function tick(t) {
      var dt = Math.min(.034, (t - last) / 1000 || .016); last = t; raf = 0;
      if (rain) { acc += dt * 48; while (acc > 1) { acc--; add(Math.random() * 1264, R(-60, -16), R(-20, 20), R(40, 120)); } }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      for (var i = P.length - 1; i >= 0; i--) {
        var p = P[i];
        p.a += p.wa * dt; p.b += p.wb * dt; p.g += p.wg * dt;
        var ca = Math.cos(p.a), sa = Math.sin(p.a), cb = Math.cos(p.b), sb = Math.sin(p.b), nz = ca * cb, flat = Math.abs(ca);   // flat: qué tan acostado cae
        var drag = (1.6 + 3.4 * flat) / p.m, sp = Math.hypot(p.vx, p.vy);
        p.vy += (620 - p.vy * drag * (1 + sp / 520)) * dt; p.vx += (sa * ca * 210 * (p.vy / 200) - p.vx * (1.1 + sp / 420)) * dt;
        p.wa += (sa * ca * p.vy * .05 - (p.wa - Math.sign(p.wa || 1) * 4) * .8) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y > 875) { P.splice(i, 1); continue; }
        var cg = Math.cos(p.g), sg = Math.sin(p.g), lit = .60 + .40 * Math.abs(nz * .87 - sa * .4 - sb * .3), sp2 = Math.pow(Math.max(0, Math.abs(nz) * .9 + sb * .35), 18) * .55; if (nz < 0) lit *= .82;
        var c = p.c, r = Math.min(255, c[0] * lit + 255 * sp2) | 0, g = Math.min(255, c[1] * lit + 255 * sp2) | 0, bl = Math.min(255, c[2] * lit + 245 * sp2) | 0;
        ctx.globalAlpha = p.y > 770 ? Math.max(0, (875 - p.y) / 105) : 1;
        ctx.setTransform(k * cg * cb, k * sg * cb, k * (-sg * ca + cg * sb * sa), k * (cg * ca + sg * sb * sa), p.x * k, p.y * k);
        ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + bl + ')'; ctx.beginPath();
        if (p.t) ctx.arc(0, 0, p.h * .6, 0, 6.283);
        else { var u = p.w / 2, v = p.h / 2, q = p.cu * p.h; ctx.moveTo(-u, -v); ctx.quadraticCurveTo(0, -v + q, u, -v); ctx.lineTo(u, v); ctx.quadraticCurveTo(0, v + q, -u, v); }
        ctx.fill();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      if (rain || P.length) raf = requestAnimationFrame(tick);
    }
    function run() { if (!raf && !CALM) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    return {
      start: function () { rain = true; run(); clearTimeout(this._t); this._t = setTimeout(function () { rain = false; }, 3800); },
      stop: function () { rain = false; },
      burst: function (x, y, n, wide) {
        for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + R(-1, 1) * (wide ? 1.4 : 1.05), v = R(140, 760); add(x + R(-14, 14), y, Math.cos(a) * v, Math.sin(a) * v); }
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
    try { BUILD[key](pg); } catch (err) { if (window.console) console.error(err); }
    return pg;
  }

  /* al terminar de entrar a la página */
  function enter(pg) {
    var key = pg.dataset.key;
    if (key === 'idx') pg._auto.forEach(function (st, i) { later(function () { pasteCSS(st); }, 160 + i * 85); });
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
    c.querySelectorAll('button:not(.pbtn), canvas, .spark').forEach(function (b) { b.remove(); });
    c.classList.add('still-all');
    return c;
  }
  /* dibuja la mitad de una página (sin los botones que no son parte del papel) para usarla de textura */
  var RS = PHONE ? 1.2 : 2;
  function raster(pg, right) {
    var c = el('canvas'); c.width = 632 * RS; c.height = 848 * RS; var g = c.getContext('2d');
    g.fillStyle = '#EEEDF2'; g.fillRect(0, 0, c.width, c.height); g.setTransform(RS, 0, 0, RS, right ? -632 * RS : 0, 0);
    g.imageSmoothingQuality = 'high'; walk(pg, g, 0, 0, 1); return c;
  }
  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function walk(n, g, ox, oy, al) {
    var L = Array.prototype.map.call(n.children, function (e, i) { var s = getComputedStyle(e); return { e: e, s: s, i: i, z: parseInt(s.zIndex, 10) || 0 }; });
    L.sort(function (a, b) { return a.z - b.z || a.i - b.i; });
    L.forEach(function (o) {
      var e = o.e, s = o.s, a = al * parseFloat(s.opacity); if (s.display === 'none' || s.visibility === 'hidden' || a < .01 || e.tagName === 'CANVAS') return;
      if (e.classList.contains('hit') || e.classList.contains('hot') || e.classList.contains('spark')) return;
      var x = ox + (parseFloat(s.left) || 0), y = oy + (parseFloat(s.top) || 0), w = parseFloat(s.width), h = parseFloat(s.height); g.globalAlpha = a;
      if (e.tagName === 'IMG') {
        var m = /drop-shadow\((rgba?\([^)]*\)) ([-\d.]+)px ([-\d.]+)px ([-\d.]+)px\)/.exec(s.filter);
        if (m) { g.shadowColor = m[1]; g.shadowOffsetX = m[2] * RS; g.shadowOffsetY = m[3] * RS; g.shadowBlur = m[4] * 2 * RS; }
        if (e.naturalWidth) g.drawImage(e, x, y, w, h);
        g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0; return;
      }
      if (e.classList.contains('bar')) { g.fillStyle = s.backgroundColor; rr(g, x, y, w, h, 4); g.fill(); var f = e.firstChild; if (f.style.transform !== 'scaleX(0)') { g.fillStyle = f.style.background; rr(g, x, y, parseFloat(f.style.width), h, 4); g.fill(); } return; }
      if (e.classList.contains('gext')) { if (e.classList.contains('show')) { g.fillStyle = '#FFE600'; rr(g, x, y, w, h, 20); g.fill(); } return; }
      if (e.classList.contains('coin')) { g.drawImage($('.cf', e), x, y, w, h); return; }
      if (e.classList.contains('close')) {
        var r = w / 2; g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x + r + 3, y + r + 3, r, 0, 7); g.fill(); g.fillStyle = s.backgroundColor; g.beginPath(); g.arc(x + r, y + r, r, 0, 7); g.fill();
        g.strokeStyle = e.classList.contains('gold') ? '#0A0080' : '#fff'; g.lineWidth = 3; g.lineCap = 'round'; var q = r * .29; g.beginPath(); g.moveTo(x + r - q, y + r - q); g.lineTo(x + r + q, y + r + q); g.moveTo(x + r + q, y + r - q); g.lineTo(x + r - q, y + r + q); g.stroke(); return;
      }
      if (e.classList.contains('pbtn')) { var i = e.firstChild; g.fillStyle = i.style.background; rr(g, x + parseFloat(i.style.left), y + parseFloat(i.style.top), parseFloat(i.style.width), parseFloat(i.style.height), 20); g.fill(); g.drawImage(e.lastChild, x, y, w, h); return; }
      if (e.classList.contains('restart')) {
        g.fillStyle = '#fff'; rr(g, x + 4, y + 4, w, h, 30); g.fill(); g.fillStyle = '#FFE600'; rr(g, x, y, w, h, 30); g.fill(); g.strokeStyle = g.fillStyle = '#2D3277';
        g.save(); g.translate(x + 16, y + h / 2 - 10); g.scale(20 / 24, 20 / 24); g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D('M1 4 1 10 7 10M3.51 15a9 9 0 1 0 2.13-9.36L1 10')); g.restore();
        g.font = '900 16px "Nunito Sans"'; g.textBaseline = 'middle'; g.fillText('Volver a empezar', x + 46, y + h / 2 + 1); return;
      }
      if (e.children.length) walk(e, g, x, y, a);
    });
    g.globalAlpha = 1;
  }
  /* página intermedia (sólo el diseño base) para cuando se salta varias hojas de una */
  function blank(key, right) {
    var im = new Image(); im.src = U(key + '_base');
    return (im.decode ? im.decode() : Promise.resolve()).catch(function () {}).then(function () { var c = el('canvas'); c.width = 632; c.height = 848; var g = c.getContext('2d'); g.fillStyle = '#EEEDF2'; g.fillRect(0, 0, 632, 848); if (im.naturalWidth) g.drawImage(im, right ? -632 : 0, 0, 1264, 848); return c; });
  }
  function turn(oldPg, newPg, dir, from, to) {
    var g = stage(); if (!g) return turnCSS(oldPg, newPg, dir);
    var fwd = dir > 0, a = ORDER.indexOf(from), b = ORDER.indexOf(to), n = Math.min(4, Math.abs(b - a)), mids = [], jobs = [];
    for (var i = 1; i < n; i++) mids.push(ORDER[Math.round(a + (b - a) * i / n)]);
    mids.forEach(function (k) { jobs.push(blank(k, !fwd), blank(k, fwd)); });         // dorso y frente de cada hoja intermedia
    newPg.classList.add('still-all'); newPg.style.visibility = 'hidden'; pagesEl.insertBefore(newPg, oldPg);
    return Promise.all(jobs).then(function (J) {
      newPg.style.visibility = ''; oldPg.classList.add('still-all');
      var front = [raster(oldPg, fwd)], back = [];
      mids.forEach(function (k, i) { back.push(J[i * 2]); front.push(J[i * 2 + 1]); });
      back.push(raster(newPg, !fwd));
      var gap = 135, dur = n > 1 ? 1180 : 1350, left = n, t0 = now() + 30;
      front.forEach(function (F, i) {
        g.add({ A: F, B: back[i], w: 632, h: 848, mir: !fwd, gloss: .15, shadow: .62, t0: t0 + i * gap, dur: dur, early: true, always: false, hold: true, linger: 0,
          fill: FX.pageFill(632, 0, 632, 848, !fwd, { lead: .40 - i * .03, corner: .10, z0: (n - i) * .8 - .8, z1: i * .8 }),
          onEnd: null });
      });
      // la página vieja sigue debajo sólo en la mitad que todavía no se tapó
      requestAnimationFrame(function () { oldPg.style.clipPath = fwd ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)'; });
      setTimeoutFX(function () {
        oldPg.remove(); newPg.classList.remove('still-all'); g.release();
        ready(newPg, cur);
      }, t0 + (n - 1) * gap + dur + 20);
    });
  }
  function setTimeoutFX(fn, at) { (function w() { if (now() >= at) fn(); else requestAnimationFrame(w); })(); }
  function turnCSS(oldPg, newPg, dir) {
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
      newPg.classList.remove('still-all'); ready(newPg, cur);
    }, TURN + 20);
  }

  var next = null, lastD = 0, lastT = 0;      // página pedida mientras se pasa la hoja
  function ready(pg, key) {
    busy = false; enter(pg); preloadAround(key);
    var k = next; next = null; if (k && k !== cur) go(k);
  }
  /* si algo falla en el pase de hoja, la página nueva queda puesta igual: el álbum nunca se bloquea */
  function rescue(pg, key, err) {
    if (window.console) console.warn('pase de hoja', err);
    try { if (paper) paper.clear(); } catch (e) {}
    Array.prototype.slice.call(pagesEl.children).forEach(function (e) { if (e !== pg) e.remove(); });
    pg.classList.remove('still-all'); pg.style.visibility = pg.style.clipPath = ''; if (!pg.isConnected) pagesEl.appendChild(pg);
    ready(pg, key);
  }

  function render(key, dir) {
    timers.forEach(clearTimeout); timers = [];
    busy = true;
    var pg = build(key), old = curEl, from = cur;
    leave(old); if (paper) paper.clear();
    curEl = pg; cur = key;
    var i = ORDER.indexOf(key);
    $('#prev').hidden = i <= 0; $('#next').hidden = i >= ORDER.length - 1;
    $('#btn-index').hidden = key === 'idx' || key === 'intro';
    $('#where').textContent = key === 'intro' ? 'Pasá la hoja para empezar' : (key === 'idx' ? 'Elegí una figurita' : ((i - 1) + ' / 7' + (PHONE ? '' : ' · ' + TITLES[key])));
    $('#where').classList.toggle('hint', key === 'intro' || key === 'idx');
    document.title = (key === 'idx' ? '' : TITLES[key] + ' · ') + 'PR Recap 2026';
    decodeAll(pg).then(function () {
      if (old && dir) return turn(old, pg, dir, from, key);
      else {
        if (old) old.remove(); pagesEl.appendChild(pg);
        if (introPending) { introPending = false; runIntro(pg, function () { ready(pg, key); }); return; }
        if (pg.animate) pg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' });
        ready(pg, key);
      }
    }).catch(function (err) { if (busy && curEl === pg) rescue(pg, key, err); });
  }
  function go(key) { if (busy) { if (!document.body.classList.contains('intro')) next = key; return; } if (location.hash !== '#/' + key) location.hash = '#/' + key; }
  function step(d) {
    var t = performance.now(); if (busy && d === lastD && t - lastT < 350) return;   // doble clic: cuenta como uno
    lastD = d; lastT = t;
    var i = ORDER.indexOf(busy && next || cur) + d; if (i >= 0 && i < ORDER.length) go(ORDER[i]); }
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
  // deslizar pasa la hoja; con dos dedos (zoom) o con la página ampliada, no
  document.addEventListener('touchstart', function (e) { sx = e.touches.length > 1 || zoomed() ? null : e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 80) step(dx < 0 ? 1 : -1); sx = null; }, { passive: true });

  /* ------------------------------------------------------------ intro (v27)
     Plano cinematográfico: negro → se enciende un haz de luz volumétrico con polvo en suspensión →
     el libro baja lentamente dentro del haz hasta apoyarse en la mesa → brillo sobre la tapa →
     la tapa se abre sobre el lomo mientras la cámara se aleja y se encienden las luces del ambiente. */
  var introPending = false;
  /* intro: el álbum baja en la mano hasta la mesa, se apoya, se abre la tapa y caen las primeras hojas.
     Todo sale de un solo reloj: cámara, luz, papel y polvo quedan siempre sincronizados */
  function runIntro(pg, done) {
    if (PHONE && (!FX || CALM)) return done();
    if (!FX || CALM) return runIntroCSS(pg, done);
    var cam = $('#cam'), box = el('div', 'intro'), g = FX.Stage(box, { x: 30, y: -170, w: 1566, h: 1262, D: 4200, cell: PHONE ? 20 : 12, lite: PHONE, max: PHONE ? .9 : 0, cls: 'i-paper', scale: function () { return sceneScale(); } });
    if (!g) return PHONE ? done() : runIntroCSS(pg, done);
    document.body.classList.add('intro');
    var ss = FX.ss, cl = FX.cl, ended = false, raf = 0, img1 = function (c, src) { var e = el('img', c); e.src = src; e.alt = ''; return e; };
    var far = img1('i-far', 'assets/intro-lejos-v27.webp'); if (!PHONE) cam.insertBefore(far, cam.firstChild);
    var patch = img1('i-patch', 'assets/intro-mesa-v27.webp'), contact = el('div', 'i-contact'), rest = el('div', 'i-shadow');
    rest.style.transform = 'translate(7px,11px)'; rest.style.filter = 'blur(13px)';
    var dark = el('div', 'i-dark'), black = el('div', 'i-black'), pool = el('div', 'i-pool');
    var beamA = img1('i-beam', 'assets/intro-rayos0-v27.webp'), beamB = img1('i-beam', 'assets/intro-rayos1-v27.webp');
    var cv = el('canvas', 'i-dust'); if (!PHONE) { cv.width = 1632; cv.height = 1060; }
    (PHONE ? [patch, rest, contact, g.canvas] : [patch, rest, contact, g.canvas, dark, pool, black, beamA, beamB, cv]).forEach(function (e) { box.appendChild(e); });
    cam.appendChild(box);
    /* celular: las capas gigantes (fondo lejano, oscuridad, luz, polvo) se dibujan en dos canvas del tamaño de la pantalla,
       así la placa del teléfono no se queda sin memoria */
    var bgc = null, lite = null;
    if (PHONE) {
      ROOT.classList.add('cel-intro'); bgc = el('canvas', 'cel-bg'); cv.className = 'cel-luz';
      $('#viewport').insertBefore(bgc, scene); $('#viewport').appendChild(cv);
      lite = (function () {
        var b = bgc.getContext('2d'), l = cv.getContext('2d'), gd = null, gp = null, K = .75;
        function size(c, k) { var w = Math.round(innerWidth * k), h = Math.round(innerHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
        return function (m, v, dt) {   // m: cámara [x, y, giro, escala]; v: intensidades
          var S = sceneScale(), a = m[2] * Math.PI / 180, cs = Math.cos(a) * m[3] * S, sn = Math.sin(a) * m[3] * S;
          var ex = innerWidth / 2 - 813 * S + (1112 + m[0]) * S - 1112 * cs + 457 * sn, ey = innerHeight / 2 - 458 * S + (457 + m[1]) * S - 1112 * sn - 457 * cs;
          size(bgc, 1); size(cv, K);
          b.setTransform(cs, sn, -sn, cs, ex, ey); if (far.naturalWidth) b.drawImage(far, -3500, -3100, 8632, 6918);
          function base() { l.setTransform(cs * K, sn * K, -sn * K, cs * K, ex * K, ey * K); }
          l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, cv.width, cv.height);
          if (!gd) {
            gd = l.createRadialGradient(0, 0, 0, 0, 0, 640); [[0, 0], [.32, .06], [.58, .26], [.78, .44], [1, .56]].forEach(function (q) { gd.addColorStop(q[0], 'rgba(4,3,6,' + q[1] + ')'); });
            gp = l.createRadialGradient(0, 0, 0, 0, 0, 500); [[0, .20], [.25, .15], [.5, .08], [.75, .025], [1, 0]].forEach(function (q) { gp.addColorStop(q[0], 'rgba(255,242,205,' + q[1] + ')'); });
          }
          base(); l.translate(1090, 440); l.globalAlpha = v.dark; l.fillStyle = gd; l.fillRect(-6000, -5000, 12000, 10000);
          l.globalAlpha = v.pool; l.fillStyle = gp; l.fillRect(-500, -500, 1000, 1000);
          base(); l.translate(150, -650); l.rotate(-41 * Math.PI / 180);
          l.globalAlpha = v.a; if (beamA.naturalWidth) l.drawImage(beamA, -550, 700, 1100, 1900); l.globalAlpha = v.b; if (beamB.naturalWidth) l.drawImage(beamB, -550, 700, 1100, 1900);
          l.globalAlpha = 1; base(); drawDust(dt);
          if (v.black > .002) { l.setTransform(1, 0, 0, 1, 0, 0); l.globalAlpha = v.black; l.fillStyle = '#040306'; l.fillRect(0, 0, cv.width, cv.height); l.globalAlpha = 1; }
        };
      })();
    }
    var grain = el('canvas', 'i-grain'); grain.width = 480; grain.height = 270; if (!PHONE) document.body.appendChild(grain);
    var vig = el('div', 'i-vignette'); if (!PHONE) document.body.appendChild(vig);
    var skip = el('button', 'i-skip'); skip.type = 'button'; skip.textContent = 'Saltar intro'; document.body.appendChild(skip);
    cam.style.transformOrigin = '1112px 457px'; cam.style.transform = 'translate(-299px,0) scale(.40)';
    var LAND = 3.75, OPEN = 4.65, COVER = 1.75, PG = 1.3, END = OPEN + .8 + .34 + PG + .25, cover = null, t0 = 0, puffed = false;

    /* texturas: tapa, contratapa con las hojas en blanco, y la primera doble */
    function gutter(c, right) { var x = c.getContext('2d'), w = c.width, gr = x.createLinearGradient(right ? 0 : w, 0, right ? w * .09 : w * .9, 0); x.setTransform(1, 0, 0, 1, 0, 0); gr.addColorStop(0, 'rgba(20,20,40,.15)'); gr.addColorStop(.35, 'rgba(20,20,40,.05)'); gr.addColorStop(1, 'rgba(20,20,40,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, c.height); return c; }
    function paperTex(right) { var c = el('canvas'); c.width = 632; c.height = 848; var x = c.getContext('2d'); x.fillStyle = '#EFEEF3'; x.fillRect(0, 0, 632, 848); return gutter(c, right); }
    function openCover() { var c = el('canvas'); c.width = 595 * 2; c.height = 793 * 2; c.getContext('2d').drawImage($('#photo'), (PHONE ? 520 : 1100) + 218, (PHONE ? 60 : 700) + 61, 595, 793, 0, 0, c.width, c.height); return c; }
    function imgTex(e) { var c = el('canvas'); c.width = e.naturalWidth; c.height = e.naturalHeight; c.getContext('2d').drawImage(e, 0, 0); return c; }

    /* polvo en suspensión, sólo visible donde pega la luz */
    var ctx = cv.getContext('2d'), OY = PHONE ? 0 : -120, AX = 150, AY = -650, DX = 962 / 1467, DY = 1107 / 1467, P = [], beamK = 0;
    function light(x, y) { var vx = x - AX, vy = y - AY, d = vx * DX + vy * DY, q = -vx * DY + vy * DX, th = Math.atan2(q, d); return Math.exp(-Math.pow(th / .2, 4)) * ss(650, 1050, d) * (1 - .55 * ss(1200, 1550, d)); }
    function dust(first) {
      var d = first ? 750 + Math.random() * 1100 : 650 + Math.random() * 80, q = (Math.random() * 2 - 1) * d * .21, z = Math.random(), bok = z > .9;
      P.push({ x: AX + DX * d - DY * q, y: AY + DY * d + DX * q, vx: 3 + Math.random() * 7, vy: 2 + Math.random() * 7, r: bok ? 3 + Math.random() * 6 : .5 + Math.random() * 1.5, a: bok ? .15 : .4 + Math.random() * .5, w: Math.random() * 6.28, s: .6 + Math.random() * 1.6, bok: bok, life: 1e9 });
    }
    for (var i = 0; i < (PHONE ? 90 : 230); i++) dust(true);
    function puff() {   // el aire que sale de abajo del libro empuja polvo hacia afuera
      for (var i = 0; i < (PHONE ? 60 : 130); i++) {
        var e = Math.random(), x, y, vx, vy;
        if (e < .4) { x = 813 + Math.random() * 605; y = 862; vx = (Math.random() - .5) * 60; vy = 30 + Math.random() * 110; }
        else if (e < .7) { x = 1418; y = 57 + Math.random() * 805; vx = 40 + Math.random() * 130; vy = (Math.random() - .5) * 40; }
        else if (e < .85) { x = 813 + Math.random() * 605; y = 57; vx = (Math.random() - .5) * 60; vy = -20 - Math.random() * 80; }
        else { x = 808; y = 57 + Math.random() * 805; vx = -40 - Math.random() * 130; vy = (Math.random() - .5) * 40; }
        P.push({ x: x, y: y, vx: vx, vy: vy, r: .6 + Math.random() * 1.5, a: .75, w: Math.random() * 6.28, s: 2, life: 1.6 + Math.random() * 1.8, puff: true });
      }
    }
    function drawDust(dt) {
      if (!PHONE) ctx.clearRect(0, 0, cv.width, cv.height); if (beamK < .002) return;
      for (var i = P.length - 1; i >= 0; i--) {
        var p = P[i]; p.w += p.s * dt; p.x += (p.vx + Math.sin(p.w) * 5) * dt; p.y += (p.vy + Math.cos(p.w * .8) * 4) * dt;
        if (p.puff) { var f = Math.exp(-dt * 1.9); p.vx *= f; p.vy *= f; p.life -= dt; if (p.life <= 0) { P.splice(i, 1); continue; } }
        else if (p.y > 940 || p.x > 1700) { P.splice(i, 1); dust(false); continue; }
        var L = light(p.x, p.y) * beamK; if (L < .02) continue;
        var al = p.a * L * (p.bok ? 1 : .55 + .45 * Math.sin(p.w * 2.1)) * (p.puff ? Math.min(1, p.life) : 1);
        ctx.beginPath(); ctx.arc(p.x, p.y - OY, p.r, 0, 6.283);
        if (p.bok) { var gr = ctx.createRadialGradient(p.x, p.y - OY, 0, p.x, p.y - OY, p.r); gr.addColorStop(0, 'rgba(255,246,222,' + al + ')'); gr.addColorStop(1, 'rgba(255,246,222,0)'); ctx.fillStyle = gr; }
        else ctx.fillStyle = 'rgba(255,248,228,' + al + ')';
        ctx.fill();
      }
    }
    var gctx = grain.getContext('2d'), gi = gctx.createImageData(480, 270), gn = 0;
    function drawGrain() { if (gn++ & 1) return; var d = gi.data; for (var j = 0; j < d.length; j += 4) { d[j] = d[j + 1] = d[j + 2] = Math.random() * 255; d[j + 3] = 255; } gctx.putImageData(gi, 0, 0); }

    /* pose del libro cerrado mientras baja: inclinado, con un leve giro de muñeca, hasta quedar plano */
    var openFill = FX.coverFill(806, 55, 612, 810, 813, 61, 595, 793, 5);
    function coverPose(k, Q, s, tn) {
      var t = (tn - t0) / 1000;
      if (t >= OPEN) { openFill(cl((t - OPEN) / COVER, 0, 1), Q, s); return; }
      var x = cl((t - .35) / (LAND - .35), 0, 1), r = 1 - x, z = 520 * Math.pow(r, 2.3), tx = .13 * Math.pow(r, 1.35) + .012 * Math.sin(t * 2.1) * r, ty = -.085 * Math.pow(r, 1.5) + .010 * Math.sin(t * 1.6 + 1) * r, yaw = -.035 * Math.pow(r, 2.6);
      var c = Math.cos(yaw), n = Math.sin(yaw), up = Math.abs(tx) * 405 + Math.abs(ty) * 306, q = 0;
      if (t > LAND) { var b = t - LAND; up = Math.max(0, 1.4 * Math.exp(-b * 16) * Math.sin(b * 60)); }
      for (var j = 0; j <= FX.NY; j++) for (var i = 0; i <= FX.NX; i++) { var X = (i / FX.NX - .5) * 612, Y = (j / FX.NY - .5) * 810; Q[q++] = 1112 + (X * c - Y * n) * Math.cos(ty); Q[q++] = 460 + (X * n + Y * c) * Math.cos(tx); Q[q++] = 5 + z + up + Y * tx - X * ty; }
    }
    function noise(t, a) { return Math.sin(t * 1.13 + a) * .5 + Math.sin(t * 2.37 + a * 2.1) * .3 + Math.sin(t * 4.1 + a * 3.7) * .2; }
    function ease(x) { x = cl(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); }

    function begin() {
      if (ended) return;
      t0 = now();
      cover = g.add({ A: imgTex(fi), B: openCover(), w: 612, h: 810, t0: t0, dur: 1e6, early: true, always: true, hold: true, gloss: .30, amb: .5, shadow: .72, thick: 5, fill: coverPose });
      cover.thick = 0;
      var leaves = 3, W = 632 * BS, H = 848 * BS;
      setTimeoutFX(function () {
        if (ended) return;
        cover.thick = 6;
        for (var i = 0; i < leaves; i++) g.add({ A: paperTex(true), B: i === leaves - 1 ? gutter(raster(pg, false), false) : paperTex(false), w: W, h: H, gloss: .14, shadow: .55, t0: t0 + (OPEN + .8 + i * .17) * 1000, dur: PG * 1000, early: true, hold: true,
          fill: FX.pageFill(813, BY, W, H, false, { lead: .34 + i * .05, corner: .06 + .04 * i, flutter: .07, z0: (leaves - i) * .7, z1: 1.2 + i * .9 }) });
      }, t0 + (OPEN - .55) * 1000);
      var last = t0;
      (function frame() {
        if (ended) return;
        if (PHONE && !g.ok()) { finish(); return; }   // si el teléfono corta el 3D, pasa directo al álbum
        raf = requestAnimationFrame(frame);
        var n = now(), t = (n - t0) / 1000, dt = Math.min(.05, (n - last) / 1000); last = n;
        // cámara: acercamiento lento con respiración de cámara en mano; retrocede cuando se abre la tapa
        var a = 1 - Math.pow(1 - cl(t / 4.7, 0, 1), 2.6), o = ease((t - OPEN + .25) / (END - OPEN)), sc = .40 + .50 * (a * .55 + .45 * ease(t / 4.9)), hand = (1 - o) * (1 - .4 * a);
        sc += (1 - sc) * o - .045 * Math.sin(Math.PI * cl((t - OPEN) / 1.9, 0, 1));
        var thud = t > LAND ? Math.exp(-(t - LAND) * 11) * Math.sin((t - LAND) * 48) * 1.5 : 0;
        var mm = [-299 * (1 - o) + noise(t, 1) * 3.4 * hand, noise(t, 4) * 3 * hand + thud, noise(t * .8, 7) * .14 * hand, sc];
        cam.style.transform = 'translate(' + mm[0].toFixed(3) + 'px,' + mm[1].toFixed(3) + 'px) rotate(' + mm[2].toFixed(4) + 'deg) scale(' + sc.toFixed(5) + ')';
        // luz: sube como un sol que entra y se va cuando el libro está abierto
        var up = ease((t - .2) / 2.2), off = ease((t - OPEN - .2) / 2.1);
        black.style.opacity = (1 - ease((t - .1) / 1.9)).toFixed(3); pool.style.opacity = (up * (1 - ease((t - OPEN) / 1.2))).toFixed(3); dark.style.opacity = (1 - off).toFixed(3);
        beamA.style.opacity = (.42 * up * (1 - off) * (.94 + .06 * noise(t * .5, 2))).toFixed(3); beamB.style.opacity = ((.17 + .07 * noise(t * .55, 9)) * up * (1 - off)).toFixed(3);
        beamK = .85 * up * (1 - off);
        var c = ss(LAND - .28, LAND, t) * (1 - ss(OPEN, OPEN + .45, t)); contact.style.opacity = c.toFixed(3); rest.style.opacity = (.6 * ss(LAND - .7, LAND, t) * (1 - ss(OPEN, OPEN + .8, t))).toFixed(3);
        grain.style.opacity = (.07 * (1 - off)).toFixed(3); vig.style.opacity = (1 - off).toFixed(3);
        patch.style.opacity = (1 - ss(OPEN + COVER + .02, END - .05, t)).toFixed(3);
        if (!puffed && t >= LAND - .04) { puffed = true; puff(); }
        if (lite) lite(mm, { dark: 1 - off, black: +black.style.opacity, pool: +pool.style.opacity, a: +beamA.style.opacity, b: +beamB.style.opacity }, dt);
        else { drawDust(dt); drawGrain(); }
        if (t >= END) finish();
      })();
    }
    function finish() {
      if (ended) return; ended = true; cancelAnimationFrame(raf);
      cam.style.transform = ''; cam.style.transformOrigin = '';
      if (bgc) { bgc.remove(); ROOT.classList.remove('cel-intro'); }
      far.remove(); skip.remove(); grain.remove(); vig.remove(); document.body.classList.remove('intro');
      // el papel 3D se funde con la página real: no se nota el cambio
      [patch, rest, contact, dark, pool, black, beamA, beamB, cv].forEach(function (e) { e.remove(); });
      if (box.animate) box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
      setTimeout(function () { g.destroy(); box.remove(); }, 270);
      done();
    }
    skip.addEventListener('click', function () {
      (PHONE ? [bgc, box, cv] : [far, box, grain, vig]).forEach(function (e) { if (e.animate) e.animate([{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }], { duration: 400, fill: 'forwards' }); });
      setTimeout(function () { patch.remove(); finish(); }, 420);
    });
    var fi = new Image(); fi.src = U('intro_libro');
    var mq = window.matchMedia ? matchMedia('(orientation: portrait) and (max-width: 900px)') : null;
    function start() {
      Promise.race([Promise.all([patch, beamA, beamB, fi, far, $('#photo')].map(function (i) { return i.decode ? i.decode().catch(function () {}) : 0; })), new Promise(function (r) { setTimeout(r, 4000); })]).then(begin);
    }
    if (mq && mq.matches) {   // en un celular vertical espera a que lo giren
      var h = function () { if (!mq.matches) { if (mq.removeEventListener) mq.removeEventListener('change', h); else mq.removeListener(h); setTimeout(start, 400); } };
      if (mq.addEventListener) mq.addEventListener('change', h); else mq.addListener(h);
    } else start();
  }

  /* versión simple de la intro para navegadores sin WebGL2 */
  function runIntroCSS(pg, done) {
    var ended = false, cam = $('#cam'), anims = [], timers2 = [], raf = 0;
    document.body.classList.add('intro');
    var box = el('div', 'intro');
    // parche de mesa vacía (misma toma, mismo color) que tapa la mitad izquierda del libro abierto
    var far = el('img', 'i-far'); far.src = 'assets/intro-lejos-v27.webp'; far.alt = ''; cam.insertBefore(far, cam.firstChild);
    var patch = el('img', 'i-patch'); patch.src = 'assets/intro-mesa-v27.webp'; patch.alt = '';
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
    var beamA = el('img', 'i-beam'); beamA.src = 'assets/intro-rayos0-v27.webp'; beamA.alt = '';
    var beamB = el('img', 'i-beam'); beamB.src = 'assets/intro-rayos1-v27.webp'; beamB.alt = '';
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

  /* celular: "Comenzar" pone pantalla completa y fija el modo horizontal (los navegadores sólo lo permiten después de un toque).
     Donde el navegador no lo permite, como en iPhone, el álbum arranca igual */
  function wide() {
    var req = ROOT.requestFullscreen || ROOT.webkitRequestFullscreen, p;
    try { p = req && !(document.fullscreenElement || document.webkitFullscreenElement) ? req.call(ROOT, { navigationUI: 'hide' }) : null; } catch (e) {}
    p = Promise.resolve(p).then(function () { return screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : null; }).catch(function () {});
    return Promise.race([p, new Promise(function (r) { setTimeout(r, 1500); })]);
  }
  function gate() {
    if (!PHONE) return Promise.resolve();
    return new Promise(function (done) {
      function begin() { wide().then(function () { setTimeout(function () { fit(); ROOT.classList.remove('gate'); done(); }, 300); }); }
      $('#btn-start').addEventListener('click', begin);
      var help = $('#turn-help'); help.hidden = !((ROOT.requestFullscreen || ROOT.webkitRequestFullscreen) && screen.orientation && screen.orientation.lock);
      help.addEventListener('click', begin);
    });
  }

  /* arranque: pasa las imágenes a blob: (más livianas de clonar y decodificar) */
  function boot() {
    var names = Object.keys(window.IMGS);
    var jobs = names.map(function (n) {
      return fetch(window.IMGS[n]).then(function (r) { return r.blob(); }).then(function (b) { URLS[n] = URL.createObjectURL(b); }).catch(function () {});
    });
    Promise.all([Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 4000); })]), gate()]).then(function () {
      addEventListener('hashchange', route);
      var start = location.hash.replace(/^#\/?/, '') || 'intro';
      introPending = start === 'intro';
      route();
      setTimeout(function () { document.body.classList.add('ready'); }, 250);
    });
  }
  boot();
})();
