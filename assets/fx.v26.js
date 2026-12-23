/* Papel en 3D (WebGL2): cada hoja o figurita es una malla que se curva como papel real,
   con luz por ángulo, brillo satinado y una sombra que se ablanda según la altura. */
(function () {
  'use strict';
  var NX = 56, NY = 26, NV = (NX + 1) * (NY + 1);
  var now = function () { return window.__now ? window.__now() : performance.now(); };
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ss(a, b, x) { var t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  var VS = '#version 300 es\nin vec3 p; in vec3 n; in vec2 uv; uniform vec4 cam; uniform vec2 size; out vec3 vn; out vec2 vuv; out vec3 vp;' +
    'void main(){ vn=n; vuv=uv; vp=p; float w=1.0-p.z/cam.z; gl_Position=vec4((p.x-cam.x)*2.0/size.x, -(p.y-cam.y)*2.0/size.y, -p.z/6000.0*w, w); }';
  var FS = '#version 300 es\nprecision highp float; in vec3 vn; in vec2 vuv; in vec3 vp; out vec4 o;' +
    'uniform sampler2D A; uniform sampler2D B; uniform float mir; uniform float gloss; uniform float fade; uniform float cut; uniform vec4 cam; uniform float solid; uniform float amb; uniform vec3 tone;' +
    'const vec3 L=vec3(-0.300,-0.395,0.868);' +
    'void main(){ bool f = gl_FrontFacing != (mir>0.5); vec3 n=normalize(vn); if(!f) n=-n;' +
    ' vec2 a=mir>0.5?vec2(1.0-vuv.x,vuv.y):vuv; vec2 b=mir>0.5?vuv:vec2(1.0-vuv.x,vuv.y);' +
    ' vec4 c = f ? texture(A,a) : texture(B,b);' +
    ' if(solid>0.5) c=vec4(tone,1.0);' +
    ' float h=smoothstep(1.0,26.0,vp.z); if(cut>0.5){ float k=c.a>0.93?1.0:mix(1.0,smoothstep(0.55,0.95,c.a),h); c*=k; }' +
    ' float d=max(dot(n,L),0.0)/L.z; float sh=clamp(amb+(1.0-amb)*d,amb*0.72,1.05);' +
    ' vec3 V=normalize(vec3(cam.xy-vp.xy,cam.z-vp.z)); vec3 H=normalize(L+V); vec3 H0=normalize(L+vec3(0.0,0.0,1.0));' +
    ' float s=pow(max(dot(n,H),0.0),42.0)-pow(max(H0.z,0.0),42.0); s=max(s,0.0)*gloss*h;' +
    ' vec3 warm=mix(vec3(1.0,0.985,0.95),vec3(1.0),clamp(sh,0.0,1.0));' +
    ' vec3 r=c.rgb*sh*warm + vec3(1.0,0.98,0.93)*s*c.a; o=vec4(min(r,vec3(c.a)),c.a)*fade; }';
  var VG = '#version 300 es\nin vec2 q; uniform vec4 cam; uniform vec2 size; out vec2 t; void main(){ t=q; gl_Position=vec4(q.x*2.0-1.0,1.0-q.y*2.0,0.0,1.0); }';
  var FG = '#version 300 es\nprecision highp float; in vec2 t; uniform sampler2D S; uniform vec2 cells; out vec4 o;' +
    // bicúbica suave: la sombra no muestra la grilla
    'float g(vec2 u){ vec2 x=u*cells-0.5; vec2 i=floor(x); vec2 f=x-i; vec2 w0=(1.0-f)*(1.0-f)*(1.0-f)/6.0; vec2 w1=(4.0-6.0*f*f+3.0*f*f*f)/6.0; vec2 w3=f*f*f/6.0; vec2 w2=1.0-w0-w1-w3;' +
    ' vec2 a=w0+w1; vec2 b=w2+w3; vec2 p0=(i-0.5+w1/a+0.0)/cells; vec2 p1=(i+1.5+w3/b)/cells;' +
    ' return (texture(S,vec2(p0.x,p0.y)).r*a.x+texture(S,vec2(p1.x,p0.y)).r*b.x)*a.y+(texture(S,vec2(p0.x,p1.y)).r*a.x+texture(S,vec2(p1.x,p1.y)).r*b.x)*b.y; }' +
    'void main(){ float s=g(t); o=vec4(vec3(0.115,0.07,0.03)*s,s); }';

  var GRID_UV = new Float32Array(NV * 2), GRID_I = new Uint16Array(NX * NY * 6);
  (function () {
    var k = 0, i, j;
    for (j = 0; j <= NY; j++) for (i = 0; i <= NX; i++) { GRID_UV[k++] = i / NX; GRID_UV[k++] = j / NY; }
    k = 0;
    for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
      var a = j * (NX + 1) + i, b = a + NX + 1;
      GRID_I[k++] = a; GRID_I[k++] = b; GRID_I[k++] = a + 1; GRID_I[k++] = a + 1; GRID_I[k++] = b; GRID_I[k++] = b + 1;
    }
  })();

  /* o: { x, y, w, h (área lógica del canvas), D (altura de cámara), cell, scale(), cls } */
  function Stage(parent, o) {
    var cv = document.createElement('canvas'); cv.className = 'fx ' + (o.cls || '');
    var gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    cv.style.cssText = 'position:absolute;pointer-events:none;display:none;left:' + o.x + 'px;top:' + o.y + 'px;width:' + o.w + 'px;height:' + o.h + 'px';
    parent.appendChild(cv);
    function prog(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
        var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h);
      });
      gl.bindAttribLocation(p, 0, v === VG ? 'q' : 'p'); gl.bindAttribLocation(p, 1, 'n'); gl.bindAttribLocation(p, 2, 'uv');
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p: p, u: u };
    }
    var P, G;
    try { P = prog(VS, FS); G = prog(VG, FG); } catch (e) { if (window.console) console.warn(e); cv.remove(); return null; }
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    var bp = gl.createBuffer(), bn = gl.createBuffer(), bu = gl.createBuffer(), bi = gl.createBuffer(), bq = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bu); gl.bufferData(gl.ARRAY_BUFFER, GRID_UV, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bq); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, GRID_I, gl.STATIC_DRAW);
    var C = o.cell || 12, cw = Math.ceil(o.w / C), ch = Math.ceil(o.h / C), S = new Float32Array(cw * ch), S8 = new Uint8Array(cw * ch);
    var st = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, st);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D, a[0], a[1]); });
    var cx = o.cx === undefined ? o.x + o.w / 2 : o.cx, cy = o.cy === undefined ? o.y + o.h / 2 : o.cy;
    var cam = [cx, cy, o.D || 3200], list = [], raf = 0, lost = false;
    // la cámara va siempre al centro del canvas
    cam[0] = o.x + o.w / 2; cam[1] = o.y + o.h / 2;
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; list.slice().forEach(function (s) { end(s); }); list = []; cv.style.display = 'none'; });

    function tex(src) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    }
    function fit() {
      var k = cl(o.scale() * (window.devicePixelRatio || 1), .5, o.max || 1.75), w = Math.round(o.w * k), h = Math.round(o.h * k);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h);
    }
    function normals(s) {
      var p = s.pos, n = s.nor, W = NX + 1, m = s.mir ? -1 : 1, k = 0;
      for (var j = 0; j <= NY; j++) for (var i = 0; i <= NX; i++) {
        var c = j * W + i, l = (i ? c - 1 : c) * 3, r = (i < NX ? c + 1 : c) * 3, t = (j ? c - W : c) * 3, b = (j < NY ? c + W : c) * 3;
        var ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], bx = p[b] - p[t], by = p[b + 1] - p[t + 1], bz = p[b + 2] - p[t + 2];
        var x = (ay * bz - az * by) * m, y = (az * bx - ax * bz) * m, z = (ax * by - ay * bx) * m, q = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
        n[k++] = x * q; n[k++] = y * q; n[k++] = z * q;
      }
    }
    /* sombra: cada pedacito de papel proyecta sobre la mesa; cuanto más alto, más corrida y más blanda */
    function splat(s) {
      var p = s.pos, n = s.nor, W = NX + 1, st0 = s.shadow === undefined ? .5 : s.shadow; if (!st0) return;
      var step = o.lite ? 4 : 2, cellA = (s.w * s.h) / ((NX / step) * (NY / step)), mx = s.w / NX * step * .62 / C, my = s.h / NY * step * .62 / C;
      for (var j = 1; j < NY; j += step) for (var i = 1; i < NX; i += step) {
        var c = (j * W + i) * 3, z = p[c + 2]; if (z < 1.5) continue;
        var nz = Math.abs(n[c + 2] - .34 * n[c] - .42 * n[c + 1]); // área proyectada en la dirección de la luz
        var gx = (p[c] + z * .30 - o.x) / C, gy = (p[c + 1] + z * .36 - o.y) / C;
        var sig = Math.max(.75, (3 + z * .13) / C), sx = Math.max(sig, mx), sy = Math.max(sig, my), I = st0 * ss(1.5, 16, z) * Math.exp(-z / 620) * cellA * Math.max(.08, nz) / (C * C);
        var R = Math.min(14, Math.ceil(sx * 2.4)), Ry = Math.min(14, Math.ceil(sy * 2.4)), x0 = Math.max(0, Math.floor(gx - R)), x1 = Math.min(cw - 1, Math.ceil(gx + R)), y0 = Math.max(0, Math.floor(gy - Ry)), y1 = Math.min(ch - 1, Math.ceil(gy + Ry));
        var q = 1 / (2 * sx * sx), qy = 1 / (2 * sy * sy), a = I / (2 * Math.PI * sx * sy);
        for (var y = y0; y <= y1; y++) { var dy = y + .5 - gy, ey = a * Math.exp(-dy * dy * qy), ro = y * cw; for (var x = x0; x <= x1; x++) { var dx = x + .5 - gx; S[ro + x] += ey * Math.exp(-dx * dx * q); } }
      }
    }
    function drawSheet(s) {
      gl.uniform1f(P.u.mir, s.mir ? 1 : 0); gl.uniform1f(P.u.gloss, s.gloss || 0); gl.uniform1f(P.u.fade, s.fade === undefined ? 1 : s.fade); gl.uniform1f(P.u.cut, s.cut ? 1 : 0); gl.uniform1f(P.u.amb, s.amb || .60);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tA); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.tB || s.tA);
      gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, s.pos, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, s.nor, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bu); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi);
      gl.uniform1f(P.u.solid, 0); gl.drawElements(gl.TRIANGLES, GRID_I.length, gl.UNSIGNED_SHORT, 0);
      if (s.thick) edge(s);
    }
    /* canto de la tapa dura */
    var EP = new Float32Array(6 * 3 * (NX * 2 + NY)), EN = new Float32Array(EP.length), EU = new Float32Array(6 * 2 * (NX * 2 + NY));
    function edge(s) {
      var W = NX + 1, k = 0, p = s.pos, n = s.nor, t = s.thick, m = s.mir ? -1 : 1;
      function quad(a, b, ox, oy) {
        a *= 3; b *= 3; var A = [p[a], p[a + 1], p[a + 2]], B = [p[b], p[b + 1], p[b + 2]], A2 = [A[0] - n[a] * t, A[1] - n[a + 1] * t, A[2] - n[a + 2] * t], B2 = [B[0] - n[b] * t, B[1] - n[b + 1] * t, B[2] - n[b + 2] * t];
        [A, B, A2, A2, B, B2].forEach(function (v) { EP[k] = v[0]; EN[k++] = ox; EP[k] = v[1]; EN[k++] = oy; EP[k] = v[2]; EN[k++] = .75; });
      }
      for (var j = 0; j < NY; j++) quad(j * W + NX, (j + 1) * W + NX, .5 * m, 0);
      for (var i = 0; i < NX; i++) { quad(i, i + 1, 0, -.5); quad(NY * W + i, NY * W + i + 1, 0, .5); }
      gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, EP, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, EN, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(2); gl.vertexAttrib2f(2, 0, 0);
      gl.uniform1f(P.u.solid, 1); gl.uniform3fv(P.u.tone, s.tone || [.86, .68, .02]); gl.drawArrays(gl.TRIANGLES, 0, k / 3);
    }
    function end(s) { if (s.done) return; s.done = true; if (s.onEnd) s.onEnd(); }
    function kill(s) { gl.deleteTexture(s.tA); if (s.tB) gl.deleteTexture(s.tB); }
    function frame() {
      raf = 0; if (lost) return;
      var t = now(), i, s; fit();
      gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
      S.fill(0); var any = false;
      for (i = 0; i < list.length; i++) {
        s = list[i]; s.k = cl((t - s.t0) / s.dur, 0, 1);
        s.live = t >= s.t0 || s.early; if (!s.live) continue;
        s.fill(s.k, s.pos, s, t); normals(s);
        s.moving = s.k > 0 && s.k < 1 || s.always; if (s.moving) { splat(s); any = true; }
      }
      function pass(mov) {
        gl.useProgram(P.p); gl.uniform4f(P.u.cam, cam[0], cam[1], cam[2], 0); gl.uniform2f(P.u.size, o.w, o.h); gl.uniform1i(P.u.A, 0); gl.uniform1i(P.u.B, 1);
        gl.enable(gl.DEPTH_TEST); list.forEach(function (s) { if (s.live && !!s.moving === mov && !s.gone) drawSheet(s); });
      }
      pass(false);
      if (any) {
        for (i = 0; i < S.length; i++) S8[i] = Math.min(150, (1 - Math.exp(-S[i] * 1.15)) * 255);
        gl.disable(gl.DEPTH_TEST); gl.useProgram(G.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cw, ch, 0, gl.RED, gl.UNSIGNED_BYTE, S8);
        gl.uniform1i(G.u.S, 0); gl.uniform2f(G.u.cells, cw, ch);
        gl.bindBuffer(gl.ARRAY_BUFFER, bq); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      pass(true);
      for (i = list.length - 1; i >= 0; i--) {
        s = list[i];
        if (s.k >= 1 && !s.hold) { if (!s.done) end(s); else if (++s.linger > 2) { kill(s); list.splice(i, 1); } }
      }
      if (list.length) raf = requestAnimationFrame(frame); else cv.style.display = 'none';
    }
    return {
      canvas: cv,
      ok: function () { return !lost; },
      add: function (s) {
        s.pos = new Float32Array(NV * 3); s.nor = new Float32Array(NV * 3); s.linger = 0;
        s.tA = tex(s.A); if (s.B) s.tB = tex(s.B); s.A = s.B = null;
        if (s.t0 === undefined) s.t0 = now() + (s.delay || 0);
        list.push(s); cv.style.display = 'block'; if (!raf) raf = requestAnimationFrame(frame); return s;
      },
      release: function () { list.forEach(function (s) { s.hold = false; s.done = true; }); if (list.length && !raf) raf = requestAnimationFrame(frame); },
      clear: function () { list.forEach(function (s) { end(s); kill(s); }); list = []; cv.style.display = 'none'; },
      destroy: function () { list.forEach(kill); list = []; cancelAnimationFrame(raf); var x = gl.getExtension('WEBGL_lose_context'); cv.remove(); lost = true; if (x) x.loseContext(); }
    };
  }

  /* hoja del libro: se levanta desde el borde (la esquina de abajo primero), se arquea y cae acomodándose */
  function pageFill(hx, y0, W, H, mir, cfg) {
    cfg = cfg || {}; var a = cfg.lead === undefined ? .40 : cfg.lead, b = cfg.corner === undefined ? .10 : cfg.corner, m = mir ? -1 : 1, fl = cfg.flutter === undefined ? .045 : cfg.flutter, zb = cfg.z0 || 0, ze = cfg.z1 || 0;
    return function (t, P) {
      var p = t < 1 ? .30 * t + .70 * t * t * (3 - 2 * t) : 1, ds = W / NX, k = 0, amp = fl * Math.sin(Math.PI * p), lift = zb + (ze - zb) * p;
      for (var j = 0; j <= NY; j++) {
        var v = j / NY, x = 0, z = 0;
        for (var i = 0; i <= NX; i++) {
          if (i) {
            var u = (i - .5) / NX, q = cl(p * (1 + a + b) - a * (1 - u) - b * (1 - v), 0, 1), f = Math.PI * q * q * (3 - 2 * q);
            f = cl(f + amp * Math.sin(5.2 * u - 11 * p + v * .9) * u, 0, Math.PI);
            x += Math.cos(f) * ds; z += Math.sin(f) * ds;
          }
          P[k++] = hx + m * x; P[k++] = y0 + v * H; P[k++] = z + lift;
        }
      }
    };
  }
  /* tapa dura: gira rígida en la bisagra; al abrirse termina con el tamaño del libro abierto */
  function coverFill(hx, y0, W, H, x1, y1, W1, H1, z1) {
    return function (t, P) {
      var e = t * t * t * (t * (6 * t - 15) + 10), p = .16 * t + .84 * e, th = Math.PI * p, g = ss(.45, .95, p), w = W + (W1 - W) * g, h = H + (H1 - H) * g, y = y0 + (y1 - y0) * g, x = hx + (x1 - hx) * ss(.02, .38, p), k = 0;
      var flex = .035 * Math.sin(Math.PI * p);
      for (var j = 0; j <= NY; j++) { var X = 0, Z = 0; for (var i = 0; i <= NX; i++) { if (i) { var f = cl(th - flex * (i / NX), 0, Math.PI); X += Math.cos(f) * w / NX; Z += Math.sin(f) * w / NX; } P[k++] = x + X; P[k++] = y + j / NY * h; P[k++] = Z + (z1 || 0) * (1 - p); } }
    };
  }
  /* figurita: llega arqueada en la mano, apoya una esquina y se alisa hasta quedar pegada */
  function stickerFill(x, y, w, h, o) {
    o = o || {}; var an = o.angle === undefined ? .62 : o.angle, dx = Math.cos(an), dy = Math.sin(an), S = w * dx + h * dy, R = o.R || 190, fm = o.bend || .78, zz = o.z || 330, ox = o.ox === undefined ? 40 : o.ox, oy = o.oy === undefined ? -78 : o.oy, rt = o.rot === undefined ? -.17 : o.rot;
    var cx = x + w / 2, cy = y + h / 2;
    return function (t, P, s) {
      if (o.reverse) t = 1 - t;
      var a = cl(t / .46, 0, 1), e = 1 - Math.pow(1 - a, 2.6), q = cl((t - .34) / .66, 0, 1), c = S * (q < 1 ? q * q * (3 - 2 * q) * .55 + .45 * q : 1), r = rt * (1 - e), cr = Math.cos(r), sr = Math.sin(r), z0 = zz * (1 - e), mx = ox * (1 - e), my = oy * (1 - e);
      var A = fm * R, k = 0;
      s.fade = o.reverse ? ss(0, .22, t) : ss(0, .16, t);
      for (var j = 0; j <= NY; j++) for (var i = 0; i <= NX; i++) {
        var lx = i / NX * w, ly = j / NY * h, d = lx * dx + ly * dy, n = -lx * dy + ly * dx, X = d, Z = 0;
        if (d > c) { var g = d - c; if (g < A) { X = c + R * Math.sin(g / R); Z = R * (1 - Math.cos(g / R)); } else { X = c + R * Math.sin(fm) + (g - A) * Math.cos(fm); Z = R * (1 - Math.cos(fm)) + (g - A) * Math.sin(fm); } }
        var px = x + X * dx - n * dy - cx, py = y + X * dy + n * dx - cy;
        P[k++] = cx + px * cr - py * sr + mx; P[k++] = cy + px * sr + py * cr + my; P[k++] = Z + z0;
      }
    };
  }
  window.PaperFX = { Stage: Stage, pageFill: pageFill, coverFill: coverFill, stickerFill: stickerFill, now: now, ss: ss, cl: cl, NX: NX, NY: NY };
})();
