/* Main application: rendering, routing, language, theme, motion, lightbox. */
window.App = (function () {
  var lang = "en";
  var els = {};

  /* ---------- helpers ---------- */
  function t(key) {
    var d = window.I18N[lang] || window.I18N.en;
    return (d && d[key] != null) ? d[key] : (window.I18N.en[key] || key);
  }
  function L(obj) {
    if (obj == null) return "";
    if (typeof obj === "string") return obj;
    return obj[lang] || obj.en || obj.ru || obj.uz || "";
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function nl2p(s) {
    return String(s || "").split(/\n{2,}/).map(function (p) {
      return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>";
    }).join("");
  }
  function arrow() { return '<span class="arrow" aria-hidden="true">→</span>'; }

  /* ---------- language & theme ---------- */
  function setLang(l) {
    lang = l;
    try { localStorage.setItem("fx_lang", l); } catch (e) {}
    document.documentElement.setAttribute("lang", l);
    applyI18n();
    renderView();
    updateLangButtons();
  }
  function updateLangButtons() {
    document.querySelectorAll("[data-lang-btn]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-lang-btn") === lang ? "true" : "false");
    });
  }
  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("fx_theme", theme); } catch (e) {}
    var mt = document.getElementById("themeIcon");
    if (mt) mt.textContent = theme === "dark" ? "☀" : "☾";
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    setTheme(cur === "dark" ? "light" : "dark");
  }

  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
    });
  }

  /* ---------- reveal on scroll ---------- */
  var io;
  function initReveal(root) {
    if (!("IntersectionObserver" in window)) {
      (root || document).querySelectorAll(".reveal").forEach(function (e) { e.classList.add("in"); });
      return;
    }
    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            var bars = en.target.querySelectorAll(".skill-bar > i, .lang-bar > i");
            bars.forEach(function (b) { b.style.width = b.getAttribute("data-w"); });
            io.unobserve(en.target);
          }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    }
    (root || document).querySelectorAll(".reveal").forEach(function (e) { io.observe(e); });
  }

  /* ---------- routing ---------- */
  function parseRoute() {
    var h = location.hash || "";
    if (/^#\/?admin/i.test(h) || /\/admin\/?$/.test(location.pathname)) return { name: "admin" };
    var m = h.match(/^#\/project\/(.+)$/);
    if (m) return { name: "project", id: decodeURIComponent(m[1]) };
    return { name: "home" };
  }
  function go(hash) { location.hash = hash; }

  function router() {
    var r = parseRoute();
    if (r.name === "admin") {
      document.getElementById("view").style.display = "none";
      window.Admin.open();
    } else {
      window.Admin.close();
      document.getElementById("view").style.display = "";
      renderView(r);
      window.scrollTo({ top: r.name === "project" ? 0 : window.scrollY, behavior: "auto" });
      if (r.name === "project") window.scrollTo(0, 0);
    }
  }

  /* ---------- view rendering ---------- */
  function renderView(r) {
    r = r || parseRoute();
    var view = document.getElementById("view");
    if (!view) return;
    if (r.name === "project") view.innerHTML = renderProjectDetail(r.id);
    else view.innerHTML = renderHome();
    initReveal(view);
    document.querySelector(".nav").style.display = "";
  }

  function renderHome() {
    var d = window.Store.get();
    return (
      renderHero(d) +
      renderAbout(d) +
      renderProjects(d) +
      renderSkills(d) +
      renderCerts(d) +
      renderContact(d)
    );
  }

  function renderHero(d) {
    var name = esc(d.profile.name);
    var parts = name.split(" ");
    var nameHtml = parts.length > 1
      ? parts[0] + '<br><span class="accent">' + parts.slice(1).join(" ") + "</span>"
      : name;
    return '' +
    '<header class="hero" id="top">' +
      '<div class="hero__grid" aria-hidden="true"></div>' +
      '<svg class="hero__plot" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">' +
        '<line class="axis" x1="60" y1="540" x2="1160" y2="540"></line>' +
        '<line class="axis" x1="60" y1="60" x2="60" y2="540"></line>' +
        '<polyline class="series" points="60,470 210,430 360,450 510,360 660,300 810,330 960,210 1110,150"></polyline>' +
        '<circle class="pt" cx="960" cy="210" r="8"></circle>' +
      '</svg>' +
      '<div class="wrap hero__inner">' +
        '<div class="hero__meta reveal">' +
          '<span><b>●</b> ' + esc(t("hero_available")) + '</span>' +
          '<span>' + esc(t("hero_based")) + ': <b>' + esc(L(d.profile.location)) + '</b></span>' +
        '</div>' +
        '<h1 class="reveal">' + nameHtml + '</h1>' +
        '<div class="hero__role reveal">' + esc(L(d.profile.role)) + '</div>' +
        '<p class="hero__value reveal">' + esc(L(d.profile.tagline)) + '</p>' +
        '<div class="hero__cta reveal">' +
          '<a class="btn" data-scroll="contact" href="#">' + esc(t("cta_contact")) + arrow() + '</a>' +
          '<a class="btn btn--ghost" data-scroll="projects" href="#">' + esc(t("cta_projects")) + '</a>' +
        '</div>' +
      '</div>' +
    '</header>';
  }

  function renderAbout(d) {
    var bio = (d.about.bio && d.about.bio[lang]) || d.about.bio.en || [];
    var bioHtml = bio.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
    var stats = d.about.highlights.map(function (h) {
      return '<div class="card-stat"><div class="k">' + esc(t(h.key)) + '</div><div class="v">' + esc(L(h.value)) + "</div></div>";
    }).join("");
    var chips = d.about.focusChips.map(function (c) { return '<span class="chip">' + esc(L(c)) + "</span>"; }).join("");
    return '' +
    '<section class="section" id="about">' +
      '<div class="wrap about__grid">' +
        '<div class="about__bio reveal">' +
          '<div class="section__head">' +
            '<span class="eyebrow"><span class="idx">// 01</span> ' + esc(t("about_eye")) + '</span>' +
          '</div>' +
          bioHtml +
          '<div class="about__philosophy">“' + esc(L(d.about.philosophy)) + '”</div>' +
          '<div class="chips">' + chips + '</div>' +
        '</div>' +
        '<aside class="about__side reveal">' + stats + '</aside>' +
      '</div>' +
    '</section>';
  }

  function renderProjects(d) {
    var cards = d.projects.map(function (p, i) {
      var n = String(i + 1).padStart(2, "0");
      var tech = p.tech.map(function (tg) { return '<span class="tech-tag">' + esc(tg) + "</span>"; }).join("");
      var img = p.image || (p.images && p.images[0]) || "assets/avatar.svg";
      return '' +
      '<article class="proj-card reveal" data-open="' + esc(p.id) + '" tabindex="0" role="button">' +
        '<div class="proj-card__media"><span class="proj-card__no">' + n + '</span>' +
          '<img src="' + esc(img) + '" alt="' + esc(L(p.title)) + '" loading="lazy"></div>' +
        '<div class="proj-card__body">' +
          '<h3 class="proj-card__title">' + esc(L(p.title)) + "</h3>" +
          '<p class="proj-card__sum">' + esc(L(p.summary)) + "</p>" +
          '<div class="proj-card__tech">' + tech + "</div>" +
          '<span class="proj-card__open">' + esc(t("open_case")) + " " + arrow() + "</span>" +
        "</div>" +
      "</article>";
    }).join("");
    return '' +
    '<section class="section" id="projects">' +
      '<div class="wrap">' +
        '<div class="section__head reveal">' +
          '<span class="eyebrow"><span class="idx">// 02</span> ' + esc(t("projects_eye")) + "</span>" +
          '<h2 class="section__title">' + esc(t("projects_title")) + "</h2>" +
          '<p class="section__lede">' + esc(t("projects_lede")) + "</p>" +
        "</div>" +
        '<div class="proj-grid">' + cards + "</div>" +
      "</div>" +
    "</section>";
  }

  function renderProjectDetail(id) {
    var d = window.Store.get();
    var p = d.projects.filter(function (x) { return x.id === id; })[0];
    if (!p) return '<section class="section wrap"><a class="back-link" data-home href="#">' + arrow() + " " + esc(t("back_to_projects")) + '</a><p>Not found.</p></section>';
    var contrib = (p.contributions || []).map(function (c) { return "<li>" + esc(L(c)) + "</li>"; }).join("");
    var media = (p.images || []).map(function (src) { return '<img src="' + esc(src) + '" alt="' + esc(L(p.title)) + '" data-zoom loading="lazy">'; }).join("");
    var embed = p.embed ? '<div class="detail__embed">' + p.embed + "</div>" : "";
    var tech = p.tech.map(function (tg) { return '<span class="tech-tag">' + esc(tg) + "</span>"; }).join(" ");
    var linkRow = p.link ? '<div class="row"><div class="k">' + esc(t("detail_live")) + '</div><div class="v"><a href="' + esc(p.link) + '" target="_blank" rel="noopener" style="color:var(--accent)">' + esc(t("detail_visit")) + " " + arrow() + "</a></div></div>" : "";
    return '' +
    '<section class="detail wrap">' +
      '<a class="back-link" data-home href="#">' + arrow() + " " + esc(t("back_to_projects")) + "</a>" +
      '<div class="detail__head reveal">' +
        '<span class="eyebrow"><span class="idx">' + esc(p.year || "") + '</span> ' + esc(L(p.role)) + "</span>" +
        '<h1 class="detail__title">' + esc(L(p.title)) + "</h1>" +
        '<p class="detail__sum">' + esc(L(p.summary)) + "</p>" +
      "</div>" +
      '<div class="detail__grid">' +
        '<div class="detail__body reveal">' +
          '<div class="detail__media">' + media + "</div>" +
          embed +
          "<h3>" + esc(t("detail_overview")) + "</h3>" +
          nl2p(L(p.description)) +
          "<h3>" + esc(t("detail_contrib")) + "</h3>" +
          '<ul class="detail__contrib">' + contrib + "</ul>" +
        "</div>" +
        '<aside class="detail__aside reveal">' +
          '<div class="row"><div class="k">' + esc(t("detail_role")) + '</div><div class="v">' + esc(L(p.role)) + "</div></div>" +
          '<div class="row"><div class="k">' + esc(t("detail_year")) + '</div><div class="v">' + esc(p.year || "—") + "</div></div>" +
          '<div class="row"><div class="k">' + esc(t("detail_stack")) + '</div><div class="v proj-card__tech" style="margin-top:.5rem">' + tech + "</div></div>" +
          linkRow +
        "</aside>" +
      "</div>" +
    "</section>";
  }

  function renderSkills(d) {
    var tech = d.skills.technical.map(function (s) {
      return '' +
      '<div class="skill-row">' +
        '<div class="skill-row__top"><span class="skill-row__name">' + esc(s.name) + '</span><span class="skill-row__lvl">' + esc(s.level) + '%</span></div>' +
        '<div class="skill-bar"><i data-w="' + esc(s.level) + '%"></i></div>' +
      "</div>";
    }).join("");
    var soft = d.skills.soft.map(function (s) { return '<span class="chip">' + esc(L(s)) + "</span>"; }).join("");
    var langs = d.skills.languages.map(function (lg) {
      return '' +
      '<div class="skill-row">' +
        '<div class="skill-row__top"><span class="skill-row__name">' + esc(L(lg.name)) + '</span><span class="skill-row__lvl">' + esc(L(lg.level)) + '</span></div>' +
        '<div class="skill-bar lang-bar"><i data-w="' + esc(lg.pct) + '%"></i></div>' +
      "</div>";
    }).join("");
    return '' +
    '<section class="section" id="skills">' +
      '<div class="wrap">' +
        '<div class="section__head reveal">' +
          '<span class="eyebrow"><span class="idx">// 03</span> ' + esc(t("skills_eye")) + "</span>" +
          '<h2 class="section__title">' + esc(t("skills_title")) + "</h2>" +
        "</div>" +
        '<div class="skills__grid">' +
          '<div class="reveal"><div class="eyebrow" style="margin-bottom:1rem">' + esc(t("skills_technical")) + "</div>" + tech + "</div>" +
          '<div class="reveal">' +
            '<div class="eyebrow" style="margin-bottom:1rem">' + esc(t("skills_soft")) + '</div>' +
            '<div class="soft-list">' + soft + "</div>" +
            '<div class="lang-bars"><div class="eyebrow" style="margin-bottom:1rem">' + esc(t("skills_langs")) + "</div>" + langs + "</div>" +
          "</div>" +
        "</div>" +
      "</div>" +
    "</section>";
  }

  function renderCerts(d) {
    var cards = d.certificates.map(function (c) {
      return '' +
      '<article class="cert-card reveal" data-zoom-src="' + esc(c.image) + '" data-zoom-cap="' + esc(L(c.title)) + '" tabindex="0" role="button">' +
        '<div class="cert-card__media"><img src="' + esc(c.image) + '" alt="' + esc(L(c.title)) + '" loading="lazy"></div>' +
        '<div class="cert-card__cap"><div class="t">' + esc(L(c.title)) + '</div><div class="m">' + esc(L(c.issuer)) + " · " + esc(c.date || "") + "</div></div>" +
      "</article>";
    }).join("");
    return '' +
    '<section class="section" id="certificates">' +
      '<div class="wrap">' +
        '<div class="section__head reveal">' +
          '<span class="eyebrow"><span class="idx">// 04</span> ' + esc(t("certs_eye")) + "</span>" +
          '<h2 class="section__title">' + esc(t("certs_title")) + "</h2>" +
          '<p class="section__lede">' + esc(t("certs_lede")) + "</p>" +
        "</div>" +
        '<div class="cert-grid">' + cards + "</div>" +
      "</div>" +
    "</section>";
  }

  function renderContact(d) {
    var links = d.contact.links.map(function (l) {
      return '<a href="' + esc(l.href) + '"' + (/^https?:/.test(l.href) ? ' target="_blank" rel="noopener"' : "") + '><span>' + esc(l.label) + " — " + esc(l.value) + "</span>" + arrow() + "</a>";
    }).join("");
    return '' +
    '<section class="section" id="contact">' +
      '<div class="wrap">' +
        '<div class="section__head reveal">' +
          '<span class="eyebrow"><span class="idx">// 05</span> ' + esc(t("contact_eye")) + "</span>" +
          '<h2 class="section__title">' + esc(t("contact_title")) + "</h2>" +
          '<p class="section__lede">' + esc(t("contact_lede")) + "</p>" +
        "</div>" +
        '<div class="contact__grid">' +
          '<div class="contact__big reveal">' + esc(t("contact_lede").split(".")[0]) + '. <a href="mailto:' + esc(d.contact.email) + '">' + esc(d.contact.email) + "</a></div>" +
          '<div class="contact__links reveal">' + links + "</div>" +
        "</div>" +
      "</div>" +
    "</section>";
  }

  /* ---------- lightbox ---------- */
  function openLightbox(src, cap) {
    var lb = document.getElementById("lightbox");
    lb.querySelector("img").src = src;
    lb.querySelector("figcaption").textContent = cap || "";
    lb.classList.add("show");
  }
  function closeLightbox() { document.getElementById("lightbox").classList.remove("show"); }

  /* ---------- global click handling ---------- */
  function onClick(e) {
    var openEl = e.target.closest("[data-open]");
    if (openEl) { go("#/project/" + encodeURIComponent(openEl.getAttribute("data-open"))); return; }

    var homeEl = e.target.closest("[data-home]");
    if (homeEl) { e.preventDefault(); go("#/"); return; }

    var scrollEl = e.target.closest("[data-scroll]");
    if (scrollEl) {
      e.preventDefault();
      var target = scrollEl.getAttribute("data-scroll");
      if (parseRoute().name !== "home") { go("#/"); setTimeout(function () { scrollToId(target); }, 60); }
      else scrollToId(target);
      closeMenu();
      return;
    }

    var certEl = e.target.closest("[data-zoom-src]");
    if (certEl) { openLightbox(certEl.getAttribute("data-zoom-src"), certEl.getAttribute("data-zoom-cap")); return; }

    var zoomImg = e.target.closest("[data-zoom]");
    if (zoomImg) { openLightbox(zoomImg.src, zoomImg.alt); return; }

    if (e.target.closest("#lightbox")) closeLightbox();
  }

  function scrollToId(id) {
    var el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- mobile menu ---------- */
  function toggleMenu() { document.getElementById("navLinks").classList.toggle("open"); }
  function closeMenu() { document.getElementById("navLinks").classList.remove("open"); }

  /* ---------- init ---------- */
  function init() {
    // restore prefs
    var savedTheme = null, savedLang = null;
    try { savedTheme = localStorage.getItem("fx_theme"); savedLang = localStorage.getItem("fx_lang"); } catch (e) {}
    var d = window.Store.get();
    setTheme(savedTheme || "light");
    lang = savedLang || (d.settings && d.settings.defaultLang) || "en";
    document.documentElement.setAttribute("lang", lang);

    applyI18n();
    updateLangButtons();

    // events
    document.addEventListener("click", onClick);
    document.getElementById("themeToggle").addEventListener("click", toggleTheme);
    document.getElementById("burger").addEventListener("click", toggleMenu);
    document.querySelectorAll("[data-lang-btn]").forEach(function (b) {
      b.addEventListener("click", function () { setLang(b.getAttribute("data-lang-btn")); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { closeLightbox(); }
    });
    window.addEventListener("hashchange", router);

    // re-render when data changes (from admin)
    window.Store.subscribe(function () { if (parseRoute().name !== "admin") renderView(); });

    router();
  }

  return {
    init: init, t: t, L: L, esc: esc, setLang: setLang, getLang: function () { return lang; },
    renderView: renderView, go: go, router: router, openLightbox: openLightbox, applyI18n: applyI18n
  };
})();

document.addEventListener("DOMContentLoaded", function () { window.App.init(); });
