// Shared motion for every page: hide-on-scroll nav, word-by-word heading
// reveals, sections rising into view, count-up stats and an article
// reading bar. Everything stays visible without JS or with reduced motion.
(function () {
  "use strict";

  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  /* Nav: slides away while scrolling down, comes back on the way up. */
  var nav = document.querySelector(".nav");
  if (nav) {
    var lastY = window.scrollY;
    var ticking = false;
    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          var y = window.scrollY;
          nav.classList.toggle("is-scrolled", y > 8);
          // never hide while a nav link has keyboard focus
          var hide = y > 160 && y > lastY && !nav.contains(document.activeElement);
          nav.classList.toggle("is-hidden", hide);
          lastY = y;
          ticking = false;
        });
      },
      { passive: true }
    );
  }

  /* Reading progress bar on long pages. */
  var bar = document.querySelector(".progress");
  if (bar) {
    var setBar = function () {
      var max = root.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? Math.min(window.scrollY / max, 1) : 0) + ")";
    };
    window.addEventListener("scroll", setBar, { passive: true });
    setBar();
  }

  /* Download buttons start the installer directly. Their href is a known
     version; swap in the newest release's installer when GitHub answers. */
  var dls = document.querySelectorAll('a[href*="/releases/download/"]');
  if (dls.length && window.fetch) {
    fetch("https://api.github.com/repos/asfandkhan8585-cpu/omilia/releases/latest")
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (rel) {
        var exe = rel && (rel.assets || []).filter(function (a) {
          return /_x64-setup\.exe$/.test(a.name);
        })[0];
        if (exe) dls.forEach(function (a) {
          a.href = exe.browser_download_url;
        });
      })
      .catch(function () {}); // offline or rate-limited: the built-in link still works
  }

  if (!("IntersectionObserver" in window)) return;

  /* Manual: highlight the section you are reading in the side contents. */
  var toc = document.querySelector(".toc");
  if (toc) {
    var links = {};
    toc.querySelectorAll("a").forEach(function (a) {
      links[a.getAttribute("href").slice(1)] = a;
    });
    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting || !links[e.target.id]) return;
          toc.querySelectorAll(".is-on").forEach(function (a) {
            a.classList.remove("is-on");
          });
          links[e.target.id].classList.add("is-on");
        });
      },
      { rootMargin: "-80px 0px -70% 0px" }
    );
    document.querySelectorAll(".prose h2[id]").forEach(function (h) {
      spy.observe(h);
    });
  }

  if (still) return;

  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        if (e.target.hasAttribute("data-count")) countUp(e.target);
        io.unobserve(e.target);
      });
    },
    { rootMargin: "0px 0px -10% 0px" }
  );

  /* Headings: every word slides up out of its own mask, one after another. */
  document.querySelectorAll("[data-split]").forEach(function (h) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 1) return walk(child);
        if (child.nodeType !== 3 || !child.textContent.trim()) return;
        var frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(part));
          var w = document.createElement("span");
          var wi = document.createElement("span");
          w.className = "w";
          wi.className = "wi";
          wi.style.setProperty("--i", i++);
          wi.textContent = part;
          w.appendChild(wi);
          frag.appendChild(w);
        });
        child.parentNode.replaceChild(frag, child);
      });
    })(h);
    h.classList.add("split");
    io.observe(h);
  });

  /* Blocks rise into view; siblings in a grid are staggered. */
  document.querySelectorAll("[data-reveal]").forEach(function (el) {
    var i = Array.prototype.indexOf.call(el.parentNode.children, el);
    el.style.setProperty("--d", Math.min(i, 6) * 80 + "ms");
    el.classList.add("reveal");
    io.observe(el);
  });
  document.querySelectorAll(".scribble, [data-count]").forEach(function (el) {
    io.observe(el);
  });
  root.classList.add("reveal-on");

  /* Numbers count up from zero, keeping their decimals. */
  function countUp(el) {
    var end = parseFloat(el.getAttribute("data-count"));
    var dec = (el.getAttribute("data-count").split(".")[1] || "").length;
    var t0 = null;
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / 1400, 1);
      var eased = 1 - Math.pow(1 - p, 4);
      el.textContent = (end * eased).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
})();
