/**
 * LA BANNIÈRE « VERSION 1 EST SORTIE » — une seule source, un seul interrupteur.
 *
 * POURQUOI UN SCRIPT, ET PAS UNE BANDE ÉCRITE DANS CHAQUE PAGE. Décision de
 * l'Éditeur (maquette validée, C110 à C113, 2026-11-22) : une bande en haut de
 * TOUTES les pages publiques annonce la sortie de la version 1, et elle est
 * faite pour être RETIRÉE plus tard d'un seul geste. Une bande écrite dans une
 * vingtaine de pages et leurs traductions se retire en vingt endroits, et on en
 * oublie un — le visiteur lit alors « Version 1 est sortie » des mois après.
 * Le texte, ses huit langues, son style et son lien vivent donc ICI, et rien
 * d'autre ; les pages ne portent que la balise qui charge ce fichier.
 *
 * L'INTERRUPTEUR. `ACTIF`, ci-dessous. Le passer à `false` retire la bannière de
 * toutes les pages au prochain dépôt du site, sans toucher une seule page. Pour
 * la retirer pour de bon, supprimer ce fichier, sa ligne dans `RACINE_FIXE`
 * (`scripts/site-manifeste.mjs`) et les balises `<script src="/bandeau-v1.js">`
 * — le test `site-bandeau-v1.test.ts` dit lesquelles restent.
 *
 * CE QU'ELLE NE FAIT PAS.
 *  - Elle n'est pas sur les sept pages contractuelles (`cgv`, `cluf`, `support`,
 *    `transfert`, `tiers`, `confidentialite`, `traitement`) : leur empreinte est
 *    scellée et opposée aux clients, y ajouter une ligne de script imposerait
 *    une réacceptation à tout le monde pour une bande. Même exception que
 *    `sonde-api.js`, et pour la même raison.
 *  - Elle n'est ni sur `incident.html`, ni sur les deux pages de repli du QR
 *    code (`/t/`, `/r/`) : ces pages disent autre chose, à quelqu'un qui est
 *    venu pour autre chose.
 *  - Elle se tait sur `/version-1/` elle-même : y renvoyer depuis la page serait
 *    un lien qui se mord la queue.
 *  - Elle n'affirme aucun chiffre. Ce qu'elle dit de la version se lit dans la
 *    page qu'elle annonce, où chaque phrase se vérifie ; le chiffre du banc,
 *    lui, est ENGENDRÉ là-bas, jamais écrit ici.
 *
 * LA LANGUE est celle du document (`<html lang>`), relue quand une page la
 * change — l'accueil bascule sans recharger. Une langue inconnue retombe sur le
 * français, langue de la source. `data-nosnippet` tient la bande hors des
 * extraits de recherche : c'est une annonce passagère, pas le contenu de la page.
 *
 * LE DÉCOR DE NOËL (F2252, décision C125 de l'Éditeur, maquette validée). Du
 * 1er décembre au 6 janvier, la bande s'habille : flocons en CSS, deux sapins en
 * SVG, une guirlande. Le texte, le lien et la structure ne changent pas — le
 * décor est posé AUTOUR, aria-hidden, sous le texte (z-index) et sans capter le
 * pointeur. Hors de la période, la bande est EXACTEMENT celle d'avant : ni
 * classe, ni feuille de style, ni élément de plus. La règle de date est une
 * fonction pure (`dansPeriodeNoel`), exposée pour le test et rien d'autre.
 *
 * Même facture que `sonde-api.js` et `discussion.js` : un IIFE, `var`, aucune
 * dépendance, `defer`, et la page reste entière sans lui.
 */
(function () {
  "use strict";

  /* ⛔ L'INTERRUPTEUR. `false` : plus aucune bannière, nulle part. */
  var ACTIF = true;

  /* La page que la bannière annonce. */
  var CIBLE = "/version-1/";

  /* ─── LE DÉCOR DE NOËL : LA RÈGLE DE DATE (pure, sans DOM) ─────────────────
     La période ordinaire va du 1er décembre au 6 janvier INCLUS, d'après la date
     du NAVIGATEUR du visiteur (jour local) : pas d'horloge serveur, pas de
     réseau, et le décor disparaît seul le 7 janvier, sans rien redéployer.

     ⚠️ NOEL_DEBUT EST UNE EXCEPTION D'UNE SEULE ANNÉE. L'Éditeur a voulu voir le
     décor EN LIGNE tout de suite (2026-11-23), une semaine avant le 1er
     décembre. NOEL_DEBUT avance donc le début de la période — mais seulement
     pour la saison qui commence l'année qu'il nomme (2026, qui court jusqu'au
     6 janvier 2027). Pour toute autre saison, 2027 et suivantes, le début
     redevient le 1er décembre, sans y toucher. Rien à retirer après coup :
     la constante peut rester, ou être supprimée avec le décor. */
  var NOEL_DEBUT = "2026-11-23";
  var NOEL_FIN = 106; /* le 6 janvier, en mois × 100 + jour */

  /* Le jour (mois × 100 + jour) où commence la saison qui s'ouvre en `annee`. */
  function debutDeSaison(annee) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(NOEL_DEBUT);
    if (m && parseInt(m[1], 10) === annee) return parseInt(m[2], 10) * 100 + parseInt(m[3], 10);
    return 1201;
  }

  /* Vrai du 1er décembre au 6 janvier inclus (début avancé la seule année de
     NOEL_DEBUT). `date` est lue en heure LOCALE, comme le calendrier du visiteur. */
  function dansPeriodeNoel(date) {
    var annee = date.getFullYear();
    var jour = (date.getMonth() + 1) * 100 + date.getDate();
    if (jour <= NOEL_FIN) return true; /* début janvier : fin de la saison de l'an dernier */
    return jour >= debutDeSaison(annee);
  }

  /* `?noel=1` force le décor pour la recette, hors saison comme en saison. Il ne
     touche à rien d'autre : il n'est ni retenu ni relayé, il se lit ici seulement. */
  function noelForce(recherche) {
    return /(^|[?&])noel=1(&|$)/.test(recherche || "");
  }

  /* Exposé POUR LE TEST, et rien d'autre : aucune des deux fonctions ne touche au
     DOM. Posé avant tout `return`, pour que la règle se teste même interrupteur éteint. */
  window.KantibatBandeauNoel = { dansPeriodeNoel: dansPeriodeNoel, noelForce: noelForce };

  if (!ACTIF) return;
  if (window.location.pathname.indexOf(CIBLE) === 0) return;

  var NOEL = noelForce(window.location.search) || dansPeriodeNoel(new Date());

  /* ─── LE DÉCOR DE NOËL : LA FEUILLE ET LES PIÈCES ──────────────────────────
     Posées seulement si NOEL. La feuille est écrite UNE fois dans <head> (la CSP
     du site admet 'unsafe-inline' en style) ; tout est préfixé `#bandeau-v1.noel`
     pour ne jamais déborder sur la page. Les valeurs de la maquette validée :
     flocons 3 à 4 px, 6 à 9 s ; sapins 56 px (40 sur téléphone), retrait latéral
     76 px (54) ; guirlande de points de 6 px. */
  var FEUILLE_NOEL = [
    "#bandeau-v1.noel{position:relative;overflow:hidden;isolation:isolate;min-height:68px;"
      + "padding-left:76px !important;padding-right:76px !important;padding-bottom:1.1rem !important}",
    "#bandeau-v1.noel>.noel-texte{position:relative;z-index:1}",
    "#bandeau-v1 .noel-decor{position:absolute;left:0;top:0;right:0;bottom:0;z-index:0;pointer-events:none;overflow:hidden}",
    "#bandeau-v1 .noel-flocon{position:absolute;top:0;border-radius:50%;background:rgba(255,255,255,.72);"
      + "transform:translateY(var(--y,10px));animation:noel-chute var(--duree,7s) linear var(--delai,0s) infinite}",
    "#bandeau-v1 .noel-sapin{position:absolute;bottom:0;display:block;width:56px;height:64px}",
    "#bandeau-v1 .noel-sapin.g{left:8px}",
    "#bandeau-v1 .noel-sapin.d{right:8px}",
    "#bandeau-v1 .noel-boule{animation:noel-clignote 2.4s ease-in-out var(--delai,0s) infinite alternate}",
    "#bandeau-v1 .noel-guirlande{position:absolute;left:76px;right:76px;bottom:3px;display:flex;justify-content:space-between}",
    "#bandeau-v1 .noel-point{flex:0 0 6px;width:6px;height:6px;border-radius:50%;background:var(--c);"
      + "box-shadow:0 0 5px 1px var(--c);animation:noel-scintille 1.8s ease-in-out infinite}",
    "#bandeau-v1 .noel-point:nth-child(3n+2){animation-delay:.6s}",
    "#bandeau-v1 .noel-point:nth-child(3n){animation-delay:1.2s}",
    "@keyframes noel-chute{0%{transform:translate(0,-8px);opacity:0}10%{opacity:1}90%{opacity:1}"
      + "100%{transform:translate(var(--dx,0),var(--noel-h,120px));opacity:0}}",
    "@keyframes noel-clignote{from{opacity:1}to{opacity:.35}}",
    "@keyframes noel-scintille{0%,100%{opacity:1}50%{opacity:.4}}",
    "@media (max-width:640px){",
    "#bandeau-v1.noel{padding-left:54px !important;padding-right:54px !important}",
    "#bandeau-v1 .noel-sapin{width:40px;height:46px}",
    "#bandeau-v1 .noel-sapin.g{left:6px}",
    "#bandeau-v1 .noel-sapin.d{right:6px}",
    "#bandeau-v1 .noel-guirlande{left:54px;right:54px}",
    "#bandeau-v1 .noel-point:nth-child(n+25){display:none}",
    "}",
    /* Mouvement réduit : le décor reste, immobile. */
    "@media (prefers-reduced-motion:reduce){",
    "#bandeau-v1 .noel-flocon,#bandeau-v1 .noel-boule,#bandeau-v1 .noel-point{animation:none !important}",
    "}"
  ].join("\n");

  /* Un sapin : trois étages, un tronc, une étoile, cinq boules qui clignotent. */
  function sapin(cote, delais) {
    var boules = [
      ["24", "24", "#ff6b6b"], ["34", "34", "#e9c46a"], ["19", "43", "#7aa7ff"],
      ["37", "47", "#ffffff"], ["28", "50", "#ff6b6b"]
    ];
    var svg = '<svg class="noel-sapin ' + cote + '" viewBox="0 0 56 64" width="56" height="64" '
      + 'aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">'
      + '<rect x="24" y="54" width="8" height="10" rx="1" fill="#7a4b2a"/>'
      + '<g fill="#2f8f55" stroke="#1f6b3a" stroke-width="1.5" stroke-linejoin="round">'
      + '<polygon points="28,28 52,54 4,54"/><polygon points="28,18 46,40 10,40"/>'
      + '<polygon points="28,11 40,26 16,26"/></g>'
      + '<polygon points="28,1.4 29.4,5.1 33.3,5.3 30.3,7.7 31.3,11.5 28,9.4 24.7,11.5 25.7,7.7 22.7,5.3 26.6,5.1" '
      + 'fill="#e9c46a" stroke="#c9a24a" stroke-width=".6" stroke-linejoin="round"/>';
    for (var i = 0; i < boules.length; i++) {
      svg += '<circle class="noel-boule" style="--delai:' + delais[i] + 's" cx="' + boules[i][0]
        + '" cy="' + boules[i][1] + '" r="2.3" fill="' + boules[i][2] + '"/>';
    }
    return svg + "</svg>";
  }

  /* Onze flocons : colonne, taille, durée, décalage, dérive, hauteur au repos. */
  var FLOCONS = [
    [4, 3, 7.0, 0.0, 6, 14], [13, 4, 8.5, 2.1, -5, 40], [22, 3, 6.5, 4.0, 4, 8],
    [31, 4, 9.0, 1.2, -6, 30], [41, 3, 7.5, 5.3, 5, 22], [51, 4, 6.0, 3.0, -4, 44],
    [60, 3, 8.0, 0.7, 6, 12], [69, 4, 7.0, 4.6, -5, 34], [78, 3, 9.0, 2.6, 4, 18],
    [87, 4, 6.5, 5.8, -6, 38], [95, 3, 8.0, 1.8, 5, 26]
  ];

  /* Le décor entier, en un bloc aria-hidden. Les flocons et la guirlande sont des
     <span> vides : rien à lire pour un lecteur d'écran, rien à cliquer. */
  function decor() {
    var html = '<div class="noel-decor" aria-hidden="true">';
    for (var i = 0; i < FLOCONS.length; i++) {
      var f = FLOCONS[i];
      html += '<span class="noel-flocon" style="left:' + f[0] + '%;width:' + f[1] + 'px;height:' + f[1] + 'px;'
        + '--duree:' + f[2] + 's;--delai:-' + f[3] + 's;--dx:' + f[4] + 'px;--y:' + f[5] + 'px"></span>';
    }
    html += sapin("g", [0, 0.5, 1, 1.5, 2]) + sapin("d", [1, 1.6, 0.2, 0.8, 1.9]);
    html += '<div class="noel-guirlande">';
    var couleurs = ["#e9c46a", "#ff6b6b", "#5fd08a"];
    for (var j = 0; j < 48; j++) html += '<span class="noel-point" style="--c:' + couleurs[j % 3] + '"></span>';
    return html + "</div></div>";
  }

  /* La hauteur de chute des flocons : celle de la bande, relue quand elle change. */
  function hauteurDeChute() {
    if (bande) bande.style.setProperty("--noel-h", (bande.offsetHeight + 8) + "px");
  }

  function poserFeuille() {
    if (document.getElementById("bandeau-v1-noel")) return;
    var style = document.createElement("style");
    style.id = "bandeau-v1-noel";
    style.appendChild(document.createTextNode(FEUILLE_NOEL));
    (document.head || document.documentElement).appendChild(style);
  }

  /* Huit langues, mêmes codes que le reste du site. Chaque entrée : la pastille,
     la phrase, le lien. ⚠️ LA RÉGION CI-DESSOUS EST ENGENDRÉE : le texte de la
     phrase vit dans `scripts/site-version-1-textes.mjs`, et `npm run
     site:version-1` la réécrit — la corriger ici serait perdu au prochain passage.
     Elle suit les interrupteurs de `scripts/site-version-1.mjs` : une bannière qui dit « deux écrans » ne reste pas
     quand la section qu'elle annonce est éteinte. */
  /* DÉBUT TEXTES — engendré par scripts/site-version-1.mjs, ne pas modifier à la main */
  var TEXTES = {
    fr: {
      pastille: "NOUVEAU",
      phrase: "Kantibat Version 1 est sortie : CLI, serveur MCP, deux écrans, un comptage solide.",
      lien: "Voir les nouveautés →"
    },
    en: {
      pastille: "NEW",
      phrase: "Kantibat Version 1 is out: CLI, MCP server, two screens, a solid count.",
      lien: "See what’s new →"
    },
    de: {
      pastille: "NEU",
      phrase: "Kantibat Version 1 ist erschienen: CLI, MCP-Server, zwei Bildschirme, eine solide Zählung.",
      lien: "Das ist neu →"
    },
    es: {
      pastille: "NUEVO",
      phrase: "Kantibat Versión 1 ya está aquí: CLI, servidor MCP, dos pantallas, un recuento sólido.",
      lien: "Ver las novedades →"
    },
    vi: {
      pastille: "MỚI",
      phrase: "Kantibat Phiên bản 1 đã ra mắt: CLI, máy chủ MCP, hai màn hình, phép đếm đáng tin cậy.",
      lien: "Xem điểm mới →"
    },
    zh: {
      pastille: "新",
      phrase: "Kantibat 第 1 版已发布：CLI、MCP 服务器、双屏、可靠的计数。",
      lien: "查看新功能 →"
    },
    ko: {
      pastille: "신규",
      phrase: "Kantibat 버전 1이 출시되었습니다: CLI, MCP 서버, 듀얼 모니터, 탄탄한 계수.",
      lien: "새로운 기능 보기 →"
    },
    ar: {
      pastille: "جديد",
      phrase: "صدر Kantibat الإصدار 1: CLI، خادم MCP، شاشتان، عدّ متين.",
      lien: "اطّلع على الجديد ←"
    }
  };
  /* FIN TEXTES */

  var bande = null;

  function langueDuDocument() {
    var code = (document.documentElement.getAttribute("lang") || "fr").toLowerCase().slice(0, 2);
    return TEXTES[code] ? code : "fr";
  }

  /* Les teintes sont celles du site : l'encre en fond, le papier en texte, le
     bleu de cote pour la pastille — le même bleu que les boutons. Les valeurs de
     repli sont celles des jetons de `:root`, au cas où une page ne les porterait
     pas. */
  function poser() {
    if (!document.body) return;
    var code = langueDuDocument();
    var t = TEXTES[code];

    if (!bande) {
      bande = document.createElement("div");
      bande.id = "bandeau-v1";
      bande.setAttribute("role", "region");
      bande.setAttribute("data-nosnippet", "");
      bande.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;justify-content:center;"
        + "gap:.4rem .9rem;padding:.6rem 1rem;font-family:var(--texte,'Barlow',system-ui,sans-serif);"
        + "font-size:.95rem;line-height:1.4;background:var(--encre,#16181c);color:var(--papier,#f4f2ed);"
        + "text-align:center";
      if (NOEL) {
        poserFeuille();
        bande.className = "noel";
      }
      document.body.insertBefore(bande, document.body.firstChild);
    }

    while (bande.firstChild) bande.removeChild(bande.firstChild);
    bande.setAttribute("lang", code);
    bande.setAttribute("dir", code === "ar" ? "rtl" : "ltr");
    bande.setAttribute("aria-label", t.pastille);

    var pastille = document.createElement("span");
    if (NOEL) pastille.className = "noel-texte";
    pastille.textContent = t.pastille;
    pastille.style.cssText = "background:var(--cote,#1f4fd0);color:#fff;border-radius:.2rem;"
      + "padding:.1rem .5rem;font-family:var(--releve,'JetBrains Mono',ui-monospace,monospace);"
      + "font-size:.75rem;font-weight:700;letter-spacing:.1em";
    bande.appendChild(pastille);

    var phrase = document.createElement("span");
    if (NOEL) phrase.className = "noel-texte";
    phrase.textContent = t.phrase;
    bande.appendChild(phrase);

    var lien = document.createElement("a");
    lien.setAttribute("href", CIBLE);
    if (NOEL) lien.className = "noel-texte";
    lien.textContent = t.lien;
    /* 44 px de hauteur de cible, comme les autres commandes du site. */
    lien.style.cssText = "display:inline-flex;align-items:center;min-height:44px;color:inherit;"
      + "font-weight:600;text-decoration:underline;text-underline-offset:3px";
    bande.appendChild(lien);

    if (NOEL) {
      bande.insertAdjacentHTML("afterbegin", decor());
      hauteurDeChute();
    }
  }

  function demarrer() {
    poser();
    /* L'accueil change de langue sans recharger : on relit l'attribut. */
    if (typeof window.MutationObserver === "function") {
      new window.MutationObserver(poser).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }
    if (NOEL) window.addEventListener("resize", hauteurDeChute);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", demarrer);
  } else {
    demarrer();
  }
})();
