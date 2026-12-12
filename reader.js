/* ==========================================================================
   龙马 · 阅读页脚本
   --------------------------------------------------------------------------
   只做四件表现层的事：顶部进度条、头栏滚动态、目录高亮、正文渐入。
   不引任何框架；没有 IntersectionObserver 的老浏览器直接全显示，不挡内容。
   ========================================================================== */

(function () {
  'use strict';

  var bar = document.querySelector('.rprog > i');
  var head = document.querySelector('.rhead');
  var tocLinks = [].slice.call(document.querySelectorAll('.rtoc a[href^="#"]'));
  var sections = tocLinks
    .map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); })
    .filter(Boolean);

  /* ---------- 滚动：进度条 + 头栏底色 ---------- */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      if (bar) bar.style.width = (max > 0 ? Math.min(1, window.scrollY / max) * 100 : 0) + '%';
      if (head) head.classList.toggle('is-scrolled', window.scrollY > 8);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- 目录高亮：取"已越过阅读线且最靠下"的那一节 ---------- */
  if (sections.length && 'IntersectionObserver' in window) {
    var visible = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) visible.add(en.target.id);
        else visible.delete(en.target.id);
      });
      // 视口里有多节时，取文档顺序最靠后的一节，滚动到底部才切得准
      var current = null;
      sections.forEach(function (s) { if (visible.has(s.id)) current = s; });
      // 一节都没进入视口（长段落之间）时，保持上一节高亮，不做闪烁
      if (!current) {
        var line = window.innerHeight * 0.36;
        sections.forEach(function (s) {
          if (s.getBoundingClientRect().top <= line) current = s;
        });
      }
      if (!current) return;
      tocLinks.forEach(function (a) {
        a.classList.toggle('is-active', a.getAttribute('href') === '#' + current.id);
      });
    }, { rootMargin: '-84px 0px -55% 0px', threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });
  }

  /* ---------- 正文渐入：一个元素只动一次，动完就摘掉监听 ---------- */
  var items = [].slice.call(document.querySelectorAll('.reveal'));
  if (!items.length) return;

  if (!('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach(function (el) { el.classList.add('in'); });
    return;
  }

  var ro = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      ro.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
  items.forEach(function (el) { ro.observe(el); });
})();
