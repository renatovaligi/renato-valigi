/* =============================================================
   consenso.js
   Consenso predefinito (Consent mode v2) e lettura della scelta salvata.

   Viene caricato nell'<head> di ogni pagina, prima di qualsiasi altro
   script, e non contatta nessun servizio esterno.
   - Imposta tutti i consensi su "negato": statistiche e marketing.
   - Se nel browser c'e' una scelta ancora valida (stessa versione
     dell'informativa, non scaduta) la applica subito.
   - Se non c'e', mostra il banner gia' al primo disegno della pagina.
   Google Tag Manager viene caricato dallo script che segue nell'<head>
   solo quando almeno un consenso e' stato dato.

   Se modifichi la sezione cookie di privacy.html cambia VERSIONE:
   i consensi vecchi decadono e il banner ritorna.
   ============================================================= */
(function () {
  "use strict";

  var VERSIONE = "2026-12-17";
  var CHIAVE = "consent-analytics";
  var GIORNO = 86400000;
  var DURATA_RIFIUTO = 183 * GIORNO;   // dopo un rifiuto non richiedo prima di 6 mesi
  var DURATA_CONSENSO = 365 * GIORNO;  // dopo un consenso richiedo dopo 12 mesi

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  gtag("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied"
  });

  function aggiorna(scelta) {
    var m = scelta.marketing ? "granted" : "denied";
    gtag("consent", "update", {
      analytics_storage: scelta.analytics ? "granted" : "denied",
      ad_storage: m,
      ad_user_data: m,
      ad_personalization: m
    });
  }

  var scelta = null;
  try {
    var dati = JSON.parse(window.localStorage.getItem(CHIAVE) || "null");
    if (dati && dati.versione === VERSIONE && dati.time) {
      var a = dati.value === "granted";
      var m = dati.marketing === "granted";
      var durata = (a || m) ? DURATA_CONSENSO : DURATA_RIFIUTO;
      if (Date.now() - dati.time <= durata) { scelta = { analytics: a, marketing: m }; }
    }
  } catch (e) { /* memoria locale non disponibile: si richiede la scelta */ }

  if (scelta) { aggiorna(scelta); }
  else { document.documentElement.classList.add("consent-pending"); }

  window.rvConsenso = { versione: VERSIONE, chiave: CHIAVE, scelta: scelta, aggiorna: aggiorna };
})();
