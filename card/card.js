(function () {
  "use strict";
  var cfg = window.CARD_CONFIG || {};
  var lang = (navigator.language || "en").toLowerCase();
  var T = {
    en: { loading: "Loading…", save: "Save Contact", call: "Call", email: "Email", made: "Made with", report: "Report this page",
          missing: "This card isn't available. It may have been removed by its owner.", setup: "This page isn't set up yet.",
          offline: "Couldn't load this card. Check your connection and try again." },
    pt: { loading: "A carregar…", save: "Guardar contacto", call: "Ligar", email: "E-mail", made: "Feito com", report: "Denunciar esta página",
          missing: "Este cartão não está disponível. Pode ter sido removido pelo dono.", setup: "Esta página ainda não está configurada.",
          offline: "Não foi possível carregar o cartão. Verifique a ligação e tente novamente." },
    es: { loading: "Cargando…", save: "Guardar contacto", call: "Llamar", email: "Correo", made: "Hecho con", report: "Denunciar esta página",
          missing: "Esta tarjeta no está disponible. Puede que su dueño la haya eliminado.", setup: "Esta página aún no está configurada.",
          offline: "No se pudo cargar la tarjeta. Revisa tu conexión e inténtalo de nuevo." }
  };
  var t = T[lang.slice(0, 2)] || T.en;
  if (lang === "pt-br") { t = Object.assign({}, T.pt, { save: "Salvar contato", loading: "Carregando…", offline: "Não foi possível carregar o cartão. Verifique a conexão e tente novamente." }); }
  document.documentElement.lang = lang.slice(0, 2);

  function $(id) { return document.getElementById(id); }
  function status(text) { var s = $("status"); s.textContent = text; s.hidden = false; }
  $("save").textContent = t.save; $("call").textContent = t.call; $("email").textContent = t.email;
  $("made").textContent = t.made; $("report").textContent = t.report; status(t.loading);
  // Reports name the page, so the right one can be reviewed and removed.
  var pageID = (location.hash || "").slice(1);
  $("report").href = "mailto:brilhatuaestrela@gmail.com?subject=" +
    encodeURIComponent("Report page " + (/^[A-Za-z0-9]{22}$/.test(pageID) ? pageID : "(unknown)"));
  if (cfg.appStoreURL) { $("store").href = cfg.appStoreURL; }

  // Only links people can safely open.
  function safeURL(u) {
    try { var p = new URL(u); return (p.protocol === "https:" || p.protocol === "http:") ? p.href : null; } catch (e) { return null; }
  }
  function hex(h, fallback) { return /^#[0-9A-Fa-f]{6}$/.test(h || "") ? h : fallback; }
  function luminance(h) {
    var n = parseInt(h.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  var params = new URLSearchParams(location.search);
  var env = params.get("env") === "development" ? "development" : "production";
  var id = (location.hash || "").slice(1);
  if (!/^[0-9A-Za-z]{22}$/.test(id)) { status(t.missing); return; }
  var token = cfg.tokens && cfg.tokens[env];
  if (!token || !cfg.container) { status(t.setup); return; }

  var endpoint = "https://api.apple-cloudkit.com/database/1/" + encodeURIComponent(cfg.container) + "/" + env +
                 "/public/records/lookup?ckAPIToken=" + encodeURIComponent(token);
  fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, referrerPolicy: "no-referrer",
                    body: JSON.stringify({ records: [{ recordName: id }] }) })
    .then(function (r) { if (!r.ok) { throw new Error("http " + r.status); } return r.json(); })
    .then(function (data) {
      var rec = data.records && data.records[0];
      if (!rec || rec.serverErrorCode || !rec.fields) { status(t.missing); return; }
      render(rec.fields);
    })
    .catch(function () { status(t.offline); });

  function field(f, k) { return f[k] && typeof f[k].value === "string" ? f[k].value : ""; }
  function asset(f, k) {
    var v = f[k] && f[k].value; var url = v && v.downloadURL;
    return url ? url.replace("${f}", k + ".jpg") : null;
  }

  function render(f) {
    var name = field(f, "name");
    document.title = name || "Business Card";
    $("name").textContent = name;
    var pronouns = field(f, "pronouns");
    if (pronouns) { $("pronouns").textContent = pronouns; $("pronouns").hidden = false; }
    $("role").textContent = [field(f, "jobTitle"), field(f, "company")].filter(Boolean).join(" · ");

    var primary = hex(field(f, "primary"), "#1A1A2E"), accent = hex(field(f, "accent"), "#0A84FF");
    var face = $("face");
    face.style.setProperty("--primary", primary);
    face.style.setProperty("--accent", accent);
    face.classList.add(luminance(primary) > 0.4 ? "light" : "dark");
    document.documentElement.style.setProperty("--accent", accent);

    var photo = asset(f, "photo"), logo = asset(f, "logo");
    if (photo && safeURL(photo)) { $("photo").src = photo; $("photo").hidden = false; }
    if (logo && safeURL(logo)) { $("logo").src = logo; $("logo").hidden = false; }

    var phone = field(f, "phone");
    var dial = phone.replace(/[^0-9+]/g, "");
    if (dial.replace(/\D/g, "").length >= 6) { var c = $("call"); c.href = "tel:" + dial; c.hidden = false; }
    var email = field(f, "email");
    if (email && /^[^\s@<>"?&#%]+@[^\s@<>"?&#%]+$/.test(email)) { var e = $("email"); e.href = "mailto:" + email; e.hidden = false; }
    var address = field(f, "address");
    if (address) { $("address").textContent = address; $("address").hidden = false; }

    var links = [];
    try { links = JSON.parse(field(f, "links") || "[]"); } catch (err) { links = []; }
    var list = $("links");
    links.forEach(function (l) {
      var url = l && safeURL(l.url); if (!url) { return; }
      var li = document.createElement("li"), a = document.createElement("a");
      a.href = url; a.rel = "noopener noreferrer nofollow"; a.target = "_blank";
      var title = document.createElement("span"); title.className = "title"; title.textContent = String(l.title || "");
      var host = document.createElement("span"); host.className = "host"; host.textContent = new URL(url).host.replace(/^www\./, "");
      a.appendChild(title); a.appendChild(host); li.appendChild(a); list.appendChild(li);
    });

    var vcard = field(f, "vcard");
    $("save").addEventListener("click", function () {
      var blob = new Blob([vcard], { type: "text/vcard;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (name || "contact").replace(/[^\p{L}\p{N} _-]/gu, "").trim() + ".vcf";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    });
    if (!vcard) { $("save").hidden = true; }

    $("status").hidden = true;
    $("card").hidden = false;
  }
})();
