(function () {
  "use strict";

  var daysEl = document.getElementById("days");
  var hoursEl = document.getElementById("hours");
  var minutesEl = document.getElementById("minutes");
  var secondsEl = document.getElementById("seconds");
  var track = document.getElementById("newYearTrack");
  var unlockBtn = document.getElementById("soundUnlock");

  var trackStarted = false;
  var soundUnlocked = false;
  var nyEffectsDone = false;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function updateCountdown() {
    var now = new Date();
    var jan1 = new Date(now.getFullYear(), 0, 1);
    var jan2 = new Date(now.getFullYear(), 0, 2);
    var diff;

    if (now >= jan1 && now < jan2) {
      // Новый год наступил: весь день 1 января показываем нули
      diff = 0;
      var sinceNY = now.getTime() - jan1.getTime();
      // Эффекты — ровно в 00:00:00 (с запасом 2 минуты на открытую/спящую вкладку)
      if (sinceNY < 120000 && !nyEffectsDone) {
        nyEffectsDone = true;
        triggerNewYearEffects();
      }
    } else {
      var target = now < jan1 ? jan1 : new Date(now.getFullYear() + 1, 0, 1);
      diff = target.getTime() - now.getTime();
    }

    if (diff <= 0) {
      daysEl.textContent = "00";
      hoursEl.textContent = "00";
      minutesEl.textContent = "00";
      secondsEl.textContent = "00";
      return;
    }

    var totalSeconds = Math.floor(diff / 1000);
    var days = Math.floor(totalSeconds / 86400);
    var hours = Math.floor((totalSeconds % 86400) / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;

    daysEl.textContent = pad(days);
    hoursEl.textContent = pad(hours);
    minutesEl.textContent = pad(minutes);
    secondsEl.textContent = pad(seconds);
  }

  // Условие запуска трека: 31 декабря, время >= 23:59:01 и < 00:00:00 следующего дня.
  // Устойчиво к пропуску секунд: срабатывает в любой тик внутри окна.
  function shouldPlayTrack(now) {
    if (now.getMonth() !== 11 || now.getDate() !== 31) {
      return false;
    }
    var ms = now.getHours() * 3600000 + now.getMinutes() * 60000 + now.getSeconds() * 1000;
    var start = 23 * 3600000 + 59 * 60000 + 1 * 1000; // 23:59:01
    return ms >= start; // до полуночи 31-е ещё не закончилось
  }

  function tryStartTrack() {
    if (trackStarted) {
      return;
    }
    if (!shouldPlayTrack(new Date())) {
      return;
    }

    trackStarted = true;

    track.volume = 1.0;
    track.loop = false;

    var playPromise = track.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(function () {
          console.log("[new-year] Трек запущен.");
        })
        .catch(function (err) {
          console.warn(
            "[new-year] Не удалось запустить трек автоматически. " +
              "Возможно, браузер заблокировал автозапуск или файл " +
              "assets/audio/dinastiya.mp3 отсутствует. Ошибка:",
            err
          );
        });
    }
  }

  function tick() {
    updateCountdown();
    tryStartTrack();
  }

  // --- Разблокировка звука (первый клик пользователя) ---

  function hideUnlockHint() {
    if (unlockBtn) {
      unlockBtn.hidden = true;
    }
  }

  function unlockSound() {
    if (soundUnlocked) {
      return;
    }
    soundUnlocked = true;

    track.volume = 1.0;
    var p = track.play();
    if (p && typeof p.then === "function") {
      p.then(function () {
        track.pause();
        track.currentTime = 0;
        console.log("[new-year] Звук разблокирован.");
      }).catch(function (err) {
        console.warn(
          "[new-year] Не удалось разблокировать звук. " +
            "Проверьте, что файл assets/audio/dinastiya.mp3 на месте. Ошибка:",
          err
        );
      });
    } else {
      track.pause();
      track.currentTime = 0;
    }

    hideUnlockHint();
  }

  if (unlockBtn) {
    unlockBtn.addEventListener("click", unlockSound);
    unlockBtn.addEventListener("touchend", function (e) {
      e.preventDefault();
      unlockSound();
    });
  }

  // --- Отсутствующий файл: предупреждение в консоли, таймер продолжает работать ---

  if (track) {
    track.addEventListener("error", function () {
      console.warn(
        "[new-year] Аудиофайл assets/audio/dinastiya.mp3 не найден или не может быть " +
          "воспроизведён. Положите его в assets/audio/dinastiya.mp3. Таймер работает нормально."
      );
    });
  }

  // --- Ручная проверка звука из консоли ---

  window.__forcePlayNewYearTrack = function () {
    if (!track) {
      console.warn("[new-year] Аудиоэлемент не найден.");
      return Promise.resolve(false);
    }
    track.volume = 1.0;
    track.loop = false;
    var p = track.play();
    if (p && typeof p.then === "function") {
      return p
        .then(function () {
          console.log("[new-year] Трек воспроизводится (ручной запуск).");
          return true;
        })
        .catch(function (err) {
          console.warn(
            "[new-year] Ручной запуск не удался. Файл assets/audio/dinastiya.mp3 на месте? Ошибка:",
            err
          );
          return false;
        });
    }
    return Promise.resolve(true);
  };

  // ===== Новогодние эффекты: конфетти, салют и пламя с двух сторон =====
  var fxCanvas = document.getElementById("fx");
  var fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;
  var fxState = null;

  var FX_COLORS = ["#ff5252", "#ffd740", "#69f0ae", "#40c4ff", "#e040fb", "#ff8a65", "#ffffff"];
  var FX_FLAME_MS = 120000; // пламя с двух сторон горит 2 минуты
  var FX_FLAME_FADE_MS = 3000; // затем плавно гаснет
  var FX_FIREWORKS_MS = 45000; // салют стреляет 45 секунд

  function fxResize() {
    if (!fxCanvas) return;
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
  }
  fxResize();
  window.addEventListener("resize", fxResize);

  function makeConfetti(W, H) {
    var arr = [];
    for (var i = 0; i < 200; i++) {
      arr.push({
        x: Math.random() * W,
        y: -20 - Math.random() * H,
        vx: (Math.random() - 0.5) * 2,
        vy: 1.5 + Math.random() * 3.5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        w: 6 + Math.random() * 8,
        h: 8 + Math.random() * 10,
        sway: Math.random() * Math.PI * 2,
        color: FX_COLORS[(Math.random() * FX_COLORS.length) | 0]
      });
    }
    return arr;
  }

  function makeFlames(W, H) {
    var arr = [];
    for (var side = -1; side <= 1; side += 2) {
      for (var i = 0; i < 34; i++) {
        arr.push({
          side: side,
          y: Math.random() * (H + 200) - 100,
          r: 30 + Math.random() * 70,
          amp: 6 + Math.random() * 22,
          phase: Math.random() * Math.PI * 2,
          vy: 0.4 + Math.random() * 1.2
        });
      }
    }
    return arr;
  }

  function launchRocket(W, H) {
    var fromLeft = Math.random() < 0.5;
    return {
      x0: fromLeft ? Math.random() * W * 0.3 : W - Math.random() * W * 0.3,
      y0: H,
      tx: W * 0.15 + Math.random() * W * 0.7,
      ty: H * 0.1 + Math.random() * H * 0.35,
      t: 0,
      dur: 900 + Math.random() * 600,
      color: FX_COLORS[(Math.random() * FX_COLORS.length) | 0]
    };
  }

  function explode(fx, x, y, color) {
    var n = 40 + ((Math.random() * 25) | 0);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 1 + Math.random() * 4.5;
      fx.parts.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 900 + Math.random() * 900,
        age: 0,
        color: Math.random() < 0.3 ? color : FX_COLORS[(Math.random() * FX_COLORS.length) | 0]
      });
    }
  }

  function triggerNewYearEffects() {
    if (fxState) return;
    if (!fxCanvas || !fxCtx) {
      console.warn("[new-year] Canvas недоступен — новогодние эффекты не запустить.");
      return;
    }
    var W = fxCanvas.width;
    var H = fxCanvas.height;
    fxState = {
      start: performance.now(),
      confetti: makeConfetti(W, H),
      rockets: [launchRocket(W, H), launchRocket(W, H), launchRocket(W, H)],
      parts: [],
      flames: makeFlames(W, H),
      lastLaunch: 0
    };
    console.log("[new-year] Новогодние эффекты запущены: конфетти, салют, пламя с двух сторон!");
    requestAnimationFrame(fxFrame);
  }
  window.__forceNewYearEffects = triggerNewYearEffects;
  window.__fxDebug = function () {
    if (!fxState) return { state: null };
    return {
      state: "active",
      elapsed: Math.round(performance.now() - fxState.start),
      confetti: fxState.confetti.length,
      rockets: fxState.rockets.length,
      parts: fxState.parts.length,
      flames: fxState.flames.length
    };
  };

  function fxFrame(ts) {
    if (!fxState || !fxCtx) {
      fxState = null;
      return;
    }
    var ctx = fxCtx;
    var W = fxCanvas.width;
    var H = fxCanvas.height;
    var el = ts - fxState.start;
    ctx.clearRect(0, 0, W, H);

    // --- Пламя с двух сторон экрана ---
    if (el < FX_FLAME_MS + FX_FLAME_FADE_MS) {
      var fade = el > FX_FLAME_MS ? Math.max(0, 1 - (el - FX_FLAME_MS) / FX_FLAME_FADE_MS) : 1;
      ctx.globalCompositeOperation = "lighter";

      var gl = ctx.createLinearGradient(0, 0, 90, 0);
      gl.addColorStop(0, "rgba(255,90,0," + 0.35 * fade + ")");
      gl.addColorStop(1, "rgba(255,90,0,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(0, 0, 90, H);

      var gr = ctx.createLinearGradient(W, 0, W - 90, 0);
      gr.addColorStop(0, "rgba(255,90,0," + 0.35 * fade + ")");
      gr.addColorStop(1, "rgba(255,90,0,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(W - 90, 0, 90, H);

      for (var i = 0; i < fxState.flames.length; i++) {
        var f = fxState.flames[i];
        f.y -= f.vy;
        if (f.y < -f.r) f.y = H + f.r;
        var cx = f.side < 0
          ? 12 + Math.sin(ts / 250 + f.phase) * f.amp
          : W - 12 - Math.sin(ts / 250 + f.phase) * f.amp;
        var a = (0.3 + 0.25 * Math.sin(ts / 120 + f.phase)) * fade;
        if (a <= 0.01) continue;
        var g = ctx.createRadialGradient(cx, f.y, 0, cx, f.y, f.r);
        g.addColorStop(0, "rgba(255,230,150," + a + ")");
        g.addColorStop(0.45, "rgba(255,130,20," + a * 0.6 + ")");
        g.addColorStop(1, "rgba(255,40,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    }

    // --- Конфетти ---
    for (var c = fxState.confetti.length - 1; c >= 0; c--) {
      var p = fxState.confetti[c];
      p.y += p.vy;
      p.x += p.vx + Math.sin(ts / 300 + p.sway) * 0.7;
      p.rot += p.vr;
      if (p.y > H + 30) {
        fxState.confetti.splice(c, 1);
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }

    // --- Салют: запуск ракет ---
    if (el < FX_FIREWORKS_MS && ts - fxState.lastLaunch > 700 + Math.random() * 500) {
      fxState.rockets.push(launchRocket(W, H));
      fxState.lastLaunch = ts;
    }
    for (var r = fxState.rockets.length - 1; r >= 0; r--) {
      var rk = fxState.rockets[r];
      rk.t += 16.7;
      var pr = Math.min(1, rk.t / rk.dur);
      var ease = 1 - Math.pow(1 - pr, 2);
      var rx = rk.x0 + (rk.tx - rk.x0) * ease;
      var ry = rk.y0 + (rk.ty - rk.y0) * ease;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = rk.color;
      ctx.beginPath();
      ctx.arc(rx, ry, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = rk.color;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - (rk.tx - rk.x0) * 0.04, ry + (rk.y0 - rk.ty) * 0.07);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      if (pr >= 1) {
        explode(fxState, rk.tx, rk.ty, rk.color);
        fxState.rockets.splice(r, 1);
      }
    }

    // --- Искры взрывов ---
    ctx.globalCompositeOperation = "lighter";
    for (var q = fxState.parts.length - 1; q >= 0; q--) {
      var s = fxState.parts[q];
      s.age += 16.7;
      if (s.age >= s.life) {
        fxState.parts.splice(q, 1);
        continue;
      }
      s.vy += 0.045;
      s.vx *= 0.985;
      s.vy *= 0.985;
      s.x += s.vx;
      s.y += s.vy;
      ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // --- Остановка, когда всё отыграло ---
    if (
      el > FX_FLAME_MS + FX_FLAME_FADE_MS &&
      fxState.confetti.length === 0 &&
      fxState.rockets.length === 0 &&
      fxState.parts.length === 0
    ) {
      fxState = null;
      ctx.clearRect(0, 0, W, H);
      return;
    }
    requestAnimationFrame(fxFrame);
  }

  // Первый тик сразу, дальше с запасом каждые 250 мс.
  tick();
  setInterval(tick, 250);
})();
