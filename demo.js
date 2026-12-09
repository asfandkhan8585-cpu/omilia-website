// Two looping demos. Both pause off-screen and in hidden tabs, and show their
// finished state with no motion when the visitor prefers reduced motion.
(function () {
  "use strict";

  var still = window.matchMedia("(prefers-reduced-motion: reduce)");

  /** Runs start() while el is on screen and the tab is visible. */
  function whenVisible(el, start, stop, finished) {
    var visible = true;
    function update() {
      if (still.matches) return finished();
      if (visible && !document.hidden) start();
      else stop();
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        update();
      }).observe(el);
    }
    document.addEventListener("visibilitychange", update);
    if (still.addEventListener) still.addEventListener("change", update);
    update();
  }

  /** setTimeout bookkeeping for one timeline. */
  function Timeline() {
    var timers = [];
    return {
      at: function (ms, fn) {
        timers.push(setTimeout(fn, ms));
      },
      clear: function () {
        timers.forEach(clearTimeout);
        timers = [];
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* 1. Dictating a prompt into Claude Code                              */
  /* ------------------------------------------------------------------ */
  (function () {
    var demo = document.querySelector(".demo");
    if (!demo) return;

    var term = demo.querySelector(".term");
    var alt = demo.querySelector(".key-alt");
    var enter = demo.querySelector(".key-enter");
    var pill = demo.querySelector(".pill");
    var typed = demo.querySelector(".typed");
    var log = demo.querySelector(".cc-log");
    var canvas = demo.querySelector(".wave");
    var TEXT =
      "Add a dark mode toggle to the settings page, save the choice, and write a test for it.";
    var REPLY = [
      ["work", "Reading the settings page"],
      ["dot", "Added a theme toggle to SettingsPage.tsx"],
      ["dot", "Saved the choice in settings.ts"],
      ["dot", "Wrote theme.test.ts, 3 tests passing"],
    ];

    var words = TEXT.split(" ").map(function (word, i, all) {
      var span = document.createElement("span");
      span.className = "w";
      span.textContent = word + (i < all.length - 1 ? " " : "");
      typed.appendChild(span);
      return span;
    });

    function setWords(on) {
      words.forEach(function (w) {
        w.classList.toggle("on", on);
      });
      term.classList.toggle("has-text", on);
    }

    function line(cls, text) {
      var p = document.createElement("p");
      p.className = cls;
      p.textContent = text;
      log.appendChild(p);
      return p;
    }

    // ---- Wave: the app's overlay drawing (three ribbons and a core) ----
    var W = 64;
    var H = 24;
    var MID = H / 2;
    var ACCENT = "#2563eb";
    var RIBBONS = [
      [ACCENT, 1.5, 0.055, 1],
      ["rgb(72 210 236)", 2.3, -0.075, 0.8],
      ["rgb(178 132 246)", 3.1, 0.095, 0.62],
    ];
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    var speaking = false;
    var amp = 0;
    var phase = 0;
    var frame = 0;
    var t = 0;

    function drawWave() {
      t += 1;
      var voice = speaking
        ? 0.22 + 0.2 * Math.abs(Math.sin(t * 0.09)) + 0.12 * Math.abs(Math.sin(t * 0.23))
        : 0;
      var target = speaking ? Math.min(1, 0.08 + Math.pow(voice, 0.7) * 1.8) : 0.08;
      amp += (target - amp) * 0.16;
      phase += 1;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "multiply";
      RIBBONS.forEach(function (r) {
        var height = (MID - 1.5) * amp * r[3];
        var px, x, env, y;
        ctx.beginPath();
        for (px = 0; px <= W; px += 2) {
          x = (px / W) * 2 - 1;
          env = Math.pow(1 - x * x, 2);
          y = Math.sin(r[1] * Math.PI * x + phase * r[2]) * env;
          ctx.lineTo(px, MID - Math.abs(y) * height - 0.6);
        }
        for (px = W; px >= 0; px -= 2) {
          x = (px / W) * 2 - 1;
          env = Math.pow(1 - x * x, 2);
          y = Math.sin(r[1] * Math.PI * x + phase * r[2]) * env;
          ctx.lineTo(px, MID + Math.abs(y) * height + 0.6);
        }
        ctx.closePath();
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = r[0];
        ctx.shadowColor = r[0];
        ctx.shadowBlur = 6;
        ctx.fill();
      });
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(8, MID);
      ctx.lineTo(W - 8, MID);
      ctx.stroke();
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(drawWave);
    }
    function startWave() {
      if (!frame) frame = requestAnimationFrame(drawWave);
    }
    function stopWave() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    // ---- Timeline ----
    var tl = Timeline();
    var running = false;

    function reset() {
      alt.classList.remove("down");
      enter.classList.remove("down");
      term.classList.remove("is-listening");
      pill.dataset.state = "hidden";
      speaking = false;
      setWords(false);
      log.textContent = "";
    }

    function cycle() {
      reset();
      tl.at(700, function () {
        alt.classList.add("down");
      });
      tl.at(820, function () {
        pill.dataset.state = "rec";
        term.classList.add("is-listening");
        speaking = true;
        startWave();
      });
      tl.at(3700, function () {
        alt.classList.remove("down");
        speaking = false;
        pill.dataset.state = "work";
      });
      // Release: the prompt lands word by word, the pill leaves.
      words.forEach(function (w, i) {
        tl.at(4000 + i * 45, function () {
          w.classList.add("on");
          if (i === words.length - 1) term.classList.add("has-text");
        });
      });
      tl.at(4250, function () {
        pill.dataset.state = "hidden";
        term.classList.remove("is-listening");
      });
      tl.at(4700, stopWave);
      // Enter sends it.
      tl.at(5700, function () {
        enter.classList.add("down");
      });
      tl.at(5880, function () {
        enter.classList.remove("down");
        setWords(false);
        line("you", "> " + TEXT);
      });
      var work;
      tl.at(6250, function () {
        work = line(REPLY[0][0], REPLY[0][1] + "…");
      });
      REPLY.slice(1).forEach(function (r, i) {
        tl.at(7300 + i * 750, function () {
          if (i === 0 && work) work.remove();
          line(r[0], r[1]);
        });
      });
      tl.at(12200, cycle);
    }

    function start() {
      if (running) return;
      running = true;
      cycle();
    }
    function stop() {
      running = false;
      tl.clear();
      stopWave();
      reset();
    }
    function finished() {
      running = false;
      tl.clear();
      stopWave();
      reset();
      line("you", "> " + TEXT);
      REPLY.slice(1).forEach(function (r) {
        line(r[0], r[1]);
      });
    }

    whenVisible(demo, start, stop, finished);
  })();

  /* ------------------------------------------------------------------ */
  /* 2. Switching models on the Models page                              */
  /* ------------------------------------------------------------------ */
  (function () {
    var app = document.querySelector(".mapp");
    if (!app) return;

    var main = app.querySelector(".mapp-main");
    var rows = Array.prototype.slice.call(app.querySelectorAll(".mrow[data-id]"));
    var cursor = app.querySelector(".mcursor");
    var tl = Timeline();
    var running = false;
    var active = 0;

    function setActive(i, loading) {
      rows.forEach(function (row, j) {
        var state = row.querySelector(".mstate");
        row.classList.toggle("is-active", loading ? j === active : j === i);
        state.innerHTML = "";
        if (j === i && loading) {
          state.innerHTML = '<span class="spin"></span>Loading…';
        } else if (j === i) {
          state.textContent = "In use";
        }
      });
      if (!loading) active = i;
    }

    function pointAt(row) {
      var m = main.getBoundingClientRect();
      var r = row.getBoundingClientRect();
      var x = r.left - m.left + Math.min(150, r.width * 0.45);
      var y = r.top - m.top + r.height / 2 - 4;
      cursor.style.setProperty("--cx", x + "px");
      cursor.style.setProperty("--cy", y + "px");
    }

    function click(row) {
      cursor.classList.add("is-click");
      row.classList.add("is-press");
      setTimeout(function () {
        cursor.classList.remove("is-click");
        row.classList.remove("is-press");
      }, 180);
    }

    function switchTo(i, at) {
      tl.at(at, function () {
        pointAt(rows[i]);
      });
      tl.at(at + 800, function () {
        click(rows[i]);
        setActive(i, true);
      });
      tl.at(at + 1700, function () {
        setActive(i, false);
      });
    }

    function cycle() {
      var order = [1, 2, 0];
      order.forEach(function (i, n) {
        switchTo(i, 600 + n * 3000);
      });
      tl.at(600 + order.length * 3000, cycle);
    }

    function start() {
      if (running) return;
      running = true;
      setActive(active, false);
      cycle();
    }
    function stop() {
      running = false;
      tl.clear();
    }
    function finished() {
      stop();
      setActive(0, false);
      cursor.style.display = "none";
    }

    setActive(0, false);
    whenVisible(app, start, stop, finished);
  })();

  /* ------------------------------------------------------------------ */
  /* 3. Sections rise into view as you scroll                            */
  /* ------------------------------------------------------------------ */
  (function () {
    if (still.matches || !("IntersectionObserver" in window)) return;
    var els = document.querySelectorAll(
      "main h2, .demo, .row, .feature, .faq-list details, .cta .download"
    );
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    els.forEach(function (el) {
      // stagger siblings: grid cards by column, FAQ rows one after another
      var i = Array.prototype.indexOf.call(el.parentNode.children, el);
      if (el.matches(".feature")) el.style.setProperty("--d", (i % 3) * 90 + "ms");
      if (el.matches(".faq-list details")) el.style.setProperty("--d", Math.min(i, 6) * 60 + "ms");
      el.classList.add("reveal");
      io.observe(el);
    });
    document.documentElement.classList.add("reveal-on");
  })();
})();
