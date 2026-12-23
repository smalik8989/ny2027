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

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function getTargetDate(now) {
    return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
  }

  function updateCountdown() {
    var now = new Date();
    var target = getTargetDate(now);
    var diff = target.getTime() - now.getTime();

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

  // Первый тик сразу, дальше с запасом каждые 250 мс.
  tick();
  setInterval(tick, 250);
})();
