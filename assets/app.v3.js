(function () {
  'use strict';

  var W = 1440, H = 1024;
  var DATA = window.ALBUM;
  var PAGES = DATA.pages;
  var ORDER = PAGES.map(function (p) { return p.id; });
  var BY_ID = {};
  PAGES.forEach(function (p) { BY_ID[p.id] = p; });

  var $ = function (s) { return document.querySelector(s); };
  var scene = $('#scene'), stage = $('#stage'), pagesEl = $('#pages');
  /* La foto de la mesa (1632 × 913) es la escena. Las hojas blancas del álbum de la foto
     ocupan PAGE; el contenido de Figma (zona interior 88..1352 × 88..936 del frame 1440 × 1024)
     se escala para caer justo encima. */
  var SW = 1632, SH = 913;
  var PAGE = { x: 201, y: 155, w: 910, h: 654 };
  var BS = PAGE.w / 1264;
  var OX = PAGE.x - 88 * BS, OY = PAGE.y + (PAGE.h - 848 * BS) / 2 - 88 * BS;
  stage.style.transform = 'translate(' + OX + 'px,' + OY + 'px) scale(' + BS + ')';
  var sceneScale = 1;
  var promptEl = $('#prompt'), popEl = $('#pop'), toastEl = $('#toast');
  var scale = 1;

  /* ---------------- coleccionables ---------------- */
  var ITEMS = {};          // id -> { item, page, kind }
  PAGES.forEach(function (p) {
    (p.stickers || []).forEach(function (s) { ITEMS[s.id] = { item: s, page: p, kind: 'sticker' }; });
    (p.pins || []).forEach(function (pin) { if (!pin.opens) ITEMS[pin.id] = { item: pin, page: p, kind: 'pin' }; });
  });
  var TOTAL = Object.keys(ITEMS).length;

  function itemsOfTrack(tid) {
    return Object.keys(ITEMS).filter(function (id) { return ITEMS[id].page.track === tid; });
  }

  /* ---------------- progreso guardado ---------------- */
  var KEY = 'pr-recap-2026-album';
  var got = {};
  try { got = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { got = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(got)); } catch (e) {} }
  function has(id) { return !!got[id]; }
  function countGot(ids) { return ids.filter(has).length; }
  function trackDone(tid) { var ids = itemsOfTrack(tid); return ids.length > 0 && countGot(ids) === ids.length; }

  /* ---------------- escala del escenario ---------------- */
  function fit() {
    var vw = window.innerWidth, vh = window.innerHeight;
    sceneScale = Math.min(vw / SW, vh / SH);
    var x = (vw - SW * sceneScale) / 2, y = (vh - SH * sceneScale) / 2;
    scene.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + sceneScale + ')';
    scale = sceneScale * BS;
    var portrait = vh > vw * 1.15 && vw < 900;
    $('#rotate-hint').hidden = !portrait || sessionStorageGet('rot-ok');
  }
  function sessionStorageGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  window.addEventListener('resize', fit);
  $('#rotate-ok').addEventListener('click', function () { try { sessionStorage.setItem('rot-ok', '1'); } catch (e) {} $('#rotate-hint').hidden = true; });

  function toScene(el) {
    var r = el.getBoundingClientRect(), s = scene.getBoundingClientRect();
    return { x: (r.left - s.left) / sceneScale, y: (r.top - s.top) / sceneScale, w: r.width / sceneScale, h: r.height / sceneScale };
  }
  function stageToScene(x, y, w, h) { return { x: OX + x * BS, y: OY + y * BS, w: w * BS, h: h * BS }; }
  function toStage(el) {
    var r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return { x: (r.left - s.left) / scale, y: (r.top - s.top) / scale, w: r.width / scale, h: r.height / scale };
  }

  /* ---------------- helpers de DOM ---------------- */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function place(e, x, y, w, h) {
    e.style.left = x + 'px'; e.style.top = y + 'px';
    if (w != null) e.style.width = w + 'px';
    if (h != null) e.style.height = h + 'px';
    return e;
  }
  function cropBg(e, src, x, y, k) {
    k = k || 1;
    e.style.backgroundImage = 'url("' + src + '")';
    e.style.backgroundSize = (W * k) + 'px ' + (H * k) + 'px';
    e.style.backgroundPosition = (-x * k) + 'px ' + (-y * k) + 'px';
  }

  var PLANE = '<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M60 26.5c0-2.2-2-3.9-4.2-3.5L40 26 24.6 6.6A3 3 0 0 0 22.2 5.5h-3.4l7.5 21.9-13.5 2.4-5.3-6.6H4l3.1 10.7L4 44.6h3.5l5.3-6.6 13.5 2.4-7.5 21.9h3.4c.9 0 1.8-.4 2.4-1.1L40 41.8l15.8 3c2.2.4 4.2-1.3 4.2-3.5Z" transform="rotate(-30 32 32)"/></svg>';
  var STADIUM = '<svg viewBox="0 0 100 60" aria-hidden="true"><ellipse cx="50" cy="38" rx="46" ry="18" fill="none" stroke="currentColor" stroke-width="5"/><ellipse cx="50" cy="38" rx="30" ry="10" fill="currentColor" opacity=".35"/><path d="M8 34V22M92 34V22M30 22V10M70 22V10M50 20V6" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';

  function makerSticker(kind, item) {
    if (kind === 'pin') {
      return '<div class="mk"><div class="mk-img">' + PLANE + '<span class="stripe"></span><span class="mk-city">' + item.city + '</span></div>' +
        '<div class="mk-foot"><span class="mk-n">GEO</span><span class="mk-name">Envíos aéreos · ' + item.city + '</span></div></div>';
    }
    // Efecto MeLi (Monumental)
    return '<div class="mk"><div class="mk-img" style="background:linear-gradient(160deg,#2D3277,#1c2058)">' + STADIUM +
      '<span class="mk-city" style="font-size:44px;color:#FFE600;bottom:auto;top:12px">1%</span>' +
      '<span class="mk-city" style="font-size:13px;bottom:12px">Estadio Monumental</span></div>' +
      '<div class="mk-foot"><span class="mk-n">' + item.n + '</span><span class="mk-name">' + item.name + '</span></div></div>';
  }

  /* ---------------- render de páginas ---------------- */
  var current = null, currentEl = null;

  function render(id, dir) {
    var p = BY_ID[id] || BY_ID.indice;
    closePop();
    var pg = el('div', 'page enter' + (dir < 0 ? ' back' : ''));
    pg.dataset.page = p.id;

    if (p.kind === 'figma') buildFigma(pg, p);
    else if (p.kind === 'indice') buildIndice(pg, p);
    else if (p.kind === 'html') buildEfecto(pg, p);
    else if (p.kind === 'cierre') buildCierre(pg, p);

    if (currentEl) {
      var old = currentEl;
      old.classList.remove('enter', 'back');
      old.classList.add('leave');
      if (dir < 0) old.classList.add('back');
      setTimeout(function () { old.remove(); }, 360);
    }
    pagesEl.appendChild(pg);
    currentEl = pg;
    current = p;
    updateNav();
    document.title = (p.id === 'indice' ? 'PR Recap 2026' : p.title + ' · PR Recap 2026') + ' · Álbum de figuritas';
  }

  function buildFigma(pg, p) {
    var img = el('img', 'bg');
    img.src = p.B || p.A; img.alt = ''; img.decoding = 'async';
    pg.appendChild(img);
    // precarga de la versión con figuritas
    var pre = new Image(); pre.src = p.A;

    (p.stickers || []).forEach(function (s) { pg.appendChild(makeSlot(p, s)); });
    (p.pins || []).forEach(function (pin) { pg.appendChild(makePin(p, pin)); });

    if (p.hint) {
      var allGot = p.stickers.every(function (s) { return has(s.id); });
      if (!allGot) {
        var hb = el('button', 'hint-bubble', '<span class="dot"></span>' + p.hint);
        hb.type = 'button';
        hb.style.top = '254px';
        hb.addEventListener('click', function () { hb.remove(); flashPins(pg); });
        pg.appendChild(hb);
        pg._hint = hb;
      }
    }
  }

  function flashPins(pg) {
    pg.querySelectorAll('.pin').forEach(function (pin) {
      pin.classList.add('show-label');
      setTimeout(function () { pin.classList.remove('show-label'); }, 2200);
    });
  }

  function makeSlot(p, s) {
    var r = s.rect;
    var b = el('button', 'slot');
    b.type = 'button';
    b.dataset.id = s.id;
    place(b, r[0], r[1], r[2], r[3]);
    paintSlot(b, p, s, false);
    b.addEventListener('click', function () {
      if (has(s.id)) openPop(s, b);
      else openPrompt([s.id]);
    });
    return b;
  }

  function paintSlot(b, p, s, just) {
    var r = s.rect;
    b.innerHTML = '';
    b.className = 'slot';
    b.style.backgroundImage = '';
    if (has(s.id)) {
      b.classList.add('filled');
      if (s.html) { place(b, r[0], r[1], r[2], r[3]); b.innerHTML = makerSticker('html', s); }
      else { var q = padR(r); place(b, q[0], q[1], q[2], q[3]); cropBg(b, p.A, q[0], q[1]); }
      if (just) b.classList.add('just');
      b.setAttribute('aria-label', 'Figurita ' + s.name + ': ver datos');
    } else {
      b.classList.add('empty');
      place(b, r[0], r[1], r[2], r[3]);
      if (r[2] * r[3] > 60000 || r[3] < 140) b.classList.add('soft');
      var wide = r[3] < 140;
      if (wide) b.classList.add('wide');
      b.innerHTML = (s.slotLabel ? '' : '<span class="slot-n">' + s.n + '</span>') +
        '<span class="slot-name">' + (s.slotLabel ? 'Figurita · ' + s.slotLabel : s.name) + '</span>' +
        '<span class="slot-cta">Pegar figurita</span>';
      b.setAttribute('aria-label', 'Hueco de la figurita ' + s.name + ': pegarla');
    }
  }

  function makePin(p, pin) {
    var b = el('button', 'pin label-' + (pin.label || 'right'));
    b.type = 'button';
    b.dataset.id = pin.id;
    place(b, pin.x, pin.y);
    b.innerHTML = '<span class="pin-label">' + pin.city + '</span>';
    b.setAttribute('aria-label', 'Geolocalizador ' + pin.city);
    paintPin(b, pin);
    b.addEventListener('click', function () {
      if (currentEl && currentEl._hint) { currentEl._hint.remove(); currentEl._hint = null; }
      if (pin.opens) {
        var missing = pin.opens.filter(function (id) { return !has(id); });
        if (missing.length) openPrompt(missing, pin);
        else openPop(ITEMS[pin.opens[0]].item, slotEl(pin.opens[0]) || b);
      } else {
        if (has(pin.id)) openPop(pin, b);
        else openPrompt([pin.id]);
      }
    });
    return b;
  }

  function paintPin(b, pin) {
    var done = pin.opens ? pin.opens.every(has) : has(pin.id);
    b.classList.toggle('done', done);
  }

  var PAD = 10;
  function padR(r) { return [r[0] - PAD, r[1] - PAD, r[2] + PAD * 2, r[3] + PAD * 2]; }

  function slotEl(id) { return currentEl && currentEl.querySelector('.slot[data-id="' + id + '"]'); }
  function pinEl(id) { return currentEl && currentEl.querySelector('.pin[data-id="' + id + '"]'); }

  /* ---------- índice: una figurita por track ---------- */
  var INDEX_SLOTS = [[144, 696], [314, 696], [484, 696], [776, 696], [946, 696]];
  function buildIndice(pg, p) {
    var img = el('img', 'bg'); img.src = p.img; img.alt = ''; pg.appendChild(img);
    DATA.tracks.forEach(function (t, i) {
      var ids = itemsOfTrack(t.id), n = countGot(ids), done = n === ids.length;
      var b = el('button', 'tbadge' + (done ? ' done' : ''));
      b.type = 'button';
      b.style.position = 'absolute';
      place(b, INDEX_SLOTS[i][0], INDEX_SLOTS[i][1], 150, 200);
      b.innerHTML = '<span class="n">' + t.n + '</span><span><span class="t">' + t.name + '</span><br><span class="c">' +
        (done ? '¡Completo!' : n + ' / ' + ids.length + ' figuritas') + '</span></span>';
      b.setAttribute('aria-label', t.name + ', ' + n + ' de ' + ids.length + ' figuritas. Abrir track');
      b.addEventListener('click', function () { go(t.first); });
      pg.appendChild(b);
    });
  }

  /* ---------- Efecto MeLi (página armada en HTML) ---------- */
  function shell(pg) {
    pg.appendChild(el('div', 'shell', '<div class="cover"></div><div class="sheet l"></div><div class="sheet r"></div><div class="spine"></div>'));
  }
  function abs(pg, cls, html, x, y, w) {
    var e = el('div', cls, html); e.style.position = 'absolute'; place(e, x, y, w); pg.appendChild(e); return e;
  }
  function buildEfecto(pg, p) {
    shell(pg);
    abs(pg, 'h-kicker', 'Track 01 / 05 · Corporativo', 144, 132);
    var t = abs(pg, 'h-title', 'Efecto MeLi', 144, 160); t.style.fontSize = '72px';
    abs(pg, 'h-text', 'La conversación sobre el impacto del ecosistema también llegó a todo el país.', 144, 258, 470);
    var c1 = abs(pg, 'statcard', '<span class="pill">Conversación</span><div class="num">1.351</div><div class="lbl">menciones orgánicas</div>', 430, 560, 234);
    var c2 = abs(pg, 'statcard', '<span class="pill">Sentiment</span><div class="num">97%</div><div class="lbl">positivo</div>', 430, 706, 234);
    c1.style.height = c2.style.height = '120px';
    abs(pg, 'h-kicker', 'El dato clave', 776, 132);
    var big = abs(pg, 'h-title', 'US$5.400 M', 776, 160); big.style.fontSize = '76px';
    abs(pg, 'h-text', 'generó el ecosistema de Mercado Libre en 2025', 776, 250, 520);
    var a = abs(pg, 'statcard', '<span class="pill">PBI</span><div class="num">1%</div><div class="lbl">del PBI argentino</div>', 776, 352, 244);
    var b = abs(pg, 'statcard', '<span class="pill">Empleo</span><div class="num">126.500</div><div class="lbl">puestos de trabajo</div>', 1040, 352, 256);
    a.style.height = b.style.height = '140px';
    abs(pg, 'statcard', '<span class="pill">Voceros</span><div class="lbl" style="font-size:17px"><b style="color:#2D3277">Marcos Galperin</b> lo amplificó con 11 publicaciones y citas, y <b style="color:#2D3277">21 voceros</b> generaron más de 5.700 interacciones en LinkedIn.</div>', 776, 540, 520);
    abs(pg, 'statband', '<div class="small">EN REDES</div><div class="big">9,5 M</div><div class="lbl">visualizaciones orgánicas en X y 6,04 M de impresiones</div>', 720, 742);
    (p.stickers || []).forEach(function (s) { pg.appendChild(makeSlot(p, s)); });
  }

  /* ---------- Cierre ---------- */
  function buildCierre(pg) {
    shell(pg);
    var n = countGot(Object.keys(ITEMS)), complete = n === TOTAL;
    abs(pg, 'h-kicker', 'PR Recap 2026', 144, 132);
    var t = abs(pg, 'h-title', complete ? '¡Álbum<br>completo!' : 'Tu álbum', 144, 160); t.style.fontSize = '76px';
    abs(pg, 'h-text', 'Fue un año desafiante y de grandes hitos; de esos en los que no te regalan ni una figurita.', 144, complete ? 350 : 270, 480);
    var q = abs(pg, 'h-title', 'Estar en la conversación regional, están muchos. Liderarla, muy pocos.', 144, complete ? 470 : 390, 480);
    q.style.fontSize = '34px'; q.style.lineHeight = '1.15';
    abs(pg, 'h-text', 'Mercado Libre y Mercado Pago siguen construyendo reputación y consolidando su lugar entre las compañías más influyentes de América Latina.', 144, complete ? 640 : 560, 480);

    var row = abs(pg, '', '', 144, 828); row.style.display = 'flex'; row.style.gap = '12px';
    var bi = el('button', 'nav-btn primary', 'Volver al índice'); bi.type = 'button';
    bi.addEventListener('click', function () { go('indice'); });
    var br = el('button', 'nav-btn ghost', 'Empezar de nuevo'); br.type = 'button';
    br.style.boxShadow = 'inset 0 0 0 2px #E3E3E3';
    var armed = false;
    br.addEventListener('click', function () {
      if (!armed) { armed = true; br.textContent = '¿Seguro? Tocá de nuevo'; setTimeout(function () { armed = false; br.textContent = 'Empezar de nuevo'; }, 3000); return; }
      got = {}; save(); go('indice'); toast('Álbum reiniciado');
    });
    row.appendChild(bi); row.appendChild(br);

    abs(pg, 'h-kicker', complete ? 'Todas las figuritas' : 'Te faltan ' + (TOTAL - n) + ' figuritas', 776, 132);
    var tt = abs(pg, 'h-title', n + ' / ' + TOTAL, 776, 160); tt.style.fontSize = '76px';
    abs(pg, 'h-text', 'figuritas pegadas en el álbum', 776, 250, 520);
    var grid = abs(pg, 'trackbadges', '', 776, 330);
    DATA.tracks.forEach(function (tr) {
      var ids = itemsOfTrack(tr.id), k = countGot(ids), d = k === ids.length;
      var b = el('button', 'tbadge' + (d ? ' done' : ''), '<span class="n">' + tr.n + '</span><span><span class="t">' + tr.name + '</span><br><span class="c">' + (d ? '¡Completo!' : k + ' / ' + ids.length) + '</span></span>');
      b.type = 'button';
      b.addEventListener('click', function () { go(tr.first); });
      grid.appendChild(b);
    });
    if (complete) setTimeout(function () { confetti(140); }, 400);
  }

  /* ---------------- "Poné la figurita" ---------------- */
  var pending = null;
  function openPrompt(ids, fromPin) {
    closePop();
    pending = ids.slice();
    var wrap = $('#prompt-stickers');
    wrap.innerHTML = '';
    var maxH = ids.length > 1 ? 150 : 230, maxW = ids.length > 1 ? 230 : 440;
    ids.forEach(function (id) {
      var it = ITEMS[id], s = it.item, d = el('div', 'prompt-sticker');
      d.dataset.id = id;
      if (it.kind === 'pin') {
        d.style.width = '160px'; d.style.height = '214px';
        d.innerHTML = makerSticker('pin', s);
      } else if (s.html) {
        d.style.width = '175px'; d.style.height = '229px';
        d.innerHTML = makerSticker('html', s);
      } else {
        var r = padR(s.rect), k = Math.min(maxH / r[3], maxW / r[2], 1.4);
        d.style.boxShadow = 'none'; d.style.filter = 'drop-shadow(0 16px 22px rgba(0,0,0,.25))';
        d.style.width = r[2] * k + 'px'; d.style.height = r[3] * k + 'px';
        cropBg(d, it.page.A, r[0], r[1], k);
      }
      wrap.appendChild(d);
    });
    var first = ITEMS[ids[0]];
    var nm = ids.length > 1 ? ids.length + ' figuritas nuevas' : '¡Figurita nueva!';
    $('#prompt-kicker').textContent = nm;
    $('#prompt-title').textContent = ids.length > 1 ? 'Poné las figuritas' : 'Poné la figurita';
    var where = fromPin ? fromPin.city : (first.kind === 'pin' ? first.item.city : first.item.name);
    $('#prompt-text').textContent = first.kind === 'pin' || fromPin
      ? 'Pegala en ' + where + ' para ver los datos de este punto del mapa.'
      : 'Pegá “' + where + '” en su lugar del álbum para ver los datos.';
    promptEl.hidden = false;
    $('#prompt-ok').focus();
  }

  function closePrompt() { promptEl.hidden = true; pending = null; }
  $('#prompt-cancel').addEventListener('click', closePrompt);
  promptEl.addEventListener('click', function (e) { if (e.target === promptEl) closePrompt(); });

  $('#prompt-ok').addEventListener('click', function () {
    if (!pending) return;
    var ids = pending; pending = null;
    var flights = ids.map(function (id, i) {
      var src = $('#prompt-stickers .prompt-sticker[data-id="' + id + '"]');
      return new Promise(function (res) { setTimeout(function () { fly(id, src).then(res); }, i * 160); });
    });
    setTimeout(function () { promptEl.hidden = true; }, 40);
    Promise.all(flights).then(function () { afterPaste(ids); });
  });

  function fly(id, srcEl) {
    var it = ITEMS[id], s = it.item;
    var from = toScene(srcEl);
    var target, f = el('div', 'flyer');
    if (it.kind === 'pin') {
      var pe = pinEl(id);
      var pr = pe ? toScene(pe) : { x: 650, y: 450, w: 40, h: 40 };
      var tw = 160 * BS, th = 214 * BS;
      target = { x: pr.x + pr.w / 2 - tw / 2, y: pr.y + pr.h / 2 - th / 2, w: tw, h: th, shrink: true };
      f.innerHTML = makerSticker('pin', s);
      f.style.width = '160px'; f.style.height = '214px';
    } else {
      var r = s.html ? s.rect : padR(s.rect);
      target = stageToScene(r[0], r[1], r[2], r[3]);
      if (s.html) { f.innerHTML = makerSticker('html', s); f.style.width = r[2] + 'px'; f.style.height = r[3] + 'px'; }
      else { cropBg(f, it.page.A, r[0], r[1], BS); f.style.boxShadow = 'none'; f.style.width = target.w + 'px'; f.style.height = target.h + 'px'; }
    }
    // los stickers HTML se dibujan a tamaño 1440 y se escalan
    var inner = (it.kind === 'pin' || s.html) ? BS : 1;
    place(f, target.x, target.y);
    f.style.transformOrigin = '0 0';
    scene.appendChild(f);
    srcEl.style.visibility = 'hidden';
    var k = from.w / target.w;
    var sc = function (v) { return 'scale(' + (v * inner) + ')'; };
    var start = 'translate(' + (from.x - target.x) + 'px,' + (from.y - target.y) + 'px) ' + sc(k) + ' rotate(-3deg)';
    var mid = 'translate(' + ((from.x - target.x) * 0.4) + 'px,' + ((from.y - target.y) * 0.4 - 50) + 'px) ' + sc((k + 1) / 2 * 1.08) + ' rotate(4deg)';
    var end = target.shrink ? 'translate(' + (target.w * 0.45) + 'px,' + (target.h * 0.45) + 'px) ' + sc(.1) : 'translate(0,0) ' + sc(1) + ' rotate(0)';
    return new Promise(function (res) {
      var anim = f.animate ? f.animate([{ transform: start }, { transform: mid, offset: .55 }, { transform: end, opacity: target.shrink ? 0 : 1 }],
        { duration: 720, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' }) : null;
      var done = function () {
        got[id] = Date.now(); save();
        var p = it.page;
        if (it.kind === 'sticker') { var se = slotEl(id); if (se) paintSlot(se, p, s, true); }
        if (currentEl) currentEl.querySelectorAll('.pin').forEach(function (pb) {
          var pd = (p.pins || []).filter(function (x) { return x.id === pb.dataset.id; })[0];
          if (pd) paintPin(pb, pd);
        });
        setTimeout(function () { f.remove(); }, target.shrink ? 0 : 60);
        res();
      };
      if (anim) anim.onfinish = done; else setTimeout(done, 10);
    });
  }

  function afterPaste(ids) {
    updateNav();
    var it = ITEMS[ids[0]];
    var anchor = it.kind === 'pin' ? pinEl(ids[0]) : slotEl(ids[0]);
    setTimeout(function () { if (anchor) openPop(it.item, anchor); }, 380);

    var tid = it.page.track;
    if (tid && trackDone(tid)) {
      var t = DATA.tracks.filter(function (x) { return x.id === tid; })[0];
      var all = countGot(Object.keys(ITEMS)) === TOTAL;
      setTimeout(function () {
        confetti(all ? 160 : 90);
        toast(all ? '¡Completaste el <b>álbum</b>!' : '¡Completaste el <b>' + t.name + '</b>! Su figurita ya está en el índice');
      }, 500);
    }
  }

  /* ---------------- pop-up de datos ---------------- */
  var popAnchor = null;
  function openPop(item, anchorEl) {
    var pop = item.pop || {};
    $('#pop-tag').textContent = pop.tag || item.name || item.city || '';
    $('#pop-big').textContent = pop.big || pop.title || '';
    $('#pop-biglabel').textContent = pop.bigLabel || '';
    var ul = $('#pop-list'); ul.innerHTML = '';
    (pop.items || []).forEach(function (t) { ul.appendChild(el('li', null, t)); });
    popEl.hidden = false;
    popEl.style.animation = 'none'; void popEl.offsetWidth; popEl.style.animation = '';
    var a = toScene(anchorEl), pw = 380, ph = popEl.offsetHeight, gap = 18;
    var x = a.x + a.w + gap, side = 'left';
    if (x + pw > SW - 24) { x = a.x - pw - gap; side = 'right'; }
    if (x < 24) { x = Math.max(24, Math.min(SW - pw - 24, a.x + a.w / 2 - pw / 2)); }
    var y = Math.max(20, Math.min(SH - 20 - ph, a.y + a.h / 2 - ph / 2));
    place(popEl, x, y);
    popEl.style.setProperty('--ox', side === 'left' ? '0%' : '100%');
    popEl.style.setProperty('--oy', Math.max(0, Math.min(100, ((a.y + a.h / 2 - y) / ph) * 100)) + '%');
    popAnchor = anchorEl;
    $('#pop-close').focus({ preventScroll: true });
  }
  function closePop() { popEl.hidden = true; if (popAnchor && document.contains(popAnchor)) popAnchor.focus({ preventScroll: true }); popAnchor = null; }
  $('#pop-close').addEventListener('click', closePop);
  pagesEl.addEventListener('click', function (e) {
    if (!popEl.hidden && !e.target.closest('.slot,.pin')) closePop();
  });

  /* ---------------- toast y confetti ---------------- */
  var toastT = null;
  function toast(html) {
    toastEl.innerHTML = html; toastEl.hidden = false;
    toastEl.style.animation = 'none'; void toastEl.offsetWidth; toastEl.style.animation = '';
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, 3800);
  }
  function confetti(n) {
    var c = el('div', 'confetti'), cols = ['#FFE600', '#2D3277', '#3483FA', '#FFFFFF', '#FFE600'];
    for (var i = 0; i < n; i++) {
      var p = el('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.background = cols[i % cols.length];
      p.style.setProperty('--dx', (Math.random() * 200 - 100) + 'px');
      p.style.setProperty('--r', (Math.random() * 900 - 450) + 'deg');
      p.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
      p.style.animationDelay = (Math.random() * .5) + 's';
      c.appendChild(p);
    }
    scene.appendChild(c);
    setTimeout(function () { c.remove(); }, 4000);
  }

  /* ---------------- navegación ---------------- */
  function updateNav() {
    var i = ORDER.indexOf(current.id);
    $('#btn-prev').disabled = i <= 0;
    $('#btn-next').disabled = i >= ORDER.length - 1;
    var nxt = BY_ID[ORDER[i + 1]];
    $('#btn-next-label').textContent = current.id === 'indice' ? 'Empezar' : (nxt ? (nxt.id === 'cierre' ? 'Cierre' : 'Siguiente') : 'Siguiente');
    $('#btn-indice').disabled = current.id === 'indice';
    $('#nav-title').textContent = current.title;
    var n = countGot(Object.keys(ITEMS));
    $('#nav-count').textContent = n + ' / ' + TOTAL + ' figuritas';
    $('#nav-bar').style.width = (n / TOTAL * 100) + '%';
  }

  function go(id) { if (location.hash !== '#/' + id) location.hash = '#/' + id; }
  function step(d) {
    var i = ORDER.indexOf(current.id) + d;
    if (i >= 0 && i < ORDER.length) go(ORDER[i]);
  }
  $('#btn-prev').addEventListener('click', function () { step(-1); });
  $('#btn-next').addEventListener('click', function () { step(1); });
  $('#btn-indice').addEventListener('click', function () { go('indice'); });

  function route() {
    var id = (location.hash.replace(/^#\/?/, '') || 'indice');
    if (!BY_ID[id]) id = 'indice';
    if (current && current.id === id) return;
    var dir = current ? (ORDER.indexOf(id) < ORDER.indexOf(current.id) ? -1 : 1) : 1;
    closePrompt();
    render(id, dir);
  }
  window.addEventListener('hashchange', route);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!promptEl.hidden) closePrompt(); else closePop(); return; }
    if (!promptEl.hidden) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });

  // swipe en pantallas táctiles
  var sx = null, sy = null;
  document.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (sx == null || !promptEl.hidden) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    sx = sy = null;
  }, { passive: true });

  fit();
  route();
})();
