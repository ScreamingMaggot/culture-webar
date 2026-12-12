/* ==========================================================================
   龙马 · 落地页交互
   --------------------------------------------------------------------------
   只做落地页表现层：品牌入场与滚动状态、slogan 打字与滚动渐隐、
   3D 展示区（程序化环绕，可替换为 GLB）、模式入口的三条说明展开。
   不触碰 ble / three 主模块的任何逻辑与事件绑定。
   ========================================================================== */

(function () {
  'use strict';

  var startEl = document.getElementById('start');
  if (!startEl) return;

  var brandEl = document.getElementById('brandbar');
  var wordEl = document.getElementById('brandWord');
  var sloganEl = document.getElementById('sloganText');
  var sloganRule = document.querySelector('.slogan-rule');

  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = reduceMQ.matches;

  /* ======================================================================
     逐字打字机
     ====================================================================== */
  function splitChars(el) {
    if (!el) return [];
    var text = el.textContent || '';
    el.textContent = '';
    var chars = [];
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      var s = document.createElement('i');
      s.textContent = ch === ' ' ? '\u00A0' : ch;
      s.setAttribute('aria-hidden', 'true');
      el.appendChild(s);
      chars.push(s);
    }
    return chars;
  }

  function makeTyper(chars, step) {
    var raf = 0, startAt = 0, shown = 0, finished = true;

    function frame(now) {
      var want = Math.floor((now - startAt) / step) + 1;
      if (want > chars.length) want = chars.length;
      while (shown < want) {
        chars[shown].classList.add('on');
        shown++;
      }
      if (shown < chars.length) {
        raf = requestAnimationFrame(frame);
      } else {
        finished = true;
      }
    }

    return {
      run: function (delay) {
        cancelAnimationFrame(raf);
        for (var i = 0; i < chars.length; i++) chars[i].classList.remove('on');
        shown = 0;
        finished = false;
        startAt = performance.now() + (delay || 0);
        raf = requestAnimationFrame(frame);
      },
      finish: function () {
        cancelAnimationFrame(raf);
        for (var i = 0; i < chars.length; i++) chars[i].classList.add('on');
        shown = chars.length;
        finished = true;
      },
      isDone: function () { return finished; }
    };
  }

  var wordChars = [], sloganChars = [];

  // 品牌文字原样保留在 DOM 中；偏好减少动态时不做拆分
  if (wordEl && !reduce) wordChars = splitChars(wordEl);
  if (sloganEl && !reduce) sloganChars = splitChars(sloganEl);

  var wordTyper = makeTyper(wordChars, 150);
  var sloganTyper = makeTyper(sloganChars, 78);

  if (reduce) {
    if (sloganRule) sloganRule.classList.add('on');
  }

  /* ======================================================================
     品牌区：入场 → 滚动隐藏 → 回滚露 logo → 回顶重新逐字打出
     ====================================================================== */
  var HIDE_AT = 110;   // 超过此距离视为"离顶"
  var TOP_AT = 12;     // 低于此距离视为"回到顶部"
  var brandState = 'on';
  var lastY = 0;

  function setBrand(next) {
    if (brandState === next) return;
    brandState = next;
    startEl.dataset.nav = next;
    if (!brandEl) return;
    brandEl.dataset.state = next;
    brandEl.classList.toggle('is-off', next === 'off');
    brandEl.classList.toggle('is-logo', next === 'logo');
  }

  function typeWord(delay) {
    if (!brandEl) return;
    setBrand('on');
    if (reduce || !wordChars.length) { wordTyper.finish(); return; }
    wordTyper.run(delay || 0);
  }

  /* ======================================================================
     Slogan：滚动渐隐（最低 38%，永不全透明）
     ====================================================================== */
  var sloganRestTop = null;

  function measureSlogan() {
    if (!sloganEl) return;
    sloganRestTop = sloganEl.getBoundingClientRect().top + startEl.scrollTop;
  }

  function fadeSlogan() {
    if (!sloganEl) return;
    if (startEl.scrollTop <= 0) {
      sloganEl.style.opacity = '1';
      return;
    }
    if (sloganRestTop === null) measureSlogan();
    var rect = sloganEl.getBoundingClientRect();
    var span = Math.max(rect.height, 24);
    var p = (sloganRestTop - rect.top) / (sloganRestTop + span);
    if (p < 0) p = 0;
    if (p > 1) p = 1;
    sloganEl.style.opacity = (1 - 0.62 * p).toFixed(3);
  }

  /* ======================================================================
     滚动主循环
     ====================================================================== */
  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = startEl.scrollTop;
      var up = y < lastY - 1;

      if (y <= TOP_AT) {
        if (brandState !== 'on') typeWord(0);
      } else if (y >= HIDE_AT) {
        if (brandState !== 'off') setBrand('off');
      } else if (up && brandState === 'off') {
        setBrand('logo');       // 向上返回途中先只露 logo
      }

      lastY = y;
      fadeSlogan();
    });
  }

  startEl.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () {
    measureSlogan();
    fadeSlogan();
  });

  /* ======================================================================
     入场（约 2 秒，只播一次）
     ====================================================================== */
  if (!reduce) {
    startEl.classList.add('intro');
    window.setTimeout(function () { startEl.classList.remove('intro'); }, 2200);
    typeWord(380);
    window.setTimeout(function () {
      sloganTyper.run(0);
      window.setTimeout(function () {
        if (sloganRule) sloganRule.classList.add('on');
      }, sloganChars.length * 78 + 120);
    }, 900);
  } else {
    typeWord(0);
  }

  // 首帧校正（字体加载后位置可能变化）
  window.setTimeout(function () {
    measureSlogan();
    fadeSlogan();
    lastY = startEl.scrollTop;
  }, 2400);

  /* ======================================================================
     模式入口：三条说明的展开
     ====================================================================== */
  var wraps = [].slice.call(document.querySelectorAll('.mode-wrap'));

  wraps.forEach(function (wrap) {
    var card = wrap.querySelector('.mode-card');
    var desc = wrap.querySelector('.mode-desc');
    var pops = wrap.querySelector('.pops');
    if (!card || !desc || !pops) return;

    // 说明文案直接取自原有 DOM，逐条对应，不做改写
    var items = (desc.textContent || '').split('·').map(function (s) {
      return s.trim();
    }).filter(Boolean);

    items.forEach(function (text, i) {
      var box = document.createElement('div');
      box.className = 'pop';
      box.style.setProperty('--i', String(i));
      box.textContent = text;
      pops.appendChild(box);
    });

    card.setAttribute('aria-expanded', 'false');
    card.setAttribute('aria-haspopup', 'true');

    function open() {
      if (wrap.classList.contains('is-open')) return;
      wrap.classList.add('is-open');
      card.setAttribute('aria-expanded', 'true');
    }
    function close() {
      if (!wrap.classList.contains('is-open')) return;
      wrap.classList.remove('is-open');
      card.setAttribute('aria-expanded', 'false');
    }

    // 鼠标：整块交互区（按钮 + 说明框）保持展开，离开才收回
    wrap.addEventListener('pointerenter', function (ev) {
      if (ev.pointerType === 'mouse') open();
    });
    wrap.addEventListener('pointerleave', function (ev) {
      if (ev.pointerType === 'mouse') close();
    });

    // 键盘：聚焦即展开，移出焦点范围后收回
    wrap.addEventListener('focusin', open);
    wrap.addEventListener('focusout', function () {
      window.setTimeout(function () {
        if (!wrap.contains(document.activeElement)) close();
      }, 0);
    });

    // 触屏：第一次点按只展开，第二次点按才进入原有点击逻辑
    wrap.addEventListener('click', function (ev) {
      if (ev.target.closest('.pop')) return;
      if (wrap.classList.contains('is-open')) return;
      ev.preventDefault();
      ev.stopPropagation();
      open();
    }, true);

    // 触屏的点按展开由上面的 capture click 完成：
    // 第一次点按只展开并拦住点击，第二次点按才交给原按钮逻辑。
  });

  // 触屏点空白处收回
  document.addEventListener('click', function (ev) {
    if (ev.target.closest && ev.target.closest('.mode-wrap')) return;
    wraps.forEach(function (w) { w.classList.remove('is-open'); });
    [].forEach.call(document.querySelectorAll('.mode-card'), function (c) {
      c.setAttribute('aria-expanded', 'false');
    });
  }, true);

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    wraps.forEach(function (w) { w.classList.remove('is-open'); });
  });

  /* ======================================================================
     3D 展示区
     ----------------------------------------------------------------------
     首屏加载真模型（assets/longma.lite.glb）；文件缺失或解码失败时自动退回
     程序化的环绕点阵（与页面同色，无边框、无播放器）。
     手动切换：
         window.__stage.useGLB('./assets/longma.lite.glb')
         window.__stage.useProcedural()
     ====================================================================== */
  (function initStage() {
    var host = document.querySelector('.stage');
    if (!host) return;
    var canvas = host.querySelector('canvas');
    if (!canvas) return;

    var ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    var W = 1, H = 1, dpr = 1, cx = 0, cy = 0, focal = 600, unit = 130;
    var dots = [], rings = [];
    var raf = 0, running = false;
    var mode = 'procedural';
    var alive = true;

    var sprite = (function () {
      var s = document.createElement('canvas');
      s.width = s.height = 64;
      var g = s.getContext('2d');
      var grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(198,255,228,1)');
      grad.addColorStop(0.22, 'rgba(99,216,163,0.88)');
      grad.addColorStop(0.5, 'rgba(76,196,141,0.26)');
      grad.addColorStop(1, 'rgba(76,196,141,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(32, 32, 32, 0, Math.PI * 2);
      g.fill();
      return s;
    })();

    (function buildGeometry() {
      var lat, i, n, a, ph;
      for (lat = -75; lat <= 75; lat += 15) {
        ph = lat * Math.PI / 180;
        n = Math.max(14, Math.round(34 * Math.cos(ph)));
        for (i = 0; i < n; i++) {
          a = (i / n) * Math.PI * 2;
          dots.push({
            x: Math.cos(ph) * Math.cos(a),
            y: Math.sin(ph),
            z: Math.cos(ph) * Math.sin(a)
          });
        }
      }
      rings.push({ r: 1.42, tilt: 1.18, spin: 0.42, alpha: 0.075 });
      rings.push({ r: 1.30, tilt: 1.02, spin: 0.58, alpha: 0.13 });
      rings.push({ r: 1.14, tilt: 0.32, spin: -0.36, alpha: 0.11 });
    })();

    /* 展示区高度是原来的两倍，模型本身只放大 50%：
       focal 与图片像素尺寸成正比，故按原比例折算。 */
    var BASE_FOCAL = 1.95;   // 原尺寸下的焦距系数
    var GLOBE_GROWTH = 1.5;  // 图像放大 50%

    function resize() {
      var rect = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, Math.round(rect.width));
      H = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = W * 0.5;
      focal = (H / 2) * BASE_FOCAL * GLOBE_GROWTH;

      unit = focal / 4.4;        // 中心处的投影比例：世界 1 单位 → 多少像素
    }

    var P = [0, 0, 0, 0];

    function project(x, y, z, tilt, yaw) {
      var cyw = Math.cos(yaw), syw = Math.sin(yaw);
      var X = x * cyw + z * syw;
      var Z = -x * syw + z * cyw;
      var cxt = Math.cos(tilt), sxt = Math.sin(tilt);
      var Y = y * cxt - Z * sxt;
      var Z2 = y * sxt + Z * cxt;
      var zc = Z2 + 4.4;
      if (zc < 0.3) zc = 0.3;
      var s = focal / zc;
      P[0] = cx + X * s;
      P[1] = cy + Y * s;
      P[2] = s;
      P[3] = Z2;
      return P;
    }

    function drawRing(ring, yaw) {
      var i, ang, p;
      var tilt = ring.tilt + Math.sin(yaw * 0.6 + ring.tilt) * 0.05;
      var spin = yaw * ring.spin;
      ctx.beginPath();
      for (i = 0; i <= 72; i++) {
        ang = (i / 72) * Math.PI * 2;
        p = project(Math.cos(ang) * ring.r, 0, Math.sin(ang) * ring.r, tilt, spin);
        if (i === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.strokeStyle = 'rgba(99,216,163,' + ring.alpha + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    function render(t) {
      ctx.clearRect(0, 0, W, H);

      var yaw = t * 0.00026;
      var tilt = 0.40 + Math.sin(t * 0.00021) * 0.05;
      // 浮动幅度按球体自身尺度给，展示区变高也不会被放大
      cy = H * 0.5 + Math.sin(t * 0.00042) * unit * 0.04;

      // 落影：压在球体下方，把悬浮物"钉"在页面里
      var shadowY = cy + unit * 1.24;
      var shadow = ctx.createRadialGradient(cx, shadowY, 0, cx, shadowY, unit * 1.1);
      shadow.addColorStop(0, 'rgba(0,0,0,0.55)');
      shadow.addColorStop(0.55, 'rgba(0,0,0,0.18)');
      shadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.translate(cx, shadowY);
      ctx.scale(1, 0.24);
      ctx.translate(-cx, -shadowY);
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(cx, shadowY, unit * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 中心核光
      var core = ctx.createRadialGradient(cx, cy, 0, cx, cy, unit * 1.5);
      core.addColorStop(0, 'rgba(99,216,163,0.22)');
      core.addColorStop(0.42, 'rgba(76,196,141,0.06)');
      core.addColorStop(1, 'rgba(76,196,141,0)');
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, W, H);

      drawRing(rings[0], yaw);
      drawRing(rings[1], yaw);
      drawRing(rings[2], yaw);

      var i, d, p, depth, alpha, size;
      for (i = 0; i < dots.length; i++) {
        d = dots[i];
        p = project(d.x, d.y, d.z, tilt, yaw);
        depth = (p[3] + 1) * 0.5;
        if (depth < 0) depth = 0;
        if (depth > 1) depth = 1;
        alpha = 0.14 + 0.82 * depth * depth;
        size = unit * 0.078 * (0.78 + depth * 0.6);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, p[0] - size * 0.5, p[1] - size * 0.5, size, size);
      }
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      if (!running || !alive) return;
      if (mode === 'procedural') render(now);
      raf = requestAnimationFrame(loop);
    }

    function startLoop() {
      if (running || !alive) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }
    function stopLoop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    resize();
    if (reduce) {
      render(2600);
    } else {
      startLoop();
    }

    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(function () {
        if (mode !== 'procedural') return;
        resize();
        if (reduce) render(2600);
      }).observe(host);
    } else {
      window.addEventListener('resize', function () {
        if (mode !== 'procedural') return;
        resize();
        if (reduce) render(2600);
      });
    }

    if (typeof IntersectionObserver === 'function') {
      new IntersectionObserver(function (entries) {
        if (mode !== 'procedural' || reduce) return;
        if (entries[0].isIntersecting) startLoop();
        else stopLoop();
      }, { threshold: 0 }).observe(host);
    }

    document.addEventListener('visibilitychange', function () {
      if (mode !== 'procedural' || reduce) return;
      if (document.hidden) stopLoop();
      else startLoop();
    });

    /* ---------------- 真实模型接口 ---------------- */
    var glStop = null;
    var glBusy = false;

    // 模型 2.2 MB：同目录（GitHub Pages）实测只有 7～30 KB/s，等完要几分钟；
    // 同一份文件走 jsDelivr 是 200～330 KB/s。所以同源与镜像都排进候选，
    // 顺序由 three-base.js 探到的 __assetBase 决定，一条不行再换下一条。
    // 旧版"6 秒没进展就掐、9 秒没到一半就掐"两条规则会误杀还救得回来的源
    // （镜像首字节常在 5～8 秒），已去掉。
    var IDLE_MS = 12000;         // 单源这么久没有新字节才换源
    var IDLE_FIRST_MS = 15000;   // 首字节再多给一点：TLS 握手 + 冷缓存

    var stageTag = document.querySelector('.stage-tag');
    var stageTagBase = stageTag ? stageTag.textContent : '';
    var prefetch = null;

    // 下载与 three.js 模块并行：initStage 一进来就先把字节要过来，
    // 等模块 import 完直接用，省掉串行的那一段。
    //
    // 候选要"同时开跑"而不是"一个失败再换下一个"：各节点速度波动很大，
    // 探路时快的那个几十秒后可能只剩十几 KB/s，排队等它失败就白白拖一分钟。
    // 两条 CDN 一起下，谁先完整到达用谁，另一条立刻掐掉。
    function modelCandidates(url) {
      var name = url.split('/').pop();
      // 本站就在 GitHub Pages 上时，同目录只有几 KB/s，直接用镜像；
      // 本机预览（含 file://）走同目录，改完立刻能看到。
      var onPages = /\.github\.io$/.test(location.hostname);
      if (!onPages) return [url];
      return [
        'https://cdn.jsdelivr.net/gh/ScreamingMaggot/culture-webar@master/assets/' + name,
        'https://cdn.jsdmirror.com/gh/ScreamingMaggot/culture-webar@master/assets/' + name,
        'https://gcore.jsdelivr.net/gh/ScreamingMaggot/culture-webar@master/assets/' + name,
        'https://testingcf.jsdelivr.net/gh/ScreamingMaggot/culture-webar@master/assets/' + name
      ];
    }

    function startPrefetch(url) {
      if (prefetch) return prefetch;
      var onp = function (p) {
        // content-length 有时对不上（镜像给的是压缩后长度），别把百分比算成三位数
        if (stageTag) stageTag.textContent = '龙马载入中 ' + Math.min(99, Math.round(p * 100)) + '%';
      };
      prefetch = fetchModel(modelCandidates(url), onp).catch(function (e) {
        // CDN 全线失败（被墙、断网）再退同目录：慢，但总能到。
        console.warn('[stage] 镜像都不可用，改用同目录：', e && e.message);
        if (stageTag) stageTag.textContent = '龙马载入中（慢速通道）';
        return fetchModel([url], onp);
      });
      return prefetch;
    }

    function fetchModel(urls, onprogress) {
      return new Promise(function (resolve, reject) {
        var ctls = [], done = false, failed = 0, best = 0;

        function win(buf) {
          if (done) return;
          done = true;
          ctls.forEach(function (c) { try { c.abort(); } catch (e) {} });
          resolve(buf);
        }
        function lose(msg) {
          failed++;
          if (!done && failed >= urls.length) { done = true; reject(new Error(msg || '模型取不到')); }
        }

        urls.forEach(function (url) {
          var ctl = new AbortController(); ctls.push(ctl);
          var timer = 0, settled = false;
          function fail(msg) {
            if (settled) return;
            settled = true; clearTimeout(timer);
            try { ctl.abort(); } catch (e) {}
            console.warn('[stage] 模型源失败：', url, msg);
            lose(msg);
          }
          function bump(ms) { clearTimeout(timer); timer = setTimeout(function () { fail('超时'); }, ms || IDLE_MS); }
          bump(IDLE_FIRST_MS);

          fetch(url, { signal: ctl.signal }).then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            var total = +res.headers.get('content-length') || 0;
            if (!res.body || !res.body.getReader) return res.arrayBuffer();
            var reader = res.body.getReader(), chunks = [], got = 0;
            function pump() {
              return reader.read().then(function (r) {
                if (r.done) {
                  clearTimeout(timer);
                  var buf = new Uint8Array(got), off = 0;
                  for (var k = 0; k < chunks.length; k++) { buf.set(chunks[k], off); off += chunks[k].length; }
                  return buf.buffer;
                }
                chunks.push(r.value); got += r.value.length;
                bump();
                if (onprogress && !done) {
                  var p = total ? got / total : 0;
                  if (p >= best) { best = p; onprogress(p, got, total); }
                }
                return pump();
              });
            }
            return pump();
          }).then(function (buf) {
            if (settled) return;
            settled = true; clearTimeout(timer);
            win(buf);
          }).catch(function (e) {
            fail(e && e.message || '取模失败');
          });
        });

        if (!urls.length) reject(new Error('没有候选地址'));
      });
    }

    function useProcedural() {
      if (glStop) {
        try { glStop(); } catch (e) {}
        glStop = null;
      }
      if (mode === 'procedural') return Promise.resolve(true);
      mode = 'procedural';
      stopLoop();
      var fresh = document.createElement('canvas');
      if (canvas.parentNode) canvas.parentNode.replaceChild(fresh, canvas);
      canvas = fresh;
      ctx = canvas.getContext('2d', { alpha: true });
      resize();
      if (reduce) render(2600); else startLoop();
      return Promise.resolve(true);
    }

    // three 与两个 loader 都从同一条通道取：GLTFLoader 内部的 from 'three'
    // 走 importmap，两组模块必须来自同一个 base，否则装出两份 three。
    function assetBase() {
      var ready = window.__assetBaseReady || Promise.resolve(window.__assetBase || './');
      return ready.then(function () { return window.__assetBase || './'; });
    }

    function useGLB(url) {
      if (!url) return Promise.reject(new Error('useGLB 需要一个 .glb 地址'));
      return assetBase().then(function (base) {
        var LIB = base + 'samples/three-webxr-hittest/libs/';
        return Promise.all([
          import(LIB + 'three.module.js'),
          import(LIB + 'jsm/loaders/GLTFLoader.js'),
          import(LIB + 'jsm/loaders/DRACOLoader.js')
        ]);
      }).then(function (mods) {
        var THREE = mods[0];
        var GLTFLoader = mods[1].GLTFLoader;
        var DRACOLoader = mods[2].DRACOLoader;

        // 换模型时要把上一次的渲染器拆掉。这里先把"上一次的拆解函数"接过来单独存着：
        // glStop 在下面才指向本次的渲染器，onLoad 里若直接读它，拆掉的就是自己，
        // 模型载入瞬间自转停住、画面定在第一帧（曾经线上就是这个症状）。
        var prevStop = glStop;

        // 模型还在下载时先留着点阵：这一版的文件有 2 MB 出头，换画布换早了
        // 就是一片空白。等 gltf 解析完再换画布，点阵自然过渡到模型。
        var glCanvas = document.createElement('canvas');

        var renderer = new THREE.WebGLRenderer({ canvas: glCanvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(24, 1, 0.01, 100);
        camera.position.set(0, 0.06, 2.6);
        camera.lookAt(0, 0.02, 0);

        // 一盏环境光压底、一盏主光塑形、一盏玉色轮廓光把龙马从底色里"抠"出来
        scene.add(new THREE.HemisphereLight(0xd9fff0, 0x0b0f10, 0.55));
        var key = new THREE.DirectionalLight(0xffffff, 1.35);
        key.position.set(2.4, 4, 3);
        scene.add(key);
        var rim = new THREE.DirectionalLight(0x63d8a3, 2.2);
        rim.position.set(-3, 1.6, -2.4);
        scene.add(rim);
        var fill = new THREE.DirectionalLight(0x9fc4ff, 0.5);
        fill.position.set(-2.6, 0.6, 2.4);
        scene.add(fill);

        var draco = new DRACOLoader(); 
        draco.setDecoderPath((window.__assetBase || './') + 'samples/three-webxr-hittest/libs/jsm/libs/draco/gltf/'); 
        var loader = new GLTFLoader();
        loader.setDRACOLoader(draco);
        var group = new THREE.Group();
        scene.add(group);
        var mixer = null;

        var modelSize = new THREE.Vector3(1, 1, 1);   // 归一化之后的实际尺寸
        var hasModel = false;

        // 包围盒只统计可见网格：模型里常带一块隐藏的落地/参考面，
        // 算进去会把中心推到脚下，模型就整体浮到画面上半部。
        function visibleBox(root) {
          var box = new THREE.Box3();
          root.updateWorldMatrix(true, true);
          root.traverse(function (o) {
            if (!o.isMesh || o.visible === false || !o.geometry || !o.geometry.attributes.position) return;
            o.geometry.computeBoundingBox();
            box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
          });
          if (box.isEmpty()) box.setFromObject(root);
          return box;
        }

        // 先自己取字节（带进度与镜像切换），再交给 parse：
        // GLTFLoader.load 没法换源，也没法在中途报进度。
        var tag = stageTag;
        var tagBase = stageTagBase;
        function onLoad(gltf) {
          glBusy = false;
          if (tag) tag.textContent = tagBase;
          var root = gltf.scene;
          // 解析成功，这时才把点阵画布换成 WebGL 画布
          if (prevStop) { try { prevStop(); } catch (e) {} prevStop = null; }
          stopLoop();
          mode = 'glb';
          if (canvas.parentNode) canvas.parentNode.replaceChild(glCanvas, canvas);
          canvas = glCanvas;
          // 两道量测：先清掉模型自带变换量真实尺寸，缩放之后再按新中心归位。
          // 只做一次的话，模型自身带 scale 时位置会被放大同一倍数，结果偏出画面。
          root.position.set(0, 0, 0);
          root.scale.setScalar(1);
          root.quaternion.identity();
          var box = visibleBox(root);
          var size = box.getSize(new THREE.Vector3());
          var k = 1 / Math.max(size.x, size.y, size.z || 1);

          root.scale.setScalar(k);
          box = visibleBox(root);
          var c = box.getCenter(new THREE.Vector3());
          root.position.set(-c.x, -c.y, -c.z);

          modelSize = box.getSize(new THREE.Vector3());
          hasModel = true;
          group.add(root);
          // 不自动播放 GLB 自带动画：那条动画会把模型抬离原点，包围盒量出来是绑定姿态，
          // 实际渲染却偏上一截，取景怎么调都对不上。展示区要的是稳定构图，转起来就够了。
          autoFit();
          // 取景过程里会转着量四个角度，量完把自转循环重新挂上，
          // 免得中途被停掉后画面停在一帧上。
          renderer.setAnimationLoop(spin);
        }

        function onFail(err) {
          glBusy = false;
          if (prevStop) { try { prevStop(); } catch (e) {} prevStop = null; }
          if (tag) tag.textContent = tagBase;
          console.warn('[stage] GLB 载入失败，回到程序化展示：', err && err.message);
          useProcedural();
        }

        glBusy = true;
        startPrefetch(url).then(function (buf) {
          loader.parse(buf, '', onLoad, onFail);
        }).catch(onFail);

        // ---------- 取景 ----------
        // 蒙皮模型的几何包围盒量不到实际渲染姿态（差出一大截），
        // 所以按"渲染一帧、读像素范围"来定机位：先退到 4 米测一次，
        // 再反推相机距离与垂直偏移，换任何模型都成立。
        var MEASURE_Z = 4;
        var baseY = 0;

        function resizeRenderer() {
          var rect = host.getBoundingClientRect();
          if (!rect.width || !rect.height) return false;
          renderer.setSize(rect.width, rect.height, false);
          camera.aspect = rect.width / Math.max(rect.height, 1);
          camera.updateProjectionMatrix();
          return true;
        }

        // 内容在画布上的像素范围（y 以顶边为 0）。
        // 判据是"不透明 + 有亮度"；并且只取最长的连续行段：
        // 模型里常带近黑色大平面、边角还有零星反光，整张扫一遍会把它们算进去，
        // 量出来比肉眼看到的大一圈，取景就全偏了。
        function measureContent() {
          renderer.render(scene, camera);
          var dom = renderer.domElement, gl = renderer.getContext();
          var w = dom.width, h = dom.height;
          var buf = new Uint8Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);

          function solid(p) {
            return buf[p + 3] > 128 && (buf[p] + buf[p + 1] + buf[p + 2]) > 150;
          }

          // 每行命中数（buffer 的 y 从下往上）
          var rowCount = new Uint32Array(h), x, y, p;
          for (y = 0; y < h; y++) {
            var c = 0;
            for (x = 0; x < w; x++) if (solid((y * w + x) * 4)) c++;
            rowCount[y] = c;
          }

          // 最长连续有内容行段
          var bestLen = 0, bestTop = -1, bestBot = -1, curTop = -1, curLen = 0;
          for (y = 0; y < h; y++) {
            if (rowCount[y] > 3) {
              if (curTop < 0) curTop = y;
              curLen++;
              if (curLen > bestLen) { bestLen = curLen; bestTop = curTop; bestBot = y; }
            } else {
              curTop = -1;
              curLen = 0;
            }
          }
          if (bestLen <= 0) return null;

          // 该行段内的横向范围
          var minX = w, maxX = -1;
          for (y = bestTop; y <= bestBot; y++) {
            for (x = 0; x < w; x++) if (solid((y * w + x) * 4)) { if (x < minX) minX = x; break; }
            for (x = w - 1; x >= 0; x--) if (solid((y * w + x) * 4)) { if (x > maxX) maxX = x; break; }
          }
          if (maxX < 0) return null;

          return {
            w: maxX - minX + 1,
            h: bestLen,
            cy: h - 1 - (bestTop + bestBot) / 2,   // 换成顶边为 0
            ch: h,
            cw: w
          };
        }

        function autoFit() {
          if (!hasModel || !resizeRenderer()) return;

          // 量测要转四个角度，量完回到原来的朝向，不然画面会"跳一下"
          var keepRot = group.rotation.y;
          group.position.y = 0;
          camera.position.set(0, 0.02, MEASURE_Z);
          camera.lookAt(0, 0, 0);
          camera.updateProjectionMatrix();

          // 转一圈量四次取最大范围：正面、侧面、3/4 侧的投影高度差很多，
          // 只量一个角度的话，转到别的角度就会顶出画面、腿被切掉。
          var m = null;
          for (var i = 0; i < 4; i++) {
            group.rotation.y = i * Math.PI / 4;
            var mm = measureContent();
            if (!mm) continue;
            if (!m) {
              m = { w: mm.w, top: mm.cy - mm.h / 2, bottom: mm.cy + mm.h / 2, ch: mm.ch, cw: mm.cw };
            } else {
              m.w = Math.max(m.w, mm.w);
              m.top = Math.min(m.top, mm.cy - mm.h / 2);
              m.bottom = Math.max(m.bottom, mm.cy + mm.h / 2);
            }
          }
          if (!m) return;
          m.h = m.bottom - m.top;
          m.cy = (m.top + m.bottom) / 2;

          // 宽屏按高度占 80%；手机那条横带本来就不高，让它占到 62% 才不显空。
          // 横向一律不超过 74%：转起来最容易顶到边的是头和尾，留出余量才不切。
          var fillH = camera.aspect > 1.15 ? 0.80 : 0.62;
          var s = Math.min(fillH * m.ch / m.h, 0.74 * m.cw / m.w);
          var z = MEASURE_Z / s;
          camera.position.set(0, 0.02, z);
          camera.lookAt(0, 0, 0);
          camera.updateProjectionMatrix();

          // 内容中心回到画面正中：按"测量机位"下的像素偏移折算世界位移
          // （缩放后像素偏移同比放大，故必须用测量时的比例，不能用最终机位）
          var worldPerPx = (2 * Math.tan(camera.fov * Math.PI / 360) * MEASURE_Z) / m.ch;
          baseY = (m.cy - m.ch / 2) * worldPerPx;
          group.position.y = baseY;
          group.rotation.y = keepRot;

          window.__stageInfo = {
            camZ: +z.toFixed(2), baseY: +baseY.toFixed(3),
            content: [m.w, Math.round(m.h)], aspect: +camera.aspect.toFixed(3)
          };
        }

        autoFit();

        // 字体/布局落定后容器尺寸会变，跟着重算
        var refitTimer = 0;
        function onResize() {
          clearTimeout(refitTimer);
          refitTimer = window.setTimeout(autoFit, 160);
        }
        var ro = (typeof ResizeObserver === 'function') ? new ResizeObserver(onResize) : null;
        if (ro) ro.observe(host); else window.addEventListener('resize', onResize);

        glStop = function () {
          renderer.setAnimationLoop(null);
          clearTimeout(refitTimer);
          if (ro) ro.disconnect(); else window.removeEventListener('resize', onResize);
          renderer.dispose();
        };

        // 自检：现在画面里模型的世界包围盒中心（判断是否真的居中）
        window.__stageDebug = function () {
          var b = visibleBox(group);
          var m = measureContent();
          return { center: b.getCenter(new THREE.Vector3()).toArray(), size: b.getSize(new THREE.Vector3()).toArray(),
                   camY: camera.position.y, camZ: camera.position.z, rotY: +group.rotation.y.toFixed(2), baseY: baseY,
                   measured: m, buf: [renderer.domElement.width, renderer.domElement.height] };
        };

        var t0 = performance.now();
        function spin(now) {
          var t = (now - t0) / 1000;
          // 开场停在 3/4 侧：第一眼先给马的侧身与背上的河图，正脸留到转过去之后
          group.rotation.y = 0.85 + t * 0.22;
          group.position.y = baseY + Math.sin(t * 0.7) * 0.012;
          renderer.render(scene, camera);
        }
        renderer.setAnimationLoop(spin);
        return true;
      }).catch(function (err) {
        console.warn('[stage] three.js 不可用，继续使用程序化展示：', err && err.message);
        return false;
      });
    }

    window.__stage = {
      get mode() { return mode; },
      dots: function () { return dots.length; },
      /* 自检用：当前相机与模型尺寸 */
      info: function () { return window.__stageInfo || null; },
      useGLB: useGLB,
      useProcedural: useProcedural
    };

    // 首屏就上真模型。点阵只作兜底：文件缺失、解码失败都会由 useGLB 内部退回，
    // 这条 catch 只是把 promise 接住，免得控制台多一条未处理拒绝。
    // 模型下载与"测速选线路"并行：镜像地址本来就是写死的，
    // 不必等 three-base 挑完再发请求，那 1.5 秒可以省掉。
    startPrefetch('./assets/longma.lite.glb');
    useGLB('./assets/longma.lite.glb').catch(function () {});
  })();

  /* ======================================================================
     设备面板：默认收起，点开才露出摄像头 / 蓝牙 / 导入
     ====================================================================== */
  (function initDock() {
    var toggle = document.getElementById('devToggle');
    var dock = document.getElementById('ctlDock');
    if (!toggle || !dock) return;

    function set(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      dock.hidden = !open;
    }

    toggle.addEventListener('click', function (ev) {
      ev.stopPropagation();
      set(dock.hidden);
    });

    document.addEventListener('click', function (ev) {
      if (dock.hidden) return;
      if (dock.contains(ev.target) || toggle.contains(ev.target)) return;
      set(false);
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !dock.hidden) { set(false); toggle.focus(); }
    });

    // 选好摄像头就收起，直接回到画面
    var cam = document.getElementById('cam');
    if (cam) cam.addEventListener('change', function () { set(false); });
  })();
})();
