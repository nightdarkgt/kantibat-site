/**
 * L'AVIS « LINUX : RÉTABLIR LES MISES À JOUR » — temporaire, daté, et il se retire seul.
 *
 * POURQUOI. Depuis la migration du site du 1er décembre 2026 (GitHub Pages), le dépôt apt
 * n'est plus servi par `kantibat.com/apt/` (404) : il vit sur `kantibat.fr/apt/`. Un poste
 * Linux installé AVANT cette date garde l'ancienne source, `apt update` échoue et il ne reçoit
 * plus aucune version, alors que l'application, elle, continue de tourner. La version 1.0.9
 * réécrit la source à l'installation — mais ces postes ne peuvent pas la recevoir d'eux-mêmes.
 * Installée une fois à la main, elle les rétablit : ÉPROUVÉ avec les vrais paquets 1.0.8 et 1.0.9
 * (`apt install ./Kantibat-linux-x64.deb` : l'application est conservée, la source est réécrite
 * vers `kantibat.fr`, le `apt update` suivant réussit — voir `docs/apt-hote.md`).
 *
 * DEUX ÉLÉMENTS, UNE SEULE DATE (décision de l'Éditeur C328, variante C) :
 *  - l'ENCADRÉ COMPLET est du HTML statique dans la section Linux de `/installer/` et de
 *    `/en/download/` (`#linux-mises-a-jour`, huit langues dans les dictionnaires de la page),
 *    visible par tout le monde. Il porte l'attribut `data-avis-linux` ; ce script le MASQUE à
 *    l'échéance ;
 *  - le BANDEAU FIN de l'accueil (`/`, `/en/`, `/vi/`) est écrit ici, huit langues, et n'est vu
 *    que par un visiteur sous Linux ; son lien « Comment faire » mène à l'encadré.
 *
 * LA DATE DE FIN. `FIN` ci-dessous : à partir de ce jour (heure locale du visiteur), le
 * bandeau n'est plus posé et l'encadré est masqué, sans rien redéployer. Le test ROUGIT quinze
 * jours plus tard, pour qu'on retire le tout au lieu de le laisser vieillir : ce fichier, sa
 * ligne dans `RACINE_FIXE` (`scripts/site-manifeste.mjs`), les cinq balises, et l'encadré et
 * la ligne de la carte Linux de l'installateur (clés `migrer…` et `sysLinuxMigration`).
 * `?avis-linux=1` force le bandeau sur l'accueil pour la recette (il ne se retient pas).
 *
 * Même facture que `bandeau-v1.js` : un IIFE, `var`, aucune dépendance, `defer`, et la page
 * reste entière sans lui — sans script, l'encadré reste affiché, ce qui est sans danger.
 */
(function () {
  "use strict";

  /* ⛔ LA DATE DE FIN (AAAA-MM-JJ) : plus d'avis à partir de ce jour. */
  var FIN = "2027-03-01";

  /* La commande de `docs/apt-hote.md`, mot pour mot : le test la compare à la page. */
  var COMMANDE = "sudo sed -i 's#kantibat.com/apt/#kantibat.fr/apt/#' /etc/apt/sources.list.d/*.list /etc/apt/sources.list 2>/dev/null ; sudo apt update";

  /* Vrai tant que le jour local est avant `fin`. Pure : aucun DOM. */
  function avisEncore(date, fin) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fin);
    if (!m) return false;
    var jour = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    return jour < parseInt(m[1], 10) * 10000 + parseInt(m[2], 10) * 100 + parseInt(m[3], 10);
  }

  /* Un visiteur sous Linux de bureau : `Linux` dans l'agent, mais pas Android. */
  function sousLinux(agent) {
    return /Linux/.test(agent || "") && !/Android/.test(agent || "");
  }

  function force(recherche) {
    return /(^|[?&])avis-linux=1(&|$)/.test(recherche || "");
  }

  /* Exposé POUR LE TEST, et rien d'autre. Posé avant tout `return`. */
  window.KantibatAvisLinuxApt = { avisEncore: avisEncore, sousLinux: sousLinux, force: force, fin: FIN, commande: COMMANDE };

  var chemin = window.location.pathname || "/";
  var pageInstaller = chemin.indexOf("/installer/") === 0 || chemin.indexOf("/en/download/") === 0;
  /* L'accueil : `/`, `/en/`, `/vi/` (une page par langue qui en a une), avec ou sans `index.html`. */
  var pageAccueil = /^\/([a-z]{2}\/)?(index\.html)?$/.test(chemin);

  /* Après la date : l'encadré et la ligne de la carte Linux, posés dans la page, sont masqués. */
  function masquerEncadre() {
    var el = document.querySelectorAll("[data-avis-linux]");
    for (var i = 0; i < el.length; i++) el[i].hidden = true;
  }

  var echu = !avisEncore(new Date(), FIN);
  if (pageInstaller) {
    if (echu) {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", masquerEncadre);
      else masquerEncadre();
    }
    return;
  }
  if (!pageAccueil) return;
  if (!force(window.location.search)) {
    if (echu) return;
    if (!sousLinux(window.navigator && window.navigator.userAgent)) return;
  }

  /* Huit langues. Le lien mène à l'encadré : la page anglaise pour l'anglais, la page
     d'installation (qui porte les huit langues) pour les autres. */
  var TEXTES = {
    fr: { phrase: "Installé avant le 1er décembre ? La version 1.0.9 rétablit les mises à jour.", lien: "Comment faire" },
    en: { phrase: "Installed before 1 December? Version 1.0.9 restores updates.", lien: "How to" },
    de: { phrase: "Vor dem 1. Dezember installiert? Version 1.0.9 stellt die Updates wieder her.", lien: "So geht’s" },
    es: { phrase: "¿Instalado antes del 1 de diciembre? La versión 1.0.9 restablece las actualizaciones.", lien: "Cómo hacerlo" },
    vi: { phrase: "Đã cài trước ngày 1 tháng 12? Phiên bản 1.0.9 khôi phục cập nhật.", lien: "Cách thực hiện" },
    zh: { phrase: "12 月 1 日之前安装的？1.0.9 版可恢复更新。", lien: "操作方法" },
    ko: { phrase: "12월 1일 이전에 설치하셨나요? 버전 1.0.9에서 업데이트가 복구됩니다.", lien: "방법 보기" },
    ar: { phrase: "ثُبِّت قبل 1 ديسمبر؟ الإصدار 1.0.9 يستعيد التحديثات.", lien: "كيفية ذلك" }
  };
  var PASTILLE = "LINUX";

  var bande = null;

  function langueDuDocument() {
    var code = (document.documentElement.getAttribute("lang") || "fr").toLowerCase().slice(0, 2);
    return TEXTES[code] ? code : "fr";
  }

  /* Fin et sobre : la pastille cernée, le texte, le lien en bleu de cote ; pas de rouge. Les
     valeurs de repli sont celles des jetons de `:root`. */
  function poser() {
    if (!document.body) return;
    var code = langueDuDocument();
    var t = TEXTES[code];

    if (!bande) {
      bande = document.createElement("div");
      bande.id = "avis-linux-apt";
      bande.setAttribute("role", "note");
      bande.setAttribute("data-nosnippet", "");
      bande.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:.3rem .7rem;padding:.55rem 1.2rem;"
        + "background:var(--papier,#f4f2ed);color:var(--encre,#16181c);border-bottom:1px solid var(--filet,#e6e2d8);"
        + "font-family:var(--texte,'Barlow',system-ui,sans-serif);font-size:.92rem;line-height:1.4";
      var bandeau = document.getElementById("bandeau-v1");
      if (bandeau && bandeau.parentNode) bandeau.parentNode.insertBefore(bande, bandeau.nextSibling);
      else document.body.insertBefore(bande, document.body.firstChild);
    }

    while (bande.firstChild) bande.removeChild(bande.firstChild);
    bande.setAttribute("lang", code);
    bande.setAttribute("dir", code === "ar" ? "rtl" : "ltr");
    bande.setAttribute("aria-label", t.phrase);

    var pastille = document.createElement("span");
    pastille.textContent = PASTILLE;
    pastille.style.cssText = "border:1px solid currentColor;padding:.22rem .4rem;line-height:1;letter-spacing:.06em;"
      + "font-family:var(--releve,'JetBrains Mono',ui-monospace,monospace);font-size:.7rem;font-weight:600";
    bande.appendChild(pastille);

    var phrase = document.createElement("span");
    phrase.textContent = t.phrase;
    bande.appendChild(phrase);

    var lien = document.createElement("a");
    lien.setAttribute("href", (code === "en" ? "/en/download/" : "/installer/") + "#linux-mises-a-jour");
    lien.textContent = t.lien;
    /* 44 px de hauteur de cible, comme les autres commandes du site. */
    lien.style.cssText = "display:inline-flex;align-items:center;min-height:44px;color:var(--cote,#1f4fd0);"
      + "font-weight:600;text-decoration:underline;text-underline-offset:3px";
    bande.appendChild(lien);
  }

  function demarrer() {
    poser();
    /* L'accueil change de langue sans recharger : on relit l'attribut. */
    if (typeof window.MutationObserver === "function") {
      new window.MutationObserver(poser).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", demarrer);
  } else {
    demarrer();
  }
})();
