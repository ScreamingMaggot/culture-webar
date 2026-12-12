/* three-base.js — 先挑一条能跑通的重型资源通道，再决定 importmap。
   --------------------------------------------------------------------------
   为什么要有这个文件：
   GitHub Pages 这条链在本机/校园网实测对大文件只有 7～30 KB/s，
   three.module.js 1.27 MB 要一分多钟，2.3 MB 的模型更久，首屏看着就像坏了。
   同一批文件走 jsDelivr 是 200～330 KB/s，几秒就能下来。

   所以这里先拿一个 1 KB 的样式文件探路：谁先答复就用谁。
   四条 jsDelivr 节点都不通（被墙、断网、内网）时退回同目录，
   功能一样，只是慢——仍比"永远加载不出来"好。

   产出：window.__assetBase（'./' 或 CDN 前缀），以及注入好的 importmap。
   AR 主逻辑（ar-app.js）也是模块，得等 importmap 就位后再插进来。
   -------------------------------------------------------------------------- */
(function () {
  'use strict';

  var REPO = 'ScreamingMaggot/culture-webar@master';
  // fastly 这条会 302 到 raw.githubusercontent.com：国内多半连不上，
  // 浏览器还要为 CORS 报一次错，白等一轮，所以不列进来。
  var CDNS = [
    'https://cdn.jsdelivr.net/gh/' + REPO + '/',
    'https://gcore.jsdelivr.net/gh/' + REPO + '/',
    'https://testingcf.jsdelivr.net/gh/' + REPO + '/',
    'https://cdn.jsdmirror.com/gh/' + REPO + '/',      // 国内线路，实测常比上面几条快
    'https://jsd.onmicrosoft.cn/gh/' + REPO + '/'       // 同上，301 到同源镜像，聊备一格
  ];
  var PROBE = 'ar-longmaV2.html';   // 55 KB：这文件不会被重定向到 raw.githubusercontent
  var PROBE_MS = 1500;   // 55 KB 探针：1.5 秒还没下完，这条链路本身就不够快
  var APP = './ar-app.js?v=L2026-12-12';

  var settled = false, appInjected = false;

  // 不能只看"谁先答复"：有的节点 TCP 握手很快，传正文却只有十 KB/s。
  // 这里流式读 2.5 秒，按实际拿到的字节数算速度，取最快的一条。
  function probe(base) {
    return new Promise(function (resolve) {
      var ctl = new AbortController();
      var t0 = Date.now(), bytes = 0, done = false;
      function finish(ok) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        var ms = Math.max(1, Date.now() - t0);
        try { ctl.abort(); } catch (e) {}
        resolve({ base: base, kbps: ok ? bytes / ms : -1, bytes: bytes });
      }
      var timer = setTimeout(function () { finish(bytes > 0); }, PROBE_MS);
      fetch(base + PROBE, { cache: 'no-store', signal: ctl.signal })
        .then(function (r) {
          if (!r.ok || !r.body || !r.body.getReader) { finish(false); return; }
          var reader = r.body.getReader();
          (function pump() {
            reader.read().then(function (x) {
              if (x.done || done) { finish(true); return; }
              bytes += x.value.length;
              pump();
            }).catch(function () { finish(bytes > 0); });
          })();
        })
        .catch(function () { finish(false); });
    });
  }

  // 并列时取速度高者；全都探不通才退回同目录。
  function pickBase() {
    return Promise.all(CDNS.map(probe)).then(function (res) {
      var ok = res.filter(function (r) { return r.kbps > 0; })
        .sort(function (a, b) { return b.kbps - a.kbps; });
      return ok.length ? ok[0].base : './';
    });
  }

  function injectImportMap(base) {
    var el = document.createElement('script');
    el.type = 'importmap';
    el.textContent = JSON.stringify({
      imports: {
        'three': base + 'samples/three-webxr-hittest/libs/three.module.js',
        'three/addons/': base + 'samples/three-webxr-hittest/libs/jsm/'
      }
    });
    document.head.appendChild(el);
  }

  function boot() {
    // 本机预览一律走同目录：改完的文件立刻能看到，不该被 CDN 上的旧版本盖住。
    var local = /^(localhost|127\.0\.0\.1|\[::1\]|\[::\])$/.test(location.hostname)
      || location.protocol === 'file:'
      || /[?&]local=1\b/.test(location.search);
    if (local && !/[?&]cdn=1\b/.test(location.search)) { apply('./'); return; }
    pickBase().then(apply);
  }

  function apply(base) {
    window.__assetBase = base;
    window.__assetBaseIsCdn = base !== './';
    injectImportMap(base);
    if (!appInjected) {
      appInjected = true;
      var app = document.createElement('script');
      app.type = 'module';
      app.src = APP;
      document.body.appendChild(app);
    }
    settled = true;
    window.dispatchEvent(new Event('assetbase'));
  }

  window.__assetBaseReady = new Promise(function (resolve) {
    window.addEventListener('assetbase', function () { resolve(window.__assetBase); });
  });
  window.__assetBase = null;

  boot();
})();
