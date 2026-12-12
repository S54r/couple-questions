(function () {
  const deck = window.COUPLE_DECK || [];
  const cardEl = document.getElementById("active-card");
  if (!cardEl || !deck.length) return;

  const moodTagEl = document.getElementById("card-mood");
  const counterEl = document.getElementById("card-counter");
  const questionEl = document.getElementById("card-question");
  const followupWrap = document.getElementById("followup-wrap");
  const followupBtn = document.getElementById("followup-toggle");
  const followupText = document.getElementById("followup-text");
  const ritualEl = document.getElementById("card-ritual");
  const favBtn = document.getElementById("fav-btn");
  const shuffleBtn = document.getElementById("shuffle-btn");
  const shareBtn = document.getElementById("share-btn");
  const feedbackEl = document.getElementById("share-feedback");
  const sharedBanner = document.getElementById("shared-banner");
  const moodPills = Array.from(document.querySelectorAll("[data-mood]"));
  const ledgerEl = document.getElementById("question-ledger");
  const ledgerCountEl = document.getElementById("ledger-count");

  const FAV_KEY = "couple_deck_favorites_v1";
  let favorites = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
    if (Array.isArray(saved)) favorites = new Set(saved);
  } catch (_) {}

  let activeMood = "all";
  let currentCard = deck[11]; // Start on #12 ("What do you notice about me...")
  let seenIds = new Set();
  let feedbackTimer = null;

  function filteredDeck() {
    if (activeMood === "all") return deck;
    if (activeMood === "saved") {
      const saved = deck.filter((c) => favorites.has(c.id));
      return saved.length ? saved : deck;
    }
    return deck.filter((c) => c.mood === activeMood);
  }

  function saveFavorites() {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(favorites)));
    } catch (_) {}
  }

  function formatNum(n) {
    return String(n).padStart(2, "0");
  }

  function renderCard(card, animate = false) {
    currentCard = card;
    seenIds.add(card.id);

    const updateDom = () => {
      moodTagEl.textContent = card.mood;
      counterEl.textContent = `Card ${formatNum(card.id)} / ${deck.length}`;
      questionEl.textContent = card.text;
      followupText.textContent = card.followUp;
      ritualEl.textContent = card.ritual;
      followupWrap.classList.remove("is-open");
      followupBtn.setAttribute("aria-expanded", "false");
      followupBtn.textContent = "Go one layer deeper →";

      const isFav = favorites.has(card.id);
      favBtn.setAttribute("aria-pressed", String(isFav));
      favBtn.setAttribute("aria-label", isFav ? "Remove from saved favorites" : "Save question for tonight");
    };

    if (animate) {
      cardEl.classList.add("is-drawing");
      window.setTimeout(() => {
        updateDom();
        cardEl.classList.remove("is-drawing");
      }, 150);
    } else {
      updateDom();
    }
  }

  function drawNext() {
    const pool = filteredDeck();
    let remaining = pool.filter((c) => !seenIds.has(c.id));
    if (!remaining.length) {
      pool.forEach((c) => seenIds.delete(c.id));
      remaining = pool.filter((c) => c.id !== currentCard.id);
      if (!remaining.length) remaining = pool;
    }
    const next = remaining[Math.floor(Math.random() * remaining.length)];
    sharedBanner.classList.remove("is-visible");
    renderCard(next, true);
    history.replaceState(null, "", `#q=${next.id}`);
  }

  function showFeedback(msg) {
    feedbackEl.textContent = msg;
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { feedbackEl.textContent = ""; }, 3600);
  }

  async function shareCurrent() {
    const shareUrl = `${window.location.origin}${window.location.pathname}#q=${currentCard.id}`;
    const shareText = `Let's answer this one tonight: "${currentCard.text}"`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: "Couple Questions — Draw a Card Together",
          text: shareText,
          url: shareUrl
        });
        showFeedback("Shared with your partner.");
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      showFeedback(`Link copied (#q=${currentCard.id}) — paste it into a message to your partner.`);
    } catch (_) {
      window.prompt("Copy this link to send to your partner:", shareUrl);
    }
  }

  function renderLedger() {
    if (!ledgerEl) return;
    const pool = activeMood === "all" ? deck : deck.filter((c) => c.mood === activeMood);
    if (ledgerCountEl) ledgerCountEl.textContent = `${pool.length} questions`;

    ledgerEl.innerHTML = pool.map((c) => `
      <div class="q-row">
        <span class="q-num">${formatNum(c.id)}</span>
        <button type="button" class="q-text-btn" data-jump-id="${c.id}">${c.text}</button>
        <span class="q-tag">${c.mood}</span>
      </div>`).join("");

    ledgerEl.querySelectorAll("[data-jump-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = parseInt(btn.dataset.jumpId, 10);
        const found = deck.find((c) => c.id === id);
        if (found) {
          sharedBanner.classList.remove("is-visible");
          renderCard(found, true);
          history.replaceState(null, "", `#q=${found.id}`);
          cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    });
  }

  followupBtn.addEventListener("click", () => {
    const open = followupWrap.classList.toggle("is-open");
    followupBtn.setAttribute("aria-expanded", String(open));
    followupBtn.textContent = open ? "Hide follow-up prompt" : "Go one layer deeper →";
  });

  favBtn.addEventListener("click", () => {
    if (favorites.has(currentCard.id)) {
      favorites.delete(currentCard.id);
      showFeedback("Removed from tonight's saved cards.");
    } else {
      favorites.add(currentCard.id);
      showFeedback(`Saved Card #${formatNum(currentCard.id)} to this browser.`);
    }
    saveFavorites();
    favBtn.setAttribute("aria-pressed", String(favorites.has(currentCard.id)));
  });

  shuffleBtn.addEventListener("click", drawNext);
  shareBtn.addEventListener("click", shareCurrent);

  moodPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      activeMood = pill.dataset.mood;
      moodPills.forEach((p) => p.setAttribute("aria-pressed", p === pill ? "true" : "false"));
      const pool = filteredDeck();
      if (!pool.some((c) => c.id === currentCard.id)) {
        const pick = pool[0];
        renderCard(pick, true);
        history.replaceState(null, "", `#q=${pick.id}`);
      }
      renderLedger();
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === "ArrowRight") {
      drawNext();
    }
  });

  function loadFromHash(isInitial = false) {
    const m = (window.location.hash || "").match(/q=(\d+)/i);
    if (m) {
      const id = parseInt(m[1], 10);
      const found = deck.find((c) => c.id === id);
      if (found) {
        renderCard(found, !isInitial);
        if (isInitial) {
          sharedBanner.classList.add("is-visible");
        }
        return true;
      }
    }
    return false;
  }

  if (!loadFromHash(true)) {
    renderCard(deck[11], false);
  }
  renderLedger();
  window.addEventListener("hashchange", () => loadFromHash(false));
})();
