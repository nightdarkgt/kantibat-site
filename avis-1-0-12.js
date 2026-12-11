/**
 * LA MENTION « 1.0.12 : NOS EXCUSES » DE LA PAGE D'INSTALLATION — datée, et elle se retire seule.
 *
 * POURQUOI. La version 1.0.12 (publiée le 2026-12-05 dans la soirée) embarquait une nouvelle
 * version de la base de données interne et ne rouvrait pas les données créées par les versions
 * précédentes : au démarrage, « Kantibat n'a pas pu ouvrir vos données ». Les données n'ont ni
 * été perdues ni modifiées ; la version a été retirée le soir même et la 1.0.13 la corrige. Un
 * client bloqué vient chercher sur le site : la mention l'attend près du bouton de téléchargement
 * Windows et le mène à `/incident-1-0-12.html`, qui porte le texte complet et la marche à suivre.
 *
 * ⚠️ PAS DE BANDEAU, PAS SUR L'ACCUEIL. L'Éditeur l'a tranché le 2026-12-05 (23 h 16 UTC), après
 * avoir vu la variante B de la maquette : « On n'ajoute pas le bandeau sur la page d'accueil,
 * juste au niveau des téléchargements, si besoin ». Ce fichier posait d'abord un bandeau sur cinq
 * pages ; il ne fait plus que MASQUER la mention à l'échéance.
 *
 * OÙ. La mention est du HTML statique dans la carte Windows de `/installer/` et de
 * `/en/download/` (clé `sysExcuses1012`, huit langues dans les dictionnaires de la page). Elle
 * porte l'attribut `data-avis-1-0-12` ; ce script le MASQUE à l'échéance. Le numéro est écrit en
 * entité (`1.0&#46;12`) pour que la release, qui réécrit tout numéro de version de la page
 * d'installation, ne le change pas en 1.0.13.
 *
 * LA DATE DE FIN. `FIN` ci-dessous : à partir de ce jour (heure locale du visiteur), la mention est
 * masquée, sans rien redéployer. Le test ROUGIT quinze jours plus tard, pour qu'on retire le tout
 * au lieu de le laisser vieillir : ce fichier, sa ligne dans `RACINE_FIXE`
 * (`scripts/site-manifeste.mjs`), les deux balises, la ligne de la carte Windows et la clé
 * `sysExcuses1012` des dictionnaires de `site/installer/index.html`. La PAGE
 * `site/incident-1-0-12.html` n'a pas de date de fin : elle reste, avec sa ligne de `RACINE_FIXE`
 * et son entrée de `FICHIERS_EXCLUS` (`scripts/site-indexnow-notification.mjs`).
 * `?avis-1-0-12=1` force la mention pour la recette (il ne se retient pas).
 *
 * Même facture que `avis-linux-apt.js` : un IIFE, `var`, aucune dépendance, `defer`, et la page
 * reste entière sans lui — sans script, la mention reste affichée, ce qui est sans danger.
 */
(function () {
  "use strict";

  /* ⛔ LA DATE DE FIN (AAAA-MM-JJ) : plus de mention à partir de ce jour. */
  var FIN = "2027-01-05";

  /* La page d'excuses, fichier de racine (`RACINE_FIXE`). */
  var CIBLE = "/incident-1-0-12.html";

  /* Vrai tant que le jour local est avant `fin`. Pure : aucun DOM. */
  function avisEncore(date, fin) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fin);
    if (!m) return false;
    var jour = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    return jour < parseInt(m[1], 10) * 10000 + parseInt(m[2], 10) * 100 + parseInt(m[3], 10);
  }

  function force(recherche) {
    return /(^|[?&])avis-1-0-12=1(&|$)/.test(recherche || "");
  }

  /* Exposé POUR LE TEST, et rien d'autre. Posé avant tout `return`. */
  window.KantibatAvis1012 = { avisEncore: avisEncore, force: force, fin: FIN, cible: CIBLE };

  /* Après la date : la mention posée dans la page est masquée. */
  function masquer() {
    var el = document.querySelectorAll("[data-avis-1-0-12]");
    for (var i = 0; i < el.length; i++) el[i].hidden = true;
  }

  if (force(window.location.search) || avisEncore(new Date(), FIN)) return;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", masquer);
  else masquer();
})();
