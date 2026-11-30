/**
 * LE BANDEAU D'INCIDENT — ce que le site dit quand le serveur ne dit plus rien.
 *
 * CE QUI A COÛTÉ CE FICHIER. Le site et le serveur ne sont PAS sur la même
 * machine : ces pages vivent sur GitHub Pages, tandis que `acheter`,
 * `connexion`, `devis`, `sieges`, `abonnement` et `portail` vivent tous sur le
 * VPS, derrière `api.kantibat.com`. C'est une bonne chose — le jour où le VPS
 * tombe, le site, lui, reste debout. C'était aussi le défaut : le site restait
 * debout et continuait d'afficher ses boutons « Acheter » et « Se connecter »,
 * qui menaient à l'écran d'erreur du navigateur. Le site avait l'air sain, le
 * produit avait l'air cassé, et rien n'expliquait quoi que ce soit à personne.
 *
 * L'IRONIE QU'IL FALLAIT LEVER : la page qui existe pour annoncer une panne —
 * `api.kantibat.com/statut` — est hébergée sur la machine dont elle parle. Elle
 * couvre le DÉGRADÉ, pas le MORT. La seule machine encore vivante ce jour-là
 * est celle-ci, et elle se taisait.
 *
 * CE QU'IL FAIT, ET RIEN DE PLUS. Au chargement, il demande `/statut.json` —
 * le contrat plat que le serveur publie déjà pour l'application installée, avec
 * son `Access-Control-Allow-Origin: *` : aucun changement de serveur n'a été
 * nécessaire. Selon la réponse, il pose un bandeau et, dans le seul cas de la
 * panne, détourne les liens vers `incident.html` plutôt que vers le vide.
 *
 * LA RÈGLE QUI GOUVERNE LE RESTE, reprise de `licence-locale/siege-poste.ts` :
 * **l'absence de réponse ne vaut jamais une affirmation.** Là-bas, un serveur
 * muet ne fait jamais cesser un poste ; ici, il ne fait jamais dire « panne
 * générale ». Ce navigateur-ci n'a pas obtenu de réponse : c'est tout ce qu'on
 * sait, et un pare-feu d'entreprise qui filtre `api.kantibat.com` produit
 * exactement le même symptôme. Le bandeau dit donc ce qui est constaté — les
 * services ne répondent pas D'ICI — et `incident.html` explique comment
 * trancher. Un site qui crie « nous sommes en panne » à qui n'a qu'un proxy
 * mal réglé cesse d'être cru le jour où il l'est vraiment.
 *
 * IL NE TOUCHE PAS AUX SEPT PAGES CONTRACTUELLES (`cgv`, `cluf`, `support`,
 * `transfert`, `tiers`, `confidentialite`, `traitement`). Leur empreinte est
 * scellée et opposée aux clients : y ajouter une ligne de script imposerait une
 * réacceptation à tout le monde pour un bandeau. Le lien « Espace client » de
 * leur pied reste donc nu pendant un incident — personne n'achète depuis les
 * CGV, et le prix de l'exception est très inférieur à celui du scellé rompu.
 *
 * `defer`, et la page reste entière sans lui : comme `discussion.js`, dont ce
 * fichier suit la facture — un IIFE, `var`, aucune dépendance, rien qui exige
 * un navigateur récent au-delà de `fetch`.
 */
(function () {
  "use strict";

  var API = "https://api.kantibat.com";
  var STATUT = API + "/statut.json";
  var PAGE_INCIDENT = "/incident.html";
  var CLE_VERS = "kantibat.incident.vers";

  /* Six secondes. En dessous, un mobile de chantier sur un réseau lent
     déclencherait le bandeau alors que le serveur allait répondre ; au-dessus,
     le visiteur a déjà cliqué sur le bouton qu'on voulait détourner. */
  var DELAI_MS = 6000;

  /* Deux minutes entre deux relevés, et jamais moins de trente secondes même
     si l'onglet passe au premier plan dix fois. La réponse porte déjà
     `Cache-Control: max-age=60` — la sonder plus souvent relirait la même
     chose, et une rafale d'onglets rouverts est exactement ce qu'un serveur en
     difficulté n'a pas besoin de recevoir. */
  var PERIODE_MS = 120000;
  var REPOS_MINIMUM_MS = 30000;

  if (typeof window.fetch !== "function") return;

  var etat = "inconnu";
  var dernierReleve = 0;
  var enCours = false;
  var bandeau = null;

  /** Les liens de cette page qui partent chez le serveur.
      Lus UNE FOIS, et seulement pour décider si ce script a quelque chose à
      faire ici. Le détournement, lui, ne s'appuie pas sur cette liste : il
      passe par un écouteur délégué, si bien qu'un lien fabriqué après le
      chargement — l'accueil recompose son pied au changement de langue — est
      pris comme les autres sans qu'on ait à relire quoi que ce soit. */
  function liensServeur() {
    var tous = document.getElementsByTagName("a");
    var retenus = [];
    for (var i = 0; i < tous.length; i++) {
      var cible = tous[i].getAttribute("href") || "";
      if (cible.lastIndexOf(API + "/", 0) === 0) retenus.push(tous[i]);
    }
    return retenus;
  }

  /* ── Le bandeau ──────────────────────────────────────────────────────── */

  function poser(ton, phrase) {
    if (!document.body) return;
    if (!bandeau) {
      bandeau = document.createElement("div");
      bandeau.setAttribute("role", "status");
      /* `polite` et non `assertive` : un lecteur d'écran ne doit pas couper la
         lecture en cours pour une information qui n'est pas une alerte. */
      bandeau.setAttribute("aria-live", "polite");
      bandeau.style.font = "inherit";
      bandeau.style.fontSize = "0.95rem";
      bandeau.style.lineHeight = "1.5";
      bandeau.style.padding = "0.85rem 1.25rem";
      bandeau.style.textAlign = "center";
      document.body.insertBefore(bandeau, document.body.firstChild);
    }
    /* Les teintes sont celles du retour d'envoi de l'accueil (`.retour--ko`),
       pas une couleur neuve : le site n'a qu'une manière de dire « ça n'a pas
       marché », et un bandeau qui en invente une seconde se lit comme un
       élément étranger à la page. */
    if (ton === "panne") {
      bandeau.style.background = "#fbeee7";
      bandeau.style.color = "#8a3417";
      bandeau.style.borderBottom = "1px solid #f0d3c4";
    } else {
      bandeau.style.background = "#f4f2ed";
      bandeau.style.color = "#16181c";
      bandeau.style.borderBottom = "1px solid #dcd8cf";
    }

    while (bandeau.firstChild) bandeau.removeChild(bandeau.firstChild);
    /* `textContent` : `resume` vient de notre serveur, mais une phrase qui
       traverse le réseau ne s'insère pas en HTML pour autant. */
    bandeau.appendChild(document.createTextNode(phrase + " "));
    var lien = document.createElement("a");
    lien.setAttribute("href", PAGE_INCIDENT);
    lien.style.color = "inherit";
    lien.style.textUnderlineOffset = "3px";
    lien.appendChild(document.createTextNode("En savoir plus"));
    bandeau.appendChild(lien);
  }

  function retirer() {
    if (bandeau && bandeau.parentNode) bandeau.parentNode.removeChild(bandeau);
    bandeau = null;
  }

  /* ── Le détournement des liens ───────────────────────────────────────── */

  /* Un écouteur DÉLÉGUÉ, et les `href` restent intacts. Réécrire l'attribut
     aurait deux défauts : le rétablissement du service laisserait des liens
     morts derrière lui, et « copier l'adresse du lien » rendrait l'adresse
     d'une page d'incident à qui voulait celle de la boutique. */
  document.addEventListener("click", function (evenement) {
    if (etat !== "panne") return;
    /* Un clic du milieu, un `Ctrl`, un `Maj` : le visiteur demande un nouvel
       onglet, et il l'obtient — sur l'adresse vraie. On ne détourne que le
       clic ordinaire, celui dont on est sûr de ce qu'il attendait. */
    if (evenement.defaultPrevented) return;
    if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey
      || evenement.shiftKey || evenement.altKey) return;

    var noeud = evenement.target;
    while (noeud && noeud !== document.body && noeud.tagName !== "A") noeud = noeud.parentNode;
    if (!noeud || noeud.tagName !== "A") return;
    var cible = noeud.getAttribute("href") || "";
    if (cible.lastIndexOf(API + "/", 0) !== 0) return;

    /* La destination voulue va dans `sessionStorage`, jamais dans l'adresse :
       elle peut porter une période d'abonnement, et une adresse s'écrit dans
       les journaux et les en-têtes `Referer` que le stockage ne traverse pas. */
    try { window.sessionStorage.setItem(CLE_VERS, cible); } catch (e) { /* refusé : le bouton restera sur l'accueil */ }
    evenement.preventDefault();
    window.location.href = PAGE_INCIDENT;
  }, false);

  /* ── Le relevé ───────────────────────────────────────────────────────── */

  function appliquer(nouvel, phrase) {
    etat = nouvel;
    if (nouvel === "operationnel") { retirer(); return; }
    poser(nouvel === "panne" ? "panne" : "degrade", phrase);
  }

  function relever() {
    if (enCours) return;
    var maintenant = new Date().getTime();
    if (dernierReleve && maintenant - dernierReleve < REPOS_MINIMUM_MS) return;
    dernierReleve = maintenant;
    enCours = true;

    var abandon = null;
    var minuteur = null;
    var options = { headers: { "Accept": "application/json" } };
    if (typeof window.AbortController === "function") {
      abandon = new window.AbortController();
      options.signal = abandon.signal;
      minuteur = window.setTimeout(function () { abandon.abort(); }, DELAI_MS);
    }

    window.fetch(STATUT, options).then(function (reponse) {
      if (minuteur) window.clearTimeout(minuteur);
      /* Une réponse SERVIE mais mauvaise — 502 de la façade, page d'un portail
         Wi-Fi captif — n'est pas une réponse : on ne sait rien de plus qu'avec
         un silence, et on le dit de la même manière. */
      if (!reponse.ok) return null;
      return reponse.json();
    }).then(function (corps) {
      enCours = false;
      if (!corps || typeof corps !== "object") { injoignable(); return; }
      var statut = corps.statut;
      var resume = typeof corps.resume === "string" && corps.resume ? corps.resume : "";
      if (statut === "operationnel") { appliquer("operationnel", ""); return; }
      if (statut === "panne") {
        appliquer("panne", resume || "Nos services sont momentanément indisponibles.");
        return;
      }
      if (statut === "degrade") {
        appliquer("degrade", resume || "Nos services connaissent une perturbation.");
        return;
      }
      /* Un statut qu'on ne connaît pas vient d'un serveur plus récent que ce
         script. On ne dit rien : inventer une lecture serait annoncer une
         panne qu'on n'a pas constatée. */
      appliquer("operationnel", "");
    })["catch"](function () {
      if (minuteur) window.clearTimeout(minuteur);
      enCours = false;
      injoignable();
    });
  }

  function injoignable() {
    appliquer(
      "panne",
      "Nos serveurs ne répondent pas : souscrire, activer un poste ou ouvrir votre espace client "
      + "est momentanément impossible. Le logiciel installé, lui, continue de fonctionner."
    );
  }

  /* Rien à faire sur une page qui ne mène nulle part chez le serveur — et rien
     à faire sur la page d'incident elle-même, qui se passe de son propre
     bandeau. */
  if (window.location.pathname === PAGE_INCIDENT) return;
  if (liensServeur().length === 0) return;

  relever();
  window.setInterval(relever, PERIODE_MS);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) relever();
  }, false);
})();
