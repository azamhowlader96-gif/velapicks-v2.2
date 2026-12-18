(function () {
  "use strict";

  const CFG = window.VELA_CONFIG || {};
  const LS_BACKUP_KEY = "vela_picks_backup_v2";
  const LS_GH_KEY = "vela_picks_gh_sync";
  const LS_LOCKOUT_KEY = "vela_picks_pin_lock";
  const LS_PAYOUT_NOTES = "vela_picks_payout_notes";

  let state = {
    currency: "USD",
    activeCategory: "All Picks",
    flashOnly: false,
    searchQuery: "",
    slideIndex: 0,
    slideTimer: null,
    adClicksThisSession: 0,
    data: {
      heroBanners: [],
      adNetworks: {},
      products: [],
      sponsoredAds: []
    }
  };

  const FALLBACK_IMG = "https://unsplash.com";

  function showToast(msg) {
    const box = document.getElementById("toastBox");
    if (!box) return;
    box.textContent = msg;
    box.style.display = "block";
    clearTimeout(box._t);
    box._t = setTimeout(() => { box.style.display = "none"; }, 3500);
  }

  // Self-Healing Multi-Layer Data Loader
  async function loadStoreData() {
    try {
      const res = await fetch("./data.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("Network fetch failed");
      const json = await res.json();
      if (!json || !Array.isArray(json.products)) throw new Error("Invalid schema");
      state.data = json;
      localStorage.setItem(LS_BACKUP_KEY, JSON.stringify(json));
    } catch (err) {
      const cached = localStorage.getItem(LS_BACKUP_KEY);
      if (cached) {
        try {
          state.data = JSON.parse(cached);
          showToast("Loaded from offline backup");
        } catch (e) {
          seedDefaultCatalog();
        }
      } else {
        seedDefaultCatalog();
      }
    }
    cleanExpiredAds();
  }

  function seedDefaultCatalog() {
    state.data = {
      heroBanners: [
        {
          image: "./hero1.jpg",
          fallback: "https://unsplash.com",
          badge: "ROYAL MEN'S COLLECTION",
          title: "Tailored Luxury & Timeless Style",
          subtitle: "Handpicked global & local menswear curated for modern gentlemen."
        },
        {
          image: "./hero2.jpg",
          fallback: "https://unsplash.com",
          badge: "EXECUTIVE ESSENTIALS",
          title: "Precision Watches & Italian Leather",
          subtitle: "Authentic timepieces and accessories from verified marketplaces."
        },
        {
          image: "./hero3.jpg",
          fallback: "https://unsplash.com",
          badge: "EXCLUSIVE DEALS",
          title: "Smart Tech & Signature Eyewear",
          subtitle: "Shop direct from Amazon, Daraz & official partner stores."
        }
      ],
      adNetworks: CFG.adNetworks || {},
      products: [
        {
          id: "vp-demo-1",
          title: "Royal Emerald Chronograph Watch",
          category: "Luxury Watches",
          priceUSD: 89,
          oldPriceUSD: 129,
          image: "https://unsplash.com",
          url: "https://amazon.com",
          marketplace: "Amazon",
          type: "affiliate",
          flash: true
        }
      ],
      sponsoredAds: []
    };
  }

  function cleanExpiredAds() {
    if (!Array.isArray(state.data.sponsoredAds)) state.data.sponsoredAds = [];
    const now = Date.now();
    state.data.sponsoredAds = state.data.sponsoredAds.filter(ad => !ad.expiresAt || ad.expiresAt > now);
  }

  // HTML5 Canvas Image Compressor for Mobile Gallery Uploads
  function compressImageFile(file, maxWidth = 650, quality = 0.72) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve("");
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => reject(new Error("Image load error"));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error("File read error"));
      reader.readAsDataURL(file);
    });
  }
  // Smart Affiliate Link Engine (Preserves Short Links, Auto-Tags Full Links)
  function buildSmartLink(rawUrl) {
    if (!rawUrl) return "#";
    const lower = rawUrl.toLowerCase();
    if (lower.includes("amzn.to/") || lower.includes("click.daraz") || lower.includes("bit.ly/")) {
      return rawUrl;
    }
    try {
      const u = new URL(rawUrl);
      const aff = CFG.affiliates || {};
      if (u.hostname.includes("amazon.") && aff.amazonTag) {
        u.searchParams.set("tag", aff.amazonTag);
      } else if (u.hostname.includes("daraz.") && aff.darazId) {
        u.searchParams.set("aff_id", aff.darazId);
      } else if (u.hostname.includes("aliexpress.") && aff.aliexpressId) {
        u.searchParams.set("aff_fcid", aff.aliexpressId);
      } else if (u.hostname.includes("ebay.") && aff.ebayCampaignId) {
        u.searchParams.set("campid", aff.ebayCampaignId);
      } else if (u.hostname.includes("rokomari.") && aff.rokomariId) {
        u.searchParams.set("ref", aff.rokomariId);
      }
      return u.toString();
    } catch (e) {
      return rawUrl;
    }
  }

  function formatPrice(usdVal, isFreeType) {
    const num = Number(usdVal) || 0;
    if (isFreeType || num <= 0) return "FREE OFFER";
    if (state.currency === "BDT") {
      const bdt = Math.round(num * (CFG.exchangeRateBDT || 120));
      return "৳" + bdt.toLocaleString("en-US");
    }
    return "$" + num.toFixed(num % 1 === 0 ? 0 : 2);
  }

  function detectInitialCurrency() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (tz.includes("Dhaka")) {
        state.currency = "BDT";
        const lbl = document.getElementById("currentCurrencyLabel");
        if (lbl) lbl.textContent = "BDT (৳)";
      }
    } catch (e) {}
  }

  // 3-Slide Continuous Hero Carousel
  function renderHeroCarousel() {
    const track = document.getElementById("heroSlidesTrack");
    const dotsBox = document.getElementById("heroDots");
    if (!track || !dotsBox) return;

    const slides = (state.data.heroBanners && state.data.heroBanners.length)
      ? state.data.heroBanners
      : [
          { image: "./hero1.jpg", fallback: FALLBACK_IMG, badge: "VELA PICKS", title: "Royal Luxury Menswear", subtitle: "Curated Global & Local Deals" }
        ];

    track.innerHTML = "";
    dotsBox.innerHTML = "";

    slides.forEach((s, idx) => {
      const slideEl = document.createElement("div");
      slideEl.className = "hero-slide";

      const img = document.createElement("img");
      img.src = s.image || s.fallback || FALLBACK_IMG;
      img.alt = s.title || "Men's Fashion Banner";
      img.onerror = function () {
        if (this.src !== (s.fallback || FALLBACK_IMG)) {
          this.src = s.fallback || FALLBACK_IMG;
        }
      };

      const overlay = document.createElement("div");
      overlay.className = "hero-overlay-content";

      const badge = document.createElement("span");
      badge.className = "hero-badge";
      badge.textContent = s.badge || "ROYAL MEN'S COLLECTION";

      const h2 = document.createElement("h2");
      h2.textContent = s.title || "Tailored Luxury & Timeless Style";

      const p = document.createElement("p");
      p.textContent = s.subtitle || "Verified global & local deals curated for you.";

      overlay.append(badge, h2, p);
      slideEl.append(img, overlay);
      track.appendChild(slideEl);

      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "slider-dot" + (idx === 0 ? " active" : "");
      dot.setAttribute("aria-label", "Slide " + (idx + 1));
      dot.addEventListener("click", () => goToSlide(idx));
      dotsBox.appendChild(dot);
    });

    startAutoSlide(slides.length);
  }

  function goToSlide(index) {
    const track = document.getElementById("heroSlidesTrack");
    const dots = document.querySelectorAll(".slider-dot");
    const total = dots.length;
    if (!track || total === 0) return;

    state.slideIndex = (index + total) % total;
    track.style.transform = `translateX(-${state.slideIndex * 100}%)`;
    dots.forEach((d, i) => d.classList.toggle("active", i === state.slideIndex));
  }

  function startAutoSlide(total) {
    clearInterval(state.slideTimer);
    if (total <= 1) return;
    state.slideTimer = setInterval(() => {
      goToSlide(state.slideIndex + 1);
    }, 4000);
  }

  function setupCarouselControls() {
    const prev = document.getElementById("heroPrevBtn");
    const next = document.getElementById("heroNextBtn");
    const slider = document.getElementById("heroSlider");
    if (prev) prev.addEventListener("click", () => goToSlide(state.slideIndex - 1));
    if (next) next.addEventListener("click", () => goToSlide(state.slideIndex + 1));

    if (slider) {
      let startX = 0;
      slider.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
      slider.addEventListener("touchend", (e) => {
        const diff = startX - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 40) {
          goToSlide(diff > 0 ? state.slideIndex + 1 : state.slideIndex - 1);
        }
      }, { passive: true });
    }
  }
  // Update Category Item Counts
  function updateCategoryCounts() {
    const products = state.data.products || [];
    document.querySelectorAll(".cat-pill").forEach((btn) => {
      const cat = btn.getAttribute("data-category");
      const countSpan = btn.querySelector(".cat-count");
      if (!countSpan) return;
      if (cat === "All Picks") {
        countSpan.textContent = products.length;
      } else {
        countSpan.textContent = products.filter(p => p.category === cat).length;
      }
    });
  }

  // Render Curated Products + In-Feed Native Ads after every 4th item
  function renderProducts() {
    const grid = document.getElementById("productGrid");
    const titleEl = document.getElementById("activeCategoryTitle");
    const countEl = document.getElementById("resultCountText");
    if (!grid) return;

    updateCategoryCounts();
    let list = (state.data.products || []).slice();

    if (state.activeCategory !== "All Picks") {
      list = list.filter(p => p.category === state.activeCategory);
    }
    if (state.flashOnly) {
      list = list.filter(p => Boolean(p.flash));
    }
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.toLowerCase();
      list = list.filter(p =>
        (p.title || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.marketplace || "").toLowerCase().includes(q)
      );
    }

    if (titleEl) titleEl.textContent = state.flashOnly ? "⚡ Flash Deals & Offers" : state.activeCategory;
    if (countEl) countEl.textContent = `${list.length} verified item(s)`;

    grid.innerHTML = "";
    if (list.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted-text";
      empty.textContent = "No items found in this filter. Try 'All Picks'.";
      grid.appendChild(empty);
      return;
    }

    list.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "product-card";

      const imgWrap = document.createElement("div");
      imgWrap.className = "product-img-wrap";

      const img = document.createElement("img");
      img.src = item.image || FALLBACK_IMG;
      img.alt = item.title || "Product";
      img.loading = "lazy";
      img.onerror = function () { this.src = FALLBACK_IMG; };

      const storeBadge = document.createElement("span");
      storeBadge.className = "badge-tag";
      storeBadge.textContent = item.marketplace || "Verified";
      imgWrap.append(img, storeBadge);

      if (item.flash) {
        const flashBadge = document.createElement("span");
        flashBadge.className = "badge-tag badge-flash";
        flashBadge.textContent = "⚡ DEAL";
        imgWrap.appendChild(flashBadge);
      }

      const info = document.createElement("div");
      info.className = "product-info";

      const h3 = document.createElement("h3");
      h3.className = "product-title";
      h3.textContent = item.title;

      const priceRow = document.createElement("div");
      priceRow.className = "price-row";

      const isFree = item.type === "cpa" || Number(item.priceUSD) <= 0;
      const curPrice = document.createElement("span");
      curPrice.className = "current-price";
      curPrice.textContent = formatPrice(item.priceUSD, isFree);
      priceRow.appendChild(curPrice);

      if (!isFree && Number(item.oldPriceUSD) > Number(item.priceUSD)) {
        const oldP = document.createElement("span");
        oldP.className = "old-price";
        oldP.textContent = formatPrice(item.oldPriceUSD, false);
        priceRow.appendChild(oldP);
      }

      const cta = document.createElement("a");
      cta.href = buildSmartLink(item.url);
      cta.target = "_blank";
      cta.rel = "noopener noreferrer sponsored";
      cta.className = "gold-solid-btn full-width";
      cta.style.textAlign = "center";
      cta.style.textDecoration = "none";
      cta.textContent = item.type === "cpa" ? "🎁 Claim Free Offer" : (item.type === "local" ? "💬 Order from Seller" : "View Deal →");

      info.append(h3, priceRow, cta);
      card.append(imgWrap, info);
      grid.appendChild(card);

      // Inject In-Feed Ad Card after every 4th product
      if ((index + 1) % 4 === 0) {
        const adCard = document.createElement("div");
        adCard.className = "product-card infeed-ad-card";
        renderAdSlotContent(adCard, "native");
        grid.appendChild(adCard);
      }
    });

    updateJsonLdSchema(list);
  }

  // Render Sponsored Partner Ads
  function renderSponsoredAds() {
    const sec = document.getElementById("sponsoredSection");
    const grid = document.getElementById("sponsoredGrid");
    if (!sec || !grid) return;

    const ads = state.data.sponsoredAds || [];
    if (ads.length === 0) {
      sec.style.display = "none";
      return;
    }
    sec.style.display = "block";
    grid.innerHTML = "";

    ads.forEach(ad => {
      const card = document.createElement("div");
      card.className = "glass-card";
      card.style.padding = "14px";
      card.innerHTML = "";

      const tag = document.createElement("span");
      tag.className = "pkg-badge";
      tag.textContent = "SPONSORED • " + (ad.brand || "Partner");

      const h4 = document.createElement("h4");
      h4.style.margin = "8px 0";
      h4.textContent = ad.headline || "";

      const link = document.createElement("a");
      link.href = ad.url || "#";
      link.target = "_blank";
      link.rel = "noopener noreferrer sponsored";
      link.className = "gold-outline-btn";
      link.style.display = "inline-block";
      link.style.textDecoration = "none";
      link.textContent = "Visit Offer →";

      card.append(tag, h4, link);
      grid.appendChild(card);
    });
  }

  // CPC / CPM Ad Network Injector with Click-Fraud Guard & Affiliate Fallback
  function initMonetizationAds() {
    const topSlot = document.getElementById("topAdSlot");
    const stickySlot = document.getElementById("stickyAdContent");
    if (topSlot) renderAdSlotContent(topSlot, "top");
    if (stickySlot) renderAdSlotContent(stickySlot, "sticky");

    const net = Object.assign({}, CFG.adNetworks, state.data.adNetworks);
    if (net.adsterraSocialBarUrl && !document.getElementById("vela-adsterra-social")) {
      const s = document.createElement("script");
      s.id = "vela-adsterra-social";
      s.src = net.adsterraSocialBarUrl;
      s.async = true;
      document.body.appendChild(s);
    }
    if (net.monetagScriptUrl && !document.getElementById("vela-monetag-script")) {
      const m = document.createElement("script");
      m.id = "vela-monetag-script";
      m.src = net.monetagScriptUrl;
      m.async = true;
      document.body.appendChild(m);
    }
  }

  function renderAdSlotContent(container, slotType) {
    const net = Object.assign({}, CFG.adNetworks, state.data.adNetworks);
    // Click-Fraud Guard: limit excessive rapid clicks per session
    container.addEventListener("click", () => {
      state.adClicksThisSession++;
      if (state.adClicksThisSession > 8) {
        container.style.pointerEvents = "none";
      }
    });

    if (slotType === "top" && net.adsterraTopBannerCode) {
      container.innerHTML = net.adsterraTopBannerCode;
      return;
    }
    if (slotType === "native" && net.adsterraNativeCode) {
      container.innerHTML = net.adsterraNativeCode;
      return;
    }

    // Smart Gold Affiliate Fallback Banner
    const fallbacks = CFG.fallbackBanners || [];
    const pick = fallbacks[slotType === "sticky" ? 1 : 0] || fallbacks[0];
    if (!pick) return;

    const wrap = document.createElement("div");
    wrap.className = "fallback-banner-box";

    const txt = document.createElement("div");
    const strong = document.createElement("strong");
    strong.className = "gold-text";
    strong.textContent = pick.title;
    const sub = document.createElement("p");
    sub.className = "muted-text";
    sub.textContent = pick.subtitle;
    txt.append(strong, sub);

    const btn = document.createElement("a");
    btn.href = pick.url;
    btn.target = "_blank";
    btn.rel = "noopener noreferrer sponsored";
    btn.className = "gold-solid-btn";
    btn.style.textDecoration = "none";
    btn.textContent = pick.cta;

    wrap.append(txt, btn);
    container.innerHTML = "";
    container.appendChild(wrap);
  }
  // Web Crypto SHA-256 Hashing for Owner PIN
  async function sha256Hex(text) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
  }

  // Brute-Force PIN Protection (5 attempts -> 15 min lockout)
  function checkPinLockout() {
    try {
      const raw = localStorage.getItem(LS_LOCKOUT_KEY);
      if (!raw) return { locked: false, attempts: 0 };
      const info = JSON.parse(raw);
      if (info.lockedUntil && Date.now() < info.lockedUntil) {
        const minsLeft = Math.ceil((info.lockedUntil - Date.now()) / 60000);
        return { locked: true, minsLeft, attempts: info.attempts || 5 };
      }
      if (info.lockedUntil && Date.now() >= info.lockedUntil) {
        localStorage.removeItem(LS_LOCKOUT_KEY);
        return { locked: false, attempts: 0 };
      }
      return { locked: false, attempts: info.attempts || 0 };
    } catch (e) {
      return { locked: false, attempts: 0 };
    }
  }

  function recordFailedPin() {
    const status = checkPinLockout();
    const nextAttempts = status.attempts + 1;
    const maxAttempts = CFG.maxPinAttempts || 5;
    if (nextAttempts >= maxAttempts) {
      const lockMs = (CFG.lockoutMinutes || 15) * 60 * 1000;
      localStorage.setItem(LS_LOCKOUT_KEY, JSON.stringify({
        attempts: nextAttempts,
        lockedUntil: Date.now() + lockMs
      }));
    } else {
      localStorage.setItem(LS_LOCKOUT_KEY, JSON.stringify({ attempts: nextAttempts }));
    }
  }

  // GitHub REST API Direct Auto-Publisher (Zero Manual Code Editing)
  async function publishDataToGithub(commitMsg) {
    state.data.updatedAt = new Date().toISOString();
    localStorage.setItem(LS_BACKUP_KEY, JSON.stringify(state.data));

    const ghRaw = localStorage.getItem(LS_GH_KEY);
    if (!ghRaw) {
      showToast("Saved locally! Set up GitHub Sync tab to publish live.");
      return false;
    }

    let gh;
    try { gh = JSON.parse(ghRaw); } catch (e) { return false; }
    if (!gh.owner || !gh.repo || !gh.token) {
      showToast("Missing GitHub credentials in Sync tab.");
      return false;
    }

    const apiUrl = `https://github.com{encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents/data.json`;
    const headers = {
      "Authorization": `Bearer ${gh.token}`,
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json"
    };

    try {
      showToast("Syncing live to GitHub...");
      let sha = undefined;
      const getRes = await fetch(apiUrl + "?t=" + Date.now(), { headers });
      if (getRes.ok) {
        const fileData = await getRes.json();
        sha = fileData.sha;
      }

      const jsonStr = JSON.stringify(state.data, null, 2);
      const base64Content = btoa(unescape(encodeURIComponent(jsonStr)));

      const putRes = await fetch(apiUrl, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: commitMsg || "Update VELA PICKS catalog via Owner Panel",
          content: base64Content,
          sha: sha
        })
      });

      if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        throw new Error(errData.message || "GitHub API Error " + putRes.status);
      }

      showToast("✅ Published LIVE to GitHub!");
      return true;
    } catch (err) {
      showToast("⚠️ GitHub Sync Failed: " + err.message);
      return false;
    }
  }

  // Render Owner Panel Lists & Payout Hub
  function refreshOwnerDashboard() {
    renderOwnerProducts();
    renderOwnerSponsored();
    renderPayoutHub();
    populateViralDropdown();
    loadSavedSettingsIntoForms();
  }

  function renderOwnerProducts() {
    const listBox = document.getElementById("ownerProductList");
    if (!listBox) return;
    listBox.innerHTML = "";

    (state.data.products || []).forEach((p, idx) => {
      const row = document.createElement("div");
      row.className = "manage-item";

      const label = document.createElement("span");
      label.textContent = `${p.title} (${p.category})`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        state.data.products.splice(idx, 1);
        renderProducts();
        renderOwnerProducts();
        await publishDataToGithub("Remove item: " + p.title);
      });

      row.append(label, delBtn);
      listBox.appendChild(row);
    });
  }

  function renderOwnerSponsored() {
    const box = document.getElementById("ownerSponsoredList");
    if (!box) return;
    box.innerHTML = "";

    (state.data.sponsoredAds || []).forEach((ad, idx) => {
      const row = document.createElement("div");
      row.className = "manage-item";

      const label = document.createElement("span");
      label.textContent = `${ad.brand}: ${ad.headline}`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", async () => {
        state.data.sponsoredAds.splice(idx, 1);
        renderSponsoredAds();
        renderOwnerSponsored();
        await publishDataToGithub("Remove sponsored ad: " + ad.brand);
      });

      row.append(label, delBtn);
      box.appendChild(row);
    });
  }

  function renderPayoutHub() {
    const grid = document.getElementById("payoutDashboardLinks");
    if (grid) {
      grid.innerHTML = "";
      (CFG.payoutDashboards || []).forEach(dash => {
        const a = document.createElement("a");
        a.href = dash.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.className = "payout-card";

        const title = document.createElement("strong");
        title.className = "gold-text";
        title.textContent = dash.name + " ↗";

        const note = document.createElement("p");
        note.className = "muted-text";
        note.style.fontSize = "0.75rem";
        note.textContent = dash.note;

        a.append(title, note);
        grid.appendChild(a);
      });
    }
    renderPayoutNotes();
  }

  function renderPayoutNotes() {
    const list = document.getElementById("payoutNotesList");
    if (!list) return;
    list.innerHTML = "";
    let notes = [];
    try { notes = JSON.parse(localStorage.getItem(LS_PAYOUT_NOTES) || "[]"); } catch (e) {}

    notes.forEach((n, idx) => {
      const row = document.createElement("div");
      row.className = "manage-item";
      const span = document.createElement("span");
      span.textContent = n;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "delete-btn";
      btn.textContent = "×";
      btn.addEventListener("click", () => {
        notes.splice(idx, 1);
        localStorage.setItem(LS_PAYOUT_NOTES, JSON.stringify(notes));
        renderPayoutNotes();
      });
      row.append(span, btn);
      list.appendChild(row);
    });
  }

  function loadSavedSettingsIntoForms() {
    const net = Object.assign({}, CFG.adNetworks, state.data.adNetworks);
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ""; };
    setVal("cfgAdsterraTop", net.adsterraTopBannerCode);
    setVal("cfgAdsterraNative", net.adsterraNativeCode);
    setVal("cfgAdsterraSocial", net.adsterraSocialBarUrl);
    setVal("cfgMonetagUrl", net.monetagScriptUrl);
    setVal("cfgAdsenseClient", net.adsenseClient);

    try {
      const gh = JSON.parse(localStorage.getItem(LS_GH_KEY) || "{}");
      setVal("ghOwner", gh.owner);
      setVal("ghRepo", gh.repo);
      setVal("ghToken", gh.token);
    } catch (e) {}
  }

  // Viral Marketing & Free Social Traffic Generator
  function populateViralDropdown() {
    const sel = document.getElementById("viralProductSelect");
    if (!sel) return;
    sel.innerHTML = "";
    (state.data.products || []).forEach(p => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.title} (${formatPrice(p.priceUSD, p.type === "cpa")})`;
      sel.appendChild(opt);
    });
  }

  function generateViralCaption() {
    const sel = document.getElementById("viralProductSelect");
    const out = document.getElementById("viralOutputBox");
    if (!sel || !out) return;

    const item = (state.data.products || []).find(p => p.id === sel.value) || (state.data.products || [])[0];
    if (!item) return;

    const siteLink = CFG.siteUrl || window.location.href;
    const priceLabel = formatPrice(item.priceUSD, item.type === "cpa");

    out.value =
      `✨ ${item.title} — ${priceLabel}!\n` +
      `🔥 Verified Deal on ${item.marketplace || "VELA PICKS"}!\n` +
      `👉 Grab it now: ${siteLink}\n\n` +
      `🇧🇩 সেরা মানের কালেকশন ও দারুণ অফার পেতে এখনই ভিজিট করুন: ${siteLink}\n\n` +
      `#VELAPICKS #MensFashion #LuxuryStyle #SmartDeals #AmazonFinds #DarazBD #OnlineShopping`;
  }

  // Dynamic JSON-LD Product Schema for Google SEO
  function updateJsonLdSchema(items) {
    const schemaTag = document.getElementById("dynamic-schema");
    if (!schemaTag) return;
    const schema = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": "VELA PICKS Curated Collection",
      "itemListElement": items.slice(0, 10).map((p, idx) => ({
        "@type": "ListItem",
        "position": idx + 1,
        "name": p.title,
        "url": CFG.siteUrl || window.location.href
      }))
    };
    schemaTag.textContent = JSON.stringify(schema);
  }

  // Bind All Owner Panel & Advertise Forms
  function setupOwnerAndModalEvents() {
    // PIN Unlock Handler
    const pinForm = document.getElementById("ownerPinForm");
    if (pinForm) {
      pinForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const errEl = document.getElementById("pinErrorMsg");
        const lockStatus = checkPinLockout();
        if (lockStatus.locked) {
          if (errEl) errEl.textContent = `Too many failed attempts. Locked for ${lockStatus.minsLeft} min(s).`;
          return;
        }

        const rawPin = (document.getElementById("ownerPinInput").value || "").trim();
        const hashed = await sha256Hex(rawPin);
        if (hashed === CFG.ownerPinHash) {
          localStorage.removeItem(LS_LOCKOUT_KEY);
          if (errEl) errEl.textContent = "";
          document.getElementById("ownerLoginView").style.display = "none";
          document.getElementById("ownerDashboardView").style.display = "block";
          refreshOwnerDashboard();
        } else {
          recordFailedPin();
          if (errEl) errEl.textContent = "Invalid Security PIN!";
        }
      });
    }

    // Owner Tabs Switcher
    document.querySelectorAll(".owner-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".owner-tab").forEach(t => t.classList.remove("active"));
        document.querySelectorAll(".owner-tab-pane").forEach(p => p.classList.remove("active"));
        tab.classList.add("active");
        const target = document.getElementById(tab.getAttribute("data-tab"));
        if (target) target.classList.add("active");
      });
    });

    // Add Product / CPA / Local Seller Form
    const addProdForm = document.getElementById("addProductForm");
    if (addProdForm) {
      addProdForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fileInput = document.getElementById("prodImageFile");
        const urlInput = document.getElementById("prodImageUrl").value.trim();
        let imgData = urlInput || FALLBACK_IMG;

        if (fileInput && fileInput.files && fileInput.files[0]) {
          try {
            imgData = await compressImageFile(fileInput.files[0], 650, 0.72);
          } catch (err) {
            showToast("Image compression fallback used");
          }
        }

        const newItem = {
          id: "vp-" + Date.now(),
          title: document.getElementById("prodTitle").value.trim(),
          category: document.getElementById("prodCategory").value,
          type: document.getElementById("prodType").value,
          priceUSD: parseFloat(document.getElementById("prodPrice").value) || 0,
          oldPriceUSD: parseFloat(document.getElementById("prodOldPrice").value) || 0,
          url: document.getElementById("prodUrl").value.trim(),
          marketplace: document.getElementById("prodMarketplace").value.trim() || "Verified",
          image: imgData,
          flash: document.getElementById("prodFlash").checked
        };

        state.data.products.unshift(newItem);
        addProdForm.reset();
        renderProducts();
        refreshOwnerDashboard();
        await publishDataToGithub("Add item: " + newItem.title);
      });
    }

    // Save CPC/CPM Ad Network Keys
    const adNetForm = document.getElementById("adNetworkForm");
    if (adNetForm) {
      adNetForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        state.data.adNetworks = {
          adsterraTopBannerCode: document.getElementById("cfgAdsterraTop").value.trim(),
          adsterraNativeCode: document.getElementById("cfgAdsterraNative").value.trim(),
          adsterraSocialBarUrl: document.getElementById("cfgAdsterraSocial").value.trim(),
          monetagScriptUrl: document.getElementById("cfgMonetagUrl").value.trim(),
          adsenseClient: document.getElementById("cfgAdsenseClient").value.trim()
        };
        initMonetizationAds();
        await publishDataToGithub("Update CPC/CPM Ad Network settings");
      });
    }

    // Update 3-Slide Hero Banners from Gallery
    const heroForm = document.getElementById("heroBannerForm");
    if (heroForm) {
      heroForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const idx = parseInt(document.getElementById("heroSlideIndex").value, 10) || 0;
        const fileEl = document.getElementById("heroSlideFile");
        const titleVal = document.getElementById("heroSlideTitle").value.trim();
        if (!fileEl || !fileEl.files || !fileEl.files[0]) return;

        const compressed = await compressImageFile(fileEl.files[0], 1100, 0.78);
        if (!Array.isArray(state.data.heroBanners)) state.data.heroBanners = [];
        while (state.data.heroBanners.length <= idx) {
          state.data.heroBanners.push({ fallback: FALLBACK_IMG, badge: "VELA PICKS", title: "Royal Menswear", subtitle: "Curated Luxury" });
        }
        state.data.heroBanners[idx].image = compressed;
        if (titleVal) state.data.heroBanners[idx].title = titleVal;

        heroForm.reset();
        renderHeroCarousel();
        await publishDataToGithub("Update Hero Slide " + (idx + 1));
      });
    }

    // Save GitHub Credentials Locally
    const ghForm = document.getElementById("githubSyncForm");
    if (ghForm) {
      ghForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const creds = {
          owner: document.getElementById("ghOwner").value.trim(),
          repo: document.getElementById("ghRepo").value.trim(),
          token: document.getElementById("ghToken").value.trim()
        };
        localStorage.setItem(LS_GH_KEY, JSON.stringify(creds));
        const st = document.getElementById("ghStatusMsg");
        if (st) st.textContent = "✅ GitHub credentials saved safely in your browser!";
        showToast("GitHub Sync Ready!");
      });
    }

    // Payout Notes & Viral Generator Buttons
    const addNoteBtn = document.getElementById("addPayoutNoteBtn");
    if (addNoteBtn) {
      addNoteBtn.addEventListener("click", () => {
        const inp = document.getElementById("payoutNoteInput");
        if (!inp || !inp.value.trim()) return;
        let notes = [];
        try { notes = JSON.parse(localStorage.getItem(LS_PAYOUT_NOTES) || "[]"); } catch (e) {}
        notes.unshift(new Date().toLocaleDateString() + " — " + inp.value.trim());
        localStorage.setItem(LS_PAYOUT_NOTES, JSON.stringify(notes));
        inp.value = "";
        renderPayoutNotes();
      });
    }

    const genViral = document.getElementById("generateViralBtn");
    if (genViral) genViral.addEventListener("click", generateViralCaption);

    const copyViral = document.getElementById("copyViralBtn");
    if (copyViral) {
      copyViral.addEventListener("click", () => {
        const box = document.getElementById("viralOutputBox");
        if (box && box.value) {
          navigator.clipboard.writeText(box.value);
          showToast("📋 Caption copied to clipboard!");
        }
      });
    }

    const repairBtn = document.getElementById("autoRepairBtn");
    if (repairBtn) {
      repairBtn.addEventListener("click", async () => {
        localStorage.removeItem(LS_BACKUP_KEY);
        await loadStoreData();
        renderHeroCarousel();
        renderProducts();
        renderSponsoredAds();
        initMonetizationAds();
        showToast("🛠️ Self-Healing Auto-Repair Completed!");
      });
    }

    // Self-Serve Advertise Form (With Honeypot Anti-Spam)
    const advForm = document.getElementById("advertiseForm");
    if (advForm) {
      advForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (document.getElementById("adHoneypot").value) return;
        const days = parseInt(document.getElementById("adDuration").value, 10) || 7;
        const newAd = {
          brand: document.getElementById("adBrandName").value.trim(),
          headline: document.getElementById("adHeadline").value.trim(),
          url: document.getElementById("adTargetUrl").value.trim(),
          expiresAt: Date.now() + days * 24 * 60 * 60 * 1000
        };
        state.data.sponsoredAds.unshift(newAd);
        advForm.reset();
        document.getElementById("advertiseModal").classList.remove("open");
        renderSponsoredAds();
        await publishDataToGithub("New partner spotlight: " + newAd.brand);
      });
    }
  }

  // Public UI Events (Filters, Currency, Modals, 24/7 Concierge)
  function setupPublicEvents() {
    document.querySelectorAll(".cat-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".cat-pill").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        state.activeCategory = btn.getAttribute("data-category");
        renderProducts();
      });
    });

    const flashBtn = document.getElementById("flashFilterBtn");
    if (flashBtn) {
      flashBtn.addEventListener("click", () => {
        state.flashOnly = !state.flashOnly;
        flashBtn.classList.toggle("active", state.flashOnly);
        renderProducts();
      });
    }

    const searchInp = document.getElementById("searchInput");
    if (searchInp) {
      searchInp.addEventListener("input", (e) => {
        state.searchQuery = e.target.value || "";
        renderProducts();
      });
    }

    const currBtn = document.getElementById("currencyToggleBtn");
    if (currBtn) {
      currBtn.addEventListener("click", () => {
        state.currency = state.currency === "USD" ? "BDT" : "USD";
        document.getElementById("currentCurrencyLabel").textContent = state.currency === "USD" ? "USD ($)" : "BDT (৳)";
        renderProducts();
      });
    }

    // Modal Open/Close
    const bindOpen = (btnId, modalId) => {
      const b = document.getElementById(btnId);
      const m = document.getElementById(modalId);
      if (b && m) b.addEventListener("click", () => m.classList.add("open"));
    };
    bindOpen("openAdvertiseBtn", "advertiseModal");
    bindOpen("openOwnerBtn", "ownerModal");

    document.querySelectorAll(".close-modal-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-close");
        if (id) document.getElementById(id).classList.remove("open");
      });
    });

    const closeSticky = document.getElementById("closeStickyAdBtn");
    if (closeSticky) {
      closeSticky.addEventListener("click", () => {
        document.getElementById("stickyBottomAd").style.display = "none";
      });
    }

    // 24/7 Bilingual Concierge
    const cFab = document.getElementById("conciergeToggleBtn");
    const cBox = document.getElementById("conciergeBox");
    const cClose = document.getElementById("closeConciergeBtn");
    const cMsgs = document.getElementById("conciergeMessages");
    if (cFab && cBox) cFab.addEventListener("click", () => cBox.classList.toggle("open"));
    if (cClose && cBox) cClose.addEventListener("click", () => cBox.classList.remove("open"));

    document.querySelectorAll(".quick-help-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!cMsgs) return;
        const topic = btn.getAttribute("data-topic");
        const msg = document.createElement("div");
        msg.className = "bot-msg";
        if (topic === "amazon") {
          msg.innerHTML = 'For Amazon orders & returns, visit the official <a href="https://amazon.com" target="_blank" class="gold-link">Amazon Help Center</a>.';
        } else if (topic === "daraz") {
          msg.innerHTML = 'দারাজ অর্ডার বা ডেলিভারি সহায়তার জন্য সরাসরি <a href="https://daraz.com.bd" target="_blank" class="gold-link">Daraz BD Help Center</a>-এ যোগাযোগ করুন।';
        } else {
          msg.innerHTML = '<strong>Refund Policy:</strong> VELA PICKS never collects payments. All refunds are processed 100% by the official store where you completed checkout.';
        }
        cMsgs.appendChild(msg);
        cMsgs.scrollTop = cMsgs.scrollHeight;
      });
    });
  }

  // Initialize VELA PICKS PWA
  document.addEventListener("DOMContentLoaded", async () => {
    detectInitialCurrency();
    setupCarouselControls();
    setupPublicEvents();
    setupOwnerAndModalEvents();
    await loadStoreData();
    renderHeroCarousel();
    renderProducts();
    renderSponsoredAds();
    initMonetizationAds();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  });
})();
