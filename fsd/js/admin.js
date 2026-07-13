/* Admin panel — client-side content management backed by Store/localStorage.
   Light password gate only (see README). */
window.Admin = (function () {
  var S = window.Store;
  var authed = false;
  var activeTab = "profile";
  var editImages = [];      // scratch image list while editing a project
  var editCertImg = null;   // scratch cert image
  var saveTimer = null;

  function t(k) { return window.App.t(k); }
  function esc(s) { return window.App.esc(s); }
  function el(id) { return document.getElementById(id); }
  function root() { return el("admin"); }

  /* ---------- toast ---------- */
  function toast(msg) {
    var tp = el("toast"); tp.textContent = msg || t("admin_saved");
    tp.classList.add("show");
    clearTimeout(tp._h); tp._h = setTimeout(function () { tp.classList.remove("show"); }, 1600);
  }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { S.save(); toast(t("admin_saved")); }, 400);
  }
  function saveNow(msg) { S.save(); toast(msg || t("admin_saved")); }

  /* ---------- open / close ---------- */
  function open() {
    root().classList.add("show");
    document.querySelector(".nav").style.display = "none";
    document.body.style.overflow = "hidden";
    if (!authed) renderLogin(); else renderChrome();
  }
  function close() {
    root().classList.remove("show");
    document.body.style.overflow = "";
    document.querySelector(".nav").style.display = "";
  }

  /* ---------- login ---------- */
  function renderLogin() {
    root().innerHTML =
      '<div class="admin__wrap"><div class="login-box">' +
        '<h3>' + esc(t("admin_login_title")) + '</h3>' +
        '<p>' + esc(t("admin_login_hint")) + '</p>' +
        '<div class="field"><label>' + esc(t("admin_password")) + '</label>' +
          '<input type="password" id="admPw" autocomplete="current-password" placeholder="........"></div>' +
        '<button class="mini-btn solid" id="admLogin" style="width:100%;padding:.7rem">' + esc(t("admin_enter")) + '</button>' +
        '<div class="err" id="admErr"></div>' +
        '<button class="mini-btn" id="admBack" style="width:100%;margin-top:.8rem">' + esc(t("admin_view_site")) + '</button>' +
      '</div></div>';
    var pw = el("admPw");
    pw.focus();
    function tryLogin() {
      if (S.checkPassword(pw.value)) { authed = true; renderChrome(); }
      else { el("admErr").textContent = t("admin_wrong"); pw.select(); }
    }
    el("admLogin").addEventListener("click", tryLogin);
    pw.addEventListener("keydown", function (e) { if (e.key === "Enter") tryLogin(); });
    el("admBack").addEventListener("click", function () { window.App.go("#/"); });
  }

  /* ---------- chrome (bar + tabs) ---------- */
  var TABS = [
    ["profile", "tab_profile"], ["about", "tab_about"], ["projects", "tab_projects"],
    ["skills", "tab_skills"], ["experience", "tab_experience"], ["certs", "tab_certs"],
    ["contact", "tab_contact"], ["settings", "tab_settings"]
  ];
  function renderChrome() {
    root().innerHTML =
      '<div class="admin__bar">' +
        '<h2><span class="dot"></span> Admin \u00b7 ' + esc(S.get().profile.name) + '</h2>' +
        '<div class="tools">' +
          '<button class="mini-btn" id="admExport">' + esc(t("admin_export")) + '</button>' +
          '<button class="mini-btn" id="admView">' + esc(t("admin_view_site")) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="admin__tabs" id="admTabs">' +
        TABS.map(function (tb) {
          return '<button data-tab="' + tb[0] + '" aria-selected="' + (tb[0] === activeTab) + '">' + esc(t(tb[1])) + '</button>';
        }).join("") +
      '</div>' +
      '<div class="admin__wrap"><div id="admPanel"></div></div>';

    el("admView").addEventListener("click", function () { window.App.go("#/"); });
    el("admExport").addEventListener("click", function () { S.exportJSON(); });
    el("admTabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-tab]"); if (!b) return;
      activeTab = b.getAttribute("data-tab");
      renderChrome();
    });
    renderPanel();
  }

  function renderPanel() {
    var p = el("admPanel");
    if (activeTab === "profile") p.innerHTML = panelProfile();
    else if (activeTab === "about") p.innerHTML = panelAbout();
    else if (activeTab === "projects") p.innerHTML = panelProjects();
    else if (activeTab === "skills") p.innerHTML = panelSkills();
    else if (activeTab === "experience") p.innerHTML = panelExperience();
    else if (activeTab === "certs") p.innerHTML = panelCerts();
    else if (activeTab === "contact") p.innerHTML = panelContact();
    else if (activeTab === "settings") p.innerHTML = panelSettings();
    wirePanel();
  }

  /* ---------- shared field builders ---------- */
  function locRow(name, label, obj, multiline) {
    obj = obj || {};
    return '<div class="field"><label>' + esc(label) + '</label>' +
      ["en", "ru", "uz"].map(function (l) {
        var v = esc(obj[l] || "");
        var f = multiline
          ? '<textarea data-loc="' + name + "." + l + '">' + v + "</textarea>"
          : '<input type="text" data-loc="' + name + "." + l + '" value="' + v + '">';
        return '<div style="display:flex;gap:.5rem;align-items:flex-start;margin-bottom:.4rem">' +
          '<span class="mono" style="width:26px;color:var(--muted);font-size:.72rem;padding-top:.7rem">' + l.toUpperCase() + "</span>" + f + "</div>";
      }).join("") + "</div>";
  }
  function plainRow(name, label, value, type) {
    return '<div class="field"><label>' + esc(label) + '</label>' +
      '<input type="' + (type || "text") + '" data-f="' + name + '" value="' + esc(value || "") + '"></div>';
  }
  function readLoc(form, name) {
    var o = {};
    ["en", "ru", "uz"].forEach(function (l) {
      var i = form.querySelector('[data-loc="' + name + "." + l + '"]');
      o[l] = i ? i.value.trim() : "";
    });
    return o;
  }
  function readF(form, name) {
    var i = form.querySelector('[data-f="' + name + '"]');
    return i ? i.value.trim() : "";
  }

  function setPath(obj, path, val) {
    var ks = path.split("."); var o = obj;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = val;
  }
  function pathRow(path, label, value, type) {
    return '<div class="field"><label>' + esc(label) + '</label>' +
      '<input type="' + (type || "text") + '" data-path="' + path + '" value="' + esc(value || "") + '"></div>';
  }
  function pathLoc(basePath, label, obj, multiline) {
    obj = obj || {};
    return '<div class="field"><label>' + esc(label) + '</label>' +
      ["en", "ru", "uz"].map(function (l) {
        var v = esc(obj[l] || "");
        var f = multiline
          ? '<textarea data-path="' + basePath + "." + l + '">' + v + "</textarea>"
          : '<input type="text" data-path="' + basePath + "." + l + '" value="' + v + '">';
        return '<div style="display:flex;gap:.5rem;align-items:flex-start;margin-bottom:.4rem">' +
          '<span class="mono" style="width:26px;color:var(--muted);font-size:.72rem;padding-top:.7rem">' + l.toUpperCase() + "</span>" + f + "</div>";
      }).join("") + "</div>";
  }

  /* ===== PROFILE ===== */
  function panelProfile() {
    var d = S.get(); var p = d.profile;
    return '<div class="admin-panel active">' +
      '<div class="editor"><div class="editor__title">Hero & profile</div>' +
        pathRow("profile.name", "Full name", p.name) +
        pathLoc("profile.role", "Role", p.role) +
        pathLoc("profile.tagline", "Value proposition (one line)", p.tagline) +
        pathLoc("profile.location", "Location", p.location) +
        pathRow("profile.resumeUrl", "Resume URL (optional)", p.resumeUrl, "url") +
        '<div class="field"><label>Avatar / photo</label>' +
          '<div class="thumb-row" id="avatarThumb"><div class="thumb"><img src="' + esc(p.avatar) + '" alt=""></div></div>' +
          '<div class="dropzone" id="avatarDrop">' + esc(t("upload_image")) + '</div>' +
          '<input type="file" accept="image/*" id="avatarFile" hidden></div>' +
      '</div></div>';
  }

  /* ===== ABOUT ===== */
  function panelAbout() {
    var d = S.get(); var a = d.about;
    var bioObj = { en: (a.bio.en || []).join("\n\n"), ru: (a.bio.ru || []).join("\n\n"), uz: (a.bio.uz || []).join("\n\n") };
    var highlights = a.highlights.map(function (h, i) {
      return '<div class="admin-item"><div class="admin-item__head"><div class="name">' +
        '<select data-f="hlk" data-i="' + i + '" style="font-family:var(--font-mono);padding:.3rem">' +
          ['stat_focus', 'stat_tools', 'stat_langs'].map(function (k) {
            return '<option value="' + k + '"' + (k === h.key ? " selected" : "") + '>' + esc(t(k)) + "</option>"; }).join("") +
        '</select></div>' +
        '<div class="admin-item__actions"><button class="mini-btn danger" data-del-hl="' + i + '">' + esc(t("delete")) + '</button></div></div>' +
        locRow("hlv" + i, "Value", h.value) + "</div>";
    }).join("");
    var chips = a.focusChips.map(function (c, i) {
      return '<div class="admin-item"><div class="admin-item__head"><div class="name">Chip ' + (i + 1) +
        '</div><div class="admin-item__actions"><button class="mini-btn danger" data-del-chip="' + i + '">' + esc(t("delete")) + '</button></div></div>' +
        locRow("chip" + i, "Label", c) + "</div>";
    }).join("");
    return '<div class="admin-panel active">' +
      '<div class="editor"><div class="editor__title">Bio (blank line = new paragraph)</div>' +
        pathLocBio(bioObj) +
        '<div class="hint">' + esc(t("admin_save_note")) + '</div>' +
      '</div>' +
      '<div class="editor"><div class="editor__title">Working principle</div>' +
        pathLoc("about.philosophy", "Philosophy quote", a.philosophy) + '</div>' +
      '<div class="editor"><div class="editor__title">Highlight stats</div>' + highlights +
        '<button class="mini-btn solid" id="addHl">' + esc(t("add_new")) + '</button></div>' +
      '<div class="editor"><div class="editor__title">Focus chips</div>' + chips +
        '<button class="mini-btn solid" id="addChip">' + esc(t("add_new")) + '</button></div>' +
      '</div>';
  }
  function pathLocBio(obj) {
    return ["en", "ru", "uz"].map(function (l) {
      return '<div style="display:flex;gap:.5rem;align-items:flex-start;margin-bottom:.4rem">' +
        '<span class="mono" style="width:26px;color:var(--muted);font-size:.72rem;padding-top:.7rem">' + l.toUpperCase() + '</span>' +
        '<textarea data-bio="' + l + '" style="min-height:120px">' + esc(obj[l] || "") + '</textarea></div>';
    }).join("");
  }

  /* ===== PROJECTS ===== */
  function panelProjects() {
    var d = S.get();
    var list = d.projects.map(function (p, i) {
      return '<div class="admin-item"><div class="admin-item__head">' +
        '<div class="name">' + esc(window.App.L(p.title)) + '<small>' + esc(p.id) + '</small></div>' +
        '<div class="admin-item__actions">' +
          '<button class="mini-btn" data-edit-proj="' + esc(p.id) + '">' + esc(t("edit")) + '</button>' +
          '<button class="mini-btn danger" data-del-proj="' + esc(p.id) + '">' + esc(t("delete")) + '</button>' +
        '</div></div></div>';
    }).join("");
    return '<div class="admin-panel active">' +
      '<div id="projEditor" class="editor hidden"></div>' +
      '<button class="mini-btn solid" id="addProj" style="margin-bottom:1rem">' + esc(t("add_new")) + '</button>' +
      list + '</div>';
  }

  function openProjEditor(proj) {
    var isNew = !proj;
    proj = proj || { id: S.uid("proj"), year: "", link: "", embed: "", image: "", images: [], role: {}, tech: [], title: {}, summary: {}, description: {}, contributions: [] };
    editImages = (proj.images || []).slice();
    var contribLoc = { en: [], ru: [], uz: [] };
    (proj.contributions || []).forEach(function (c) {
      contribLoc.en.push(c.en || ""); contribLoc.ru.push(c.ru || ""); contribLoc.uz.push(c.uz || "");
    });
    var ed = el("projEditor");
    ed.classList.remove("hidden");
    ed.innerHTML =
      '<div class="editor__title">' + (isNew ? esc(t("add_new")) : esc(t("edit"))) + ' \u00b7 project</div>' +
      '<form id="projForm">' +
        '<div class="grid-2">' +
          plainRow("year", "Year", proj.year) +
          plainRow("link", "Live / source URL", proj.link, "url") +
        '</div>' +
        locRow("title", "Title", proj.title) +
        locRow("role", "Role", proj.role) +
        locRow("summary", "Short summary (card)", proj.summary, true) +
        locRow("description", "Full description (blank line = paragraph)", proj.description, true) +
        '<div class="field"><label>Contributions \u2014 one per line, matched by line across languages</label>' +
          ["en", "ru", "uz"].map(function (l) {
            return '<div style="display:flex;gap:.5rem;align-items:flex-start;margin-bottom:.4rem">' +
              '<span class="mono" style="width:26px;color:var(--muted);font-size:.72rem;padding-top:.7rem">' + l.toUpperCase() + '</span>' +
              '<textarea data-contrib="' + l + '">' + esc(contribLoc[l].join("\n")) + '</textarea></div>';
          }).join("") + '</div>' +
        plainRow("tech", "Technologies (comma-separated)", (proj.tech || []).join(", ")) +
        '<div class="field"><label>Embed code (optional iframe/HTML)</label>' +
          '<textarea data-f="embed" placeholder="&lt;iframe ...&gt;&lt;/iframe&gt;">' + esc(proj.embed || "") + '</textarea>' +
          '<div class="hint">First image below is used as the card thumbnail.</div></div>' +
        '<div class="field"><label>Images</label>' +
          '<div class="thumb-row" id="projThumbs"></div>' +
          '<div class="dropzone" id="projDrop">' + esc(t("upload_images")) + '</div>' +
          '<input type="file" accept="image/*" id="projFile" multiple hidden></div>' +
        '<div style="display:flex;gap:.5rem;margin-top:1rem">' +
          '<button type="button" class="mini-btn solid" id="projSave">' + esc(t("save")) + '</button>' +
          '<button type="button" class="mini-btn" id="projCancel">' + esc(t("cancel")) + '</button>' +
        '</div>' +
      '</form>';
    renderProjThumbs();
    ed.scrollIntoView({ behavior: "smooth", block: "start" });

    el("projDrop").addEventListener("click", function () { el("projFile").click(); });
    el("projFile").addEventListener("change", function (e) {
      var files = Array.prototype.slice.call(e.target.files);
      files.forEach(function (f) {
        S.fileToImage(f, 1400, 0.82, function (url) { editImages.push(url); renderProjThumbs(); });
      });
      e.target.value = "";
    });
    el("projCancel").addEventListener("click", function () { ed.classList.add("hidden"); ed.innerHTML = ""; });
    el("projSave").addEventListener("click", function () { saveProj(proj.id, isNew); });
  }
  function renderProjThumbs() {
    var box = el("projThumbs"); if (!box) return;
    box.innerHTML = editImages.map(function (src, i) {
      return '<div class="thumb"><img src="' + esc(src) + '" alt=""><button type="button" data-rm-img="' + i + '">\u00d7</button></div>';
    }).join("") || '<span class="mono" style="color:var(--muted);font-size:.78rem">No images yet</span>';
    box.querySelectorAll("[data-rm-img]").forEach(function (b) {
      b.addEventListener("click", function () { editImages.splice(+b.getAttribute("data-rm-img"), 1); renderProjThumbs(); });
    });
  }
  function saveProj(id, isNew) {
    var form = el("projForm");
    var contrib = { en: [], ru: [], uz: [] };
    ["en", "ru", "uz"].forEach(function (l) {
      var ta = form.querySelector('[data-contrib="' + l + '"]');
      contrib[l] = (ta ? ta.value : "").split("\n").map(function (s) { return s.trim(); });
    });
    var maxLines = Math.max(contrib.en.length, contrib.ru.length, contrib.uz.length);
    var contributions = [];
    for (var i = 0; i < maxLines; i++) {
      var e = contrib.en[i] || "", r = contrib.ru[i] || "", u = contrib.uz[i] || "";
      if (e || r || u) contributions.push({ en: e, ru: r, uz: u });
    }
    var techStr = readF(form, "tech");
    var obj = {
      id: id,
      year: readF(form, "year"),
      link: readF(form, "link"),
      embed: form.querySelector('[data-f="embed"]').value,
      images: editImages.slice(),
      image: editImages[0] || "",
      role: readLoc(form, "role"),
      title: readLoc(form, "title"),
      summary: readLoc(form, "summary"),
      description: readLoc(form, "description"),
      tech: techStr ? techStr.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : [],
      contributions: contributions
    };
    var d = S.get();
    if (isNew) d.projects.push(obj);
    else {
      var idx = d.projects.findIndex(function (x) { return x.id === id; });
      if (idx >= 0) d.projects[idx] = obj;
    }
    saveNow(); renderPanel();
  }

  /* ===== SKILLS ===== */
  function panelSkills() {
    var d = S.get(); var s = d.skills;
    var tech = s.technical.map(function (x, i) {
      return '<div class="admin-item"><div class="grid-2">' +
        '<div class="field"><label>Name</label><input type="text" data-tech-name="' + i + '" value="' + esc(x.name) + '"></div>' +
        '<div class="field"><label>Level %</label><input type="number" min="0" max="100" data-tech-lvl="' + i + '" value="' + esc(x.level) + '"></div>' +
        '</div><button class="mini-btn danger" data-del-tech="' + i + '">' + esc(t("delete")) + '</button></div>';
    }).join("");
    var soft = s.soft.map(function (x, i) {
      return '<div class="admin-item"><div class="admin-item__head"><div class="name">Skill ' + (i + 1) +
        '</div><button class="mini-btn danger" data-del-soft="' + i + '">' + esc(t("delete")) + '</button></div>' +
        locRow("soft" + i, "Label", x) + "</div>";
    }).join("");
    var langs = s.languages.map(function (x, i) {
      return '<div class="admin-item"><div class="admin-item__head"><div class="name">' + esc(window.App.L(x.name)) +
        '</div><button class="mini-btn danger" data-del-lang="' + i + '">' + esc(t("delete")) + '</button></div>' +
        locRow("langn" + i, "Language name", x.name) +
        locRow("langl" + i, "Level label", x.level) +
        '<div class="field"><label>Bar %</label><input type="number" min="0" max="100" data-lang-pct="' + i + '" value="' + esc(x.pct) + '"></div></div>';
    }).join("");
    return '<div class="admin-panel active">' +
      '<div class="editor"><div class="editor__title">Technical skills</div>' + tech +
        '<button class="mini-btn solid" id="addTech">' + esc(t("add_new")) + '</button></div>' +
      '<div class="editor"><div class="editor__title">Soft skills</div>' + soft +
        '<button class="mini-btn solid" id="addSoft">' + esc(t("add_new")) + '</button></div>' +
      '<div class="editor"><div class="editor__title">Languages</div>' + langs +
        '<button class="mini-btn solid" id="addLang">' + esc(t("add_new")) + '</button></div>' +
      '</div>';
  }

  /* ===== EXPERIENCE ===== */
  function panelExperience() {
    var d = S.get();
    var list = d.experience.map(function (x, i) {
      return '<div class="admin-item"><div class="admin-item__head"><div class="name">' + esc(window.App.L(x.role)) +
        '</div><button class="mini-btn danger" data-del-exp="' + i + '">' + esc(t("delete")) + '</button></div>' +
        '<div class="field"><label>Period</label><input type="text" data-exp-period="' + i + '" value="' + esc(x.period) + '"></div>' +
        locRow("exprole" + i, "Role / title", x.role) +
        locRow("exporg" + i, "Organization", x.org) +
        locRow("expdesc" + i, "Description", x.description, true) + "</div>";
    }).join("");
    return '<div class="admin-panel active"><div class="editor"><div class="editor__title">Experience & education</div>' +
      list + '<button class="mini-btn solid" id="addExp">' + esc(t("add_new")) + '</button></div></div>';
  }

  /* ===== CERTIFICATES ===== */
  function panelCerts() {
    var d = S.get();
    var list = d.certificates.map(function (c, i) {
      return '<div class="admin-item"><div class="admin-item__head">' +
        '<div class="name">' + esc(window.App.L(c.title)) + '</div>' +
        '<div class="admin-item__actions"><button class="mini-btn" data-edit-cert="' + i + '">' + esc(t("edit")) + '</button>' +
        '<button class="mini-btn danger" data-del-cert="' + i + '">' + esc(t("delete")) + '</button></div></div>' +
        '<div class="thumb-row"><div class="thumb"><img src="' + esc(c.image) + '" alt=""></div></div></div>';
    }).join("");
    return '<div class="admin-panel active">' +
      '<div id="certEditor" class="editor hidden"></div>' +
      '<button class="mini-btn solid" id="addCert" style="margin-bottom:1rem">' + esc(t("add_new")) + '</button>' +
      list + '</div>';
  }
  function openCertEditor(cert, index) {
    var isNew = cert == null;
    cert = cert || { id: S.uid("cert"), image: "", date: "", title: {}, issuer: {} };
    editCertImg = cert.image || "";
    var ed = el("certEditor"); ed.classList.remove("hidden");
    ed.innerHTML = '<div class="editor__title">' + (isNew ? esc(t("add_new")) : esc(t("edit"))) + ' \u00b7 certificate</div>' +
      '<form id="certForm">' +
        locRow("ctitle", "Title", cert.title) +
        locRow("cissuer", "Issuer", cert.issuer) +
        plainRow("cdate", "Date", cert.date) +
        '<div class="field"><label>Image</label><div class="thumb-row" id="certThumb"></div>' +
          '<div class="dropzone" id="certDrop">' + esc(t("upload_image")) + '</div>' +
          '<input type="file" accept="image/*" id="certFile" hidden></div>' +
        '<div style="display:flex;gap:.5rem;margin-top:1rem">' +
          '<button type="button" class="mini-btn solid" id="certSave">' + esc(t("save")) + '</button>' +
          '<button type="button" class="mini-btn" id="certCancel">' + esc(t("cancel")) + '</button></div>' +
      '</form>';
    renderCertThumb();
    ed.scrollIntoView({ behavior: "smooth", block: "start" });
    el("certDrop").addEventListener("click", function () { el("certFile").click(); });
    el("certFile").addEventListener("change", function (e) {
      if (e.target.files[0]) S.fileToImage(e.target.files[0], 1600, 0.85, function (url) { editCertImg = url; renderCertThumb(); });
      e.target.value = "";
    });
    el("certCancel").addEventListener("click", function () { ed.classList.add("hidden"); ed.innerHTML = ""; });
    el("certSave").addEventListener("click", function () {
      var form = el("certForm");
      var obj = { id: cert.id, image: editCertImg || "assets/cert-qadam.svg", date: readF(form, "cdate"),
        title: readLoc(form, "ctitle"), issuer: readLoc(form, "cissuer") };
      var d = S.get();
      if (isNew) d.certificates.push(obj); else d.certificates[index] = obj;
      saveNow(); renderPanel();
    });
  }
  function renderCertThumb() {
    var b = el("certThumb"); if (!b) return;
    b.innerHTML = editCertImg ? '<div class="thumb"><img src="' + esc(editCertImg) + '" alt=""></div>' :
      '<span class="mono" style="color:var(--muted);font-size:.78rem">No image yet</span>';
  }

  /* ===== CONTACT ===== */
  function panelContact() {
    var d = S.get(); var c = d.contact;
    var links = c.links.map(function (l, i) {
      return '<div class="admin-item"><div class="admin-item__head"><div class="name">' + esc(l.label) +
        '</div><button class="mini-btn danger" data-del-link="' + i + '">' + esc(t("delete")) + '</button></div>' +
        '<div class="grid-2">' +
          '<div class="field"><label>Label</label><input type="text" data-link-label="' + i + '" value="' + esc(l.label) + '"></div>' +
          '<div class="field"><label>Display value</label><input type="text" data-link-value="' + i + '" value="' + esc(l.value) + '"></div>' +
        '</div>' +
        '<div class="field"><label>URL (href)</label><input type="text" data-link-href="' + i + '" value="' + esc(l.href) + '"></div></div>';
    }).join("");
    return '<div class="admin-panel active">' +
      '<div class="editor"><div class="editor__title">Primary contact</div>' +
        pathRow("contact.email", "Email", c.email, "email") +
        pathRow("contact.phone", "Phone", c.phone) + '</div>' +
      '<div class="editor"><div class="editor__title">Links</div>' + links +
        '<button class="mini-btn solid" id="addLink">' + esc(t("add_new")) + '</button></div>' +
      '</div>';
  }

  /* ===== SETTINGS ===== */
  function panelSettings() {
    var d = S.get();
    return '<div class="admin-panel active">' +
      '<div class="editor"><div class="editor__title">Change password</div>' +
        '<div class="field"><label>New password</label><input type="password" id="setPw1"></div>' +
        '<div class="field"><label>Confirm password</label><input type="password" id="setPw2"></div>' +
        '<button class="mini-btn solid" id="setPwSave">' + esc(t("save")) + '</button>' +
        '<div class="err" id="setPwErr"></div></div>' +
      '<div class="editor"><div class="editor__title">Default language</div>' +
        '<div class="field"><select data-path="settings.defaultLang">' +
          ["en", "ru", "uz"].map(function (l) { return '<option value="' + l + '"' + (d.settings.defaultLang === l ? " selected" : "") + '>' + l.toUpperCase() + "</option>"; }).join("") +
        '</select></div></div>' +
      '<div class="editor"><div class="editor__title">Data</div>' +
        '<div class="hint" style="margin-bottom:.8rem">' + esc(t("admin_save_note")) + ' Export your data to back it up or publish it live (see README).</div>' +
        '<div style="display:flex;gap:.5rem;flex-wrap:wrap">' +
          '<button class="mini-btn solid" id="setExport">' + esc(t("admin_export")) + '</button>' +
          '<button class="mini-btn" id="setImport">' + esc(t("admin_import")) + '</button>' +
          '<button class="mini-btn danger" id="setReset">' + esc(t("admin_reset")) + '</button>' +
        '</div><input type="file" accept="application/json" id="setImportFile" hidden></div>' +
      '</div>';
  }

  /* ===== WIRING ===== */
  function wirePanel() {
    var panel = el("admPanel");
    panel.addEventListener("input", onPathInput);
    panel.addEventListener("change", onPathInput);

    panel.querySelectorAll("[data-bio]").forEach(function (ta) {
      ta.addEventListener("input", function () {
        var l = ta.getAttribute("data-bio");
        S.get().about.bio[l] = ta.value.split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean);
        scheduleSave();
      });
    });

    if (activeTab === "profile") wireProfile();
    if (activeTab === "about") wireAbout(panel);
    if (activeTab === "projects") wireProjects(panel);
    if (activeTab === "skills") wireSkills(panel);
    if (activeTab === "experience") wireExperience(panel);
    if (activeTab === "certs") wireCerts(panel);
    if (activeTab === "contact") wireContact(panel);
    if (activeTab === "settings") wireSettings(panel);
  }

  function onPathInput(e) {
    var elp = e.target.closest("[data-path]"); if (!elp) return;
    setPath(S.get(), elp.getAttribute("data-path"), elp.value);
    scheduleSave();
  }

  function wireProfile() {
    el("avatarDrop").addEventListener("click", function () { el("avatarFile").click(); });
    el("avatarFile").addEventListener("change", function (e) {
      if (e.target.files[0]) S.fileToImage(e.target.files[0], 600, 0.85, function (url) {
        S.get().profile.avatar = url; el("avatarThumb").innerHTML = '<div class="thumb"><img src="' + esc(url) + '" alt=""></div>'; saveNow();
      });
      e.target.value = "";
    });
  }

  function wireAbout(panel) {
    el("addHl").addEventListener("click", function () {
      S.get().about.highlights.push({ key: "stat_focus", value: { en: "", ru: "", uz: "" } }); saveNow(); renderPanel();
    });
    el("addChip").addEventListener("click", function () {
      S.get().about.focusChips.push({ en: "", ru: "", uz: "" }); saveNow(); renderPanel();
    });
    panel.querySelectorAll("[data-del-hl]").forEach(function (b) {
      b.addEventListener("click", function () { if (confirm(t("confirm_delete"))) { S.get().about.highlights.splice(+b.getAttribute("data-del-hl"), 1); saveNow(); renderPanel(); } });
    });
    panel.querySelectorAll("[data-del-chip]").forEach(function (b) {
      b.addEventListener("click", function () { if (confirm(t("confirm_delete"))) { S.get().about.focusChips.splice(+b.getAttribute("data-del-chip"), 1); saveNow(); renderPanel(); } });
    });
    panel.querySelectorAll('[data-f="hlk"]').forEach(function (sel) {
      sel.addEventListener("change", function () { S.get().about.highlights[+sel.getAttribute("data-i")].key = sel.value; scheduleSave(); });
    });
    bindLocInputs(panel, "hlv", function (i) { return S.get().about.highlights[i]; }, "value");
    bindLocInputsDirect(panel, "chip", function (i) { return S.get().about.focusChips[i]; });
  }

  function wireProjects(panel) {
    el("addProj").addEventListener("click", function () { openProjEditor(null); });
    panel.querySelectorAll("[data-edit-proj]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-edit-proj");
        openProjEditor(S.get().projects.filter(function (p) { return p.id === id; })[0]);
      });
    });
    panel.querySelectorAll("[data-del-proj]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!confirm(t("confirm_delete"))) return;
        var id = b.getAttribute("data-del-proj"); var d = S.get();
        d.projects = d.projects.filter(function (p) { return p.id !== id; });
        saveNow(); renderPanel();
      });
    });
  }

  function wireSkills(panel) {
    el("addTech").addEventListener("click", function () { S.get().skills.technical.push({ name: "New skill", level: 60 }); saveNow(); renderPanel(); });
    el("addSoft").addEventListener("click", function () { S.get().skills.soft.push({ en: "", ru: "", uz: "" }); saveNow(); renderPanel(); });
    el("addLang").addEventListener("click", function () { S.get().skills.languages.push({ name: { en: "", ru: "", uz: "" }, level: { en: "", ru: "", uz: "" }, pct: 50 }); saveNow(); renderPanel(); });
    panel.querySelectorAll("[data-tech-name]").forEach(function (i) { i.addEventListener("input", function () { S.get().skills.technical[+i.getAttribute("data-tech-name")].name = i.value; scheduleSave(); }); });
    panel.querySelectorAll("[data-tech-lvl]").forEach(function (i) { i.addEventListener("input", function () { S.get().skills.technical[+i.getAttribute("data-tech-lvl")].level = +i.value; scheduleSave(); }); });
    panel.querySelectorAll("[data-del-tech]").forEach(function (b) { b.addEventListener("click", function () { S.get().skills.technical.splice(+b.getAttribute("data-del-tech"), 1); saveNow(); renderPanel(); }); });
    panel.querySelectorAll("[data-del-soft]").forEach(function (b) { b.addEventListener("click", function () { S.get().skills.soft.splice(+b.getAttribute("data-del-soft"), 1); saveNow(); renderPanel(); }); });
    panel.querySelectorAll("[data-del-lang]").forEach(function (b) { b.addEventListener("click", function () { S.get().skills.languages.splice(+b.getAttribute("data-del-lang"), 1); saveNow(); renderPanel(); }); });
    panel.querySelectorAll("[data-lang-pct]").forEach(function (i) { i.addEventListener("input", function () { S.get().skills.languages[+i.getAttribute("data-lang-pct")].pct = +i.value; scheduleSave(); }); });
    bindLocInputsDirect(panel, "soft", function (i) { return S.get().skills.soft[i]; });
    bindLocInputs(panel, "langn", function (i) { return S.get().skills.languages[i]; }, "name");
    bindLocInputs(panel, "langl", function (i) { return S.get().skills.languages[i]; }, "level");
  }

  function wireExperience(panel) {
    el("addExp").addEventListener("click", function () {
      S.get().experience.push({ id: S.uid("exp"), period: "", role: {}, org: {}, description: {} }); saveNow(); renderPanel();
    });
    panel.querySelectorAll("[data-del-exp]").forEach(function (b) { b.addEventListener("click", function () { if (confirm(t("confirm_delete"))) { S.get().experience.splice(+b.getAttribute("data-del-exp"), 1); saveNow(); renderPanel(); } }); });
    panel.querySelectorAll("[data-exp-period]").forEach(function (i) { i.addEventListener("input", function () { S.get().experience[+i.getAttribute("data-exp-period")].period = i.value; scheduleSave(); }); });
    bindLocInputs(panel, "exprole", function (i) { return S.get().experience[i]; }, "role");
    bindLocInputs(panel, "exporg", function (i) { return S.get().experience[i]; }, "org");
    bindLocInputs(panel, "expdesc", function (i) { return S.get().experience[i]; }, "description");
  }

  function wireCerts(panel) {
    el("addCert").addEventListener("click", function () { openCertEditor(null, -1); });
    panel.querySelectorAll("[data-edit-cert]").forEach(function (b) { b.addEventListener("click", function () { var i = +b.getAttribute("data-edit-cert"); openCertEditor(S.get().certificates[i], i); }); });
    panel.querySelectorAll("[data-del-cert]").forEach(function (b) { b.addEventListener("click", function () { if (confirm(t("confirm_delete"))) { S.get().certificates.splice(+b.getAttribute("data-del-cert"), 1); saveNow(); renderPanel(); } }); });
  }

  function wireContact(panel) {
    el("addLink").addEventListener("click", function () { S.get().contact.links.push({ label: "New", value: "", href: "" }); saveNow(); renderPanel(); });
    panel.querySelectorAll("[data-del-link]").forEach(function (b) { b.addEventListener("click", function () { S.get().contact.links.splice(+b.getAttribute("data-del-link"), 1); saveNow(); renderPanel(); }); });
    ["label", "value", "href"].forEach(function (key) {
      panel.querySelectorAll("[data-link-" + key + "]").forEach(function (i) {
        i.addEventListener("input", function () { S.get().contact.links[+i.getAttribute("data-link-" + key)][key] = i.value; scheduleSave(); });
      });
    });
  }

  function wireSettings(panel) {
    el("setPwSave").addEventListener("click", function () {
      var a = el("setPw1").value, b = el("setPw2").value, err = el("setPwErr");
      if (a.length < 4) { err.textContent = "Use at least 4 characters."; return; }
      if (a !== b) { err.textContent = "Passwords do not match."; return; }
      S.setPassword(a); err.textContent = ""; el("setPw1").value = el("setPw2").value = ""; toast(t("admin_saved"));
    });
    el("setExport").addEventListener("click", function () { S.exportJSON(); });
    el("setImport").addEventListener("click", function () { el("setImportFile").click(); });
    el("setImportFile").addEventListener("change", function (e) {
      if (!e.target.files[0]) return;
      S.importJSON(e.target.files[0], function (ok, msg) {
        if (ok) { toast(t("admin_saved")); renderChrome(); window.App.renderView(); }
        else alert("Import failed: " + msg);
      });
      e.target.value = "";
    });
    el("setReset").addEventListener("click", function () {
      if (confirm(t("confirm_delete"))) { S.resetToDefault(); renderChrome(); window.App.renderView(); toast(t("admin_saved")); }
    });
  }

  function bindLocInputs(panel, base, getObj, subKey) {
    ["en", "ru", "uz"].forEach(function (l) {
      panel.querySelectorAll('[data-loc^="' + base + '"][data-loc$=".' + l + '"]').forEach(function (inp) {
        var m = inp.getAttribute("data-loc").match(new RegExp("^" + base + "(\\d+)\\." + l + "$"));
        if (!m) return;
        var idx = +m[1];
        inp.addEventListener("input", function () {
          var o = getObj(idx); if (!o[subKey]) o[subKey] = {}; o[subKey][l] = inp.value; scheduleSave();
        });
      });
    });
  }
  function bindLocInputsDirect(panel, base, getObj) {
    ["en", "ru", "uz"].forEach(function (l) {
      panel.querySelectorAll('[data-loc^="' + base + '"][data-loc$=".' + l + '"]').forEach(function (inp) {
        var m = inp.getAttribute("data-loc").match(new RegExp("^" + base + "(\\d+)\\." + l + "$"));
        if (!m) return;
        var idx = +m[1];
        inp.addEventListener("input", function () { var o = getObj(idx); o[l] = inp.value; scheduleSave(); });
      });
    });
  }

  return { open: open, close: close };
})();
