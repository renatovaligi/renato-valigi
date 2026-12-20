/* =============================================================
   analytics.js
   Banner dei cookie, registro dei consensi ed eventi del sito.

   - La scelta e' separata per due finalita': statistiche (Google
     Analytics 4) e marketing (Google Ads e Pixel di Meta).
   - Il consenso predefinito e la scelta salvata li gestisce consenso.js,
     caricato nell'<head>. Google Tag Manager viene caricato solo dopo
     che almeno un consenso e' stato dato: prima non parte nessuna
     richiesta verso Google o Meta e non viene installato nessun cookie.
   - I tag (GA4, Google Ads, Meta) stanno dentro Google Tag Manager e
     ognuno parte solo con il consenso della propria finalita'.
   - Ogni consenso viene annotato nel registro (un Foglio Google
     privato): data e ora, un codice casuale, la versione
     dell'informativa, la pagina e le finalita' accettate. Nessun IP,
     nessun dato identificativo. I rifiuti non vengono annotati.
   - La scelta si cambia in ogni momento dal link "Gestisci cookie"
     nel footer.
   ============================================================= */
(function () {
  "use strict";

  var consenso = window.rvConsenso;
  if (!consenso) { return; }

  /* Registro dei consensi: applicazione web Apps Script che accoda una riga
     al Foglio "Registro consensi cookie - renatovaligi.com".
     Se la lasci vuota, il registro viene semplicemente saltato. */
  var REGISTRO_URL = "https://script.google.com/macros/s/AKfycbxWPAfg9oHKWnBRKM2LAaMOVDeDMQdYajsbWAjc9uLG0HBrU76YwvgZyfTOcbmEwSH1Dg/exec";

  var doc = document;
  var scelta = consenso.scelta;   // null finche' il visitatore non sceglie

  /* ----- Scelta salvata ------------------------------------ */
  function saveChoice(nuova, id) {
    try {
      window.localStorage.setItem(consenso.chiave, JSON.stringify({
        value: nuova.analytics ? "granted" : "denied",
        marketing: nuova.marketing ? "granted" : "denied",
        time: Date.now(),
        versione: consenso.versione,
        id: id || ""
      }));
    } catch (e) { /* storage non disponibile: la scelta vale solo per questa pagina */ }
  }

  /* ----- Registro dei consensi ----------------------------- */
  function nuovoId() {
    try {
      if (window.crypto && window.crypto.randomUUID) { return window.crypto.randomUUID(); }
      if (window.crypto && window.crypto.getRandomValues) {
        var a = new Uint8Array(16);
        window.crypto.getRandomValues(a);
        return Array.prototype.map.call(a, function (n) { return ("0" + n.toString(16)).slice(-2); }).join("");
      }
    } catch (e) { /* niente crypto: ripiego sotto */ }
    return String(Date.now()) + "-" + Math.random().toString(16).slice(2, 10);
  }

  function registra(id, nuova) {
    if (!REGISTRO_URL) return;
    var finalita = [];
    if (nuova.analytics) finalita.push("statistiche");
    if (nuova.marketing) finalita.push("marketing");
    var corpo = JSON.stringify({
      id: id,
      versione: consenso.versione,
      pagina: window.location.pathname,
      finalita: finalita.join("+")
    });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(REGISTRO_URL, new Blob([corpo], { type: "text/plain;charset=UTF-8" }));
        return;
      }
      fetch(REGISTRO_URL, { method: "POST", mode: "no-cors", keepalive: true, body: corpo });
    } catch (e) { /* il registro non deve mai bloccare la navigazione */ }
  }

  /* ----- Cookie da togliere quando un consenso manca -------- */
  function deleteCookie(name) {
    var host = window.location.hostname;
    var parts = host.split(".");
    var domains = ["", host, "." + host];
    if (parts.length > 2) { domains.push("." + parts.slice(-2).join(".")); }
    domains.forEach(function (d) {
      doc.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + (d ? "; domain=" + d : "");
    });
  }

  function pulisciCookie(nuova) {
    doc.cookie.split(";").forEach(function (c) {
      var name = c.split("=")[0].trim();
      var statistiche = name === "_ga" || name.indexOf("_ga_") === 0 || name === "_gid";
      var marketing = name.indexOf("_gcl_") === 0 || name === "_fbp" || name === "_fbc";
      if ((statistiche && !nuova.analytics) || (marketing && !nuova.marketing)) { deleteCookie(name); }
    });
  }

  /* ----- Eventi verso Google Tag Manager ------------------- */
  /* Ogni evento finisce nel dataLayer: e' Tag Manager a decidere se e a
     chi inviarlo, in base al consenso. I campi non usati vengono azzerati
     perche' il dataLayer ricorda i valori dell'evento precedente. */
  var CAMPI = ["article", "source", "label", "destination", "project", "area", "filter", "form", "percent"];

  function track(name, params) {
    if (!scelta || !(scelta.analytics || scelta.marketing)) return;
    var evento = { event: name };
    CAMPI.forEach(function (campo) { evento[campo] = undefined; });
    Object.keys(params || {}).forEach(function (campo) { evento[campo] = params[campo]; });
    window.dataLayer.push(evento);
  }

  /* ----- Banner -------------------------------------------- */
  /* Il markup del banner e' scritto nell'HTML di ogni pagina: qui si decide
     solo se mostrarlo, togliendo o rimettendo .consent-pending su <html>. */
  var PENDING = "consent-pending";

  function prefs() { return doc.querySelector(".consent-banner__prefs"); }

  function mostraPrefs(aperto) {
    var box = prefs();
    if (!box) return;
    box.hidden = !aperto;
    var btn = doc.querySelector("[data-consent-prefs]");
    if (btn) { btn.setAttribute("aria-expanded", aperto ? "true" : "false"); }
    if (aperto) {
      Array.prototype.forEach.call(box.querySelectorAll("[data-consent-cat]"), function (input) {
        input.checked = !!(scelta && scelta[input.getAttribute("data-consent-cat")]);
      });
    }
  }

  function closeBanner() {
    doc.documentElement.classList.remove(PENDING);
    mostraPrefs(false);
  }

  function showBanner() {
    doc.documentElement.classList.add(PENDING);
  }

  function decide(nuova) {
    var qualcosa = nuova.analytics || nuova.marketing;
    var id = qualcosa ? nuovoId() : "";
    saveChoice(nuova, id);
    if (qualcosa) { registra(id, nuova); }
    pulisciCookie(nuova);
    scelta = nuova;
    closeBanner();

    /* Se Tag Manager era gia' in pagina con una scelta diversa, ricarico:
       i tag ripartono da zero con i soli consensi validi adesso. */
    if (window.rvGTM) { window.location.reload(); return; }

    consenso.aggiorna(nuova);
    if (qualcosa && typeof window.rvCaricaGTM === "function") { window.rvCaricaGTM(); }
    doc.dispatchEvent(new CustomEvent("consent:decided", { detail: nuova }));
  }

  /* I pulsanti stanno nell'HTML fin dall'inizio: ascolto sul documento, cosi'
     funzionano appena questo file viene eseguito, senza doverli ricollegare. */
  doc.addEventListener("click", function (e) {
    if (!e.target.closest) return;

    var apri = e.target.closest("[data-consent-prefs]");
    if (apri) { mostraPrefs(prefs() ? prefs().hidden : false); return; }

    var btn = e.target.closest("[data-consent]");
    if (!btn) return;
    var tipo = btn.getAttribute("data-consent");
    if (tipo === "granted") { decide({ analytics: true, marketing: true }); }
    else if (tipo === "denied") { decide({ analytics: false, marketing: false }); }
    else {
      var nuova = { analytics: false, marketing: false };
      Array.prototype.forEach.call(doc.querySelectorAll("[data-consent-cat]"), function (input) {
        nuova[input.getAttribute("data-consent-cat")] = input.checked;
      });
      decide(nuova);
    }
  });

  /* ----- Link "Gestisci cookie" nel footer ----------------- */
  function addFooterLink() {
    var nav = doc.querySelector(".footer-nav");
    if (!nav || nav.querySelector("[data-consent-open]")) return;
    var li = doc.createElement("li");
    li.innerHTML = '<button type="button" class="link-button" data-consent-open>Gestisci cookie</button>';
    var copy = nav.querySelector(".footer-copy");
    if (copy) { nav.insertBefore(li, copy); } else { nav.appendChild(li); }
  }

  doc.addEventListener("click", function (e) {
    var opener = e.target.closest ? e.target.closest("[data-consent-open]") : null;
    if (opener) { e.preventDefault(); showBanner(); mostraPrefs(true); }
  });

  /* ----- Eventi personalizzati ----------------------------- */
  function slugOf(url) {
    var m = /(?:^|\/)blog\/([^\/?#]+?)(?:\.html)?(?:[?#]|$)/.exec(url);
    return m ? m[1] : "";
  }

  function initEvents() {
    // click verso un articolo: da dove parte (home, elenco blog, altro articolo)
    doc.addEventListener("click", function (e) {
      var link = e.target.closest ? e.target.closest("a[href]") : null;
      if (link) {
        var slug = slugOf(link.getAttribute("href"));
        var here = slugOf(window.location.pathname);
        if (slug && slug !== here) {
          var source = "link";
          if (link.closest(".blog-teaser")) source = "home";
          else if (link.closest(".post-card")) source = "elenco_blog";
          else if (link.closest(".article__body")) source = "dentro_articolo";
          track("article_click", { article: slug, source: source });
        }
        var cta = link.closest(".hero__actions, .cta-magnet, .nav-menu li:last-child");
        if (cta) {
          track("cta_click", { label: (link.textContent || "").trim().slice(0, 60), destination: link.getAttribute("href") });
        }
      }
      var opener = e.target.closest ? e.target.closest("[data-open-case]") : null;
      if (opener) { track("case_open", { project: opener.getAttribute("data-open-case").replace(/^case-/, "") }); }

      var filter = e.target.closest ? e.target.closest(".blog-filter, .case-filter") : null;
      if (filter) {
        track("filter_use", {
          area: filter.classList.contains("blog-filter") ? "blog" : "progetti",
          filter: filter.getAttribute("data-filter")
        });
      }
    });

    // invio riuscito del form contatti
    var status = doc.getElementById("form-status");
    if (status && "MutationObserver" in window) {
      var sent = false;
      new MutationObserver(function () {
        if (!sent && /Messaggio inviato/.test(status.textContent)) {
          sent = true;
          track("generate_lead", { form: "contatti" });
        }
      }).observe(status, { childList: true, characterData: true, subtree: true });
    }

    // quanto si legge di un articolo (25, 50, 75, 100% del testo)
    var body = doc.querySelector(".article__body");
    if (body) {
      var slugNow = slugOf(window.location.pathname) || "articolo";
      var reached = {};
      var ticking = false;
      var check = function () {
        ticking = false;
        var rect = body.getBoundingClientRect();
        var viewBottom = window.innerHeight;
        var progress = (viewBottom - rect.top) / rect.height;
        [25, 50, 75, 100].forEach(function (p) {
          if (!reached[p] && progress >= p / 100) {
            reached[p] = true;
            track("article_progress", { article: slugNow, percent: p });
          }
        });
      };
      window.addEventListener("scroll", function () {
        if (!ticking) { ticking = true; window.requestAnimationFrame(check); }
      }, { passive: true });
      check();
    }
  }

  /* ----- Avvio --------------------------------------------- */
  /* Il banner e la scelta salvata li ha gia' sistemati consenso.js
     nell'<head>, al primo disegno della pagina. Qui restano il link nel
     footer e gli eventi, che hanno bisogno della pagina completa. */
  function avvioInterfaccia() {
    addFooterLink();
    initEvents();
  }

  if (doc.readyState === "loading") { doc.addEventListener("DOMContentLoaded", avvioInterfaccia); } else { avvioInterfaccia(); }
})();
