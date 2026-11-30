/**
 * LA BALISE D'AUDIENCE — ce que le site annonce au serveur, et rien de plus.
 *
 * POURQUOI ELLE EXISTE. `api.kantibat.com` mesure déjà les pages QU'IL SERT —
 * `/acheter`, l'inscription, le paiement. Mais le parcours ne commence pas là :
 * il commence ici, sur `kantibat.com`, et l'endroit où l'on perd du monde est
 * entre `/tarifs/` et le premier clic vers le serveur. Ces pages-ci vivent sur
 * un hébergement de pages statiques (GitHub Pages) que rien du serveur ne
 * touche ; sans ce fichier, la moitié haute de l'entonnoir n'existe pas.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * AUCUN COOKIE, AUCUN IDENTIFIANT, AUCUN TIERS.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Ce fichier ne lit ni n'écrit aucun cookie, aucun `localStorage`, aucun
 * `sessionStorage`. Il n'emporte pas d'identifiant : il annonce une PAGE, et le
 * serveur reconnaît la visite par une empreinte qu'il calcule lui-même, à
 * partir d'un sel renouvelé chaque jour et conservé nulle part. Rien ici ne
 * survit au chargement.
 *
 * `api.kantibat.com` n'est pas un tiers : c'est le serveur de l'Éditeur, et
 * `sonde-api.js` l'appelle déjà au chargement de ces mêmes pages. La CSP du
 * site l'autorise depuis toujours (`connect-src 'self' https://api.kantibat.com`)
 * — cette balise n'a demandé aucune ouverture.
 *
 * ⛔ ELLE N'EST PAS POSÉE SUR LES SEPT PAGES DU CORPUS CONTRACTUEL — `cgv`,
 * `cluf`, `support`, `transfert`, `tiers`, `confidentialite`, `traitement`.
 * Leur contenu est SCELLÉ et opposable aux clients : y ajouter une ligne de
 * script changerait leur empreinte et imposerait une réacceptation à tout le
 * monde. C'est la règle que `sonde-api.js` tient déjà, pour la même raison, et
 * elle coûte ici la mesure de ces sept pages — assumé, et écrit dans la
 * politique de confidentialité elle-même.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * LA PROVENANCE VOYAGE EN PARAMÈTRE, ET IL LE FAUT.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Le site pose `Referrer-Policy: strict-origin-when-cross-origin` : l'en-tête
 * `Referer` que reçoit `api.kantibat.com` ne porte donc que NOTRE origine, pas
 * celle d'où vient le visiteur. C'est le site qui sait d'où il arrive, et il le
 * repasse tel quel — `r` pour l'hôte référent, `utm_*` recopiés de l'adresse.
 *
 * `defer`, et la page reste entière sans lui : comme `discussion.js` et
 * `sonde-api.js`, dont ce fichier suit la facture — un IIFE, `var`, aucune
 * dépendance, rien qui exige un navigateur récent au-delà de `fetch`.
 *
 * ⚠️ IL DOIT ÊTRE DÉCLARÉ DANS `RACINE_FIXE` de `scripts/site-manifeste.mjs`.
 * Le manifeste déduit les PAGES du sitemap ; ce fichier n'en est pas une.
 * Oublié là, il ne partirait jamais et la mesure serait absente en ligne sans
 * qu'aucune erreur ne le dise.
 */
(function () {
  "use strict";

  var API = "https://api.kantibat.com/audience/vue";

  /**
   * LES PAGES MESURÉES, ÉNUMÉRÉES — et le serveur les énumère AUSSI.
   *
   * Deux listes fermées pour un seul fait, et ce n'est pas une redondance : le
   * serveur ne peut pas faire confiance à ce qu'un navigateur lui annonce, et
   * cette liste-ci évite d'envoyer une requête qu'il refusera. Celle du serveur
   * (`PAGES_SITE_VITRINE`) est la seule qui PROTÈGE ; celle-ci ne fait
   * qu'épargner du trafic.
   *
   * Les sept pages du corpus n'y sont pas, et ne peuvent pas y être : ce script
   * ne leur est pas ajouté.
   */
  var PAGES = [
    "/",
    "/comparatif-logiciels-metre/",
    "/deploiement-entreprise/",
    "/documentation/",
    "/ecoles/",
    "/en/",
    "/entreprises/",
    // LA SEULE ENTRÉE QUI NE VIENNE PAS DU SITEMAP, et il faut dire pourquoi
    // deux fois — parce que deux raisons opposées auraient pu l'en écarter.
    //
    // Elle n'est PAS au sitemap et porte `noindex` : une page qui dit « nos
    // serveurs ne répondent pas » n'a rien à faire dans les résultats de
    // recherche du produit six mois plus tard. Mais le critère de CETTE
    // liste-ci n'est pas « indexée », c'est « le serveur acceptera-t-il la
    // vue » — et il l'accepte, `/incident.html` étant déclarée dans
    // `PAGES_SITE_VITRINE` du dépôt d'abonnement. Sans cette ligne, la vue
    // serait refusée en silence, exactement comme l'ont été celles de `/en/`
    // et `/vi/` pendant des semaines.
    //
    // ⚠️ CE QU'ELLE MESURE, ET CE QU'ELLE NE MESURERA JAMAIS. Le compteur part
    // chez `api.kantibat.com` : le jour où CE serveur est mort, la balise
    // échoue comme tout le reste, et la panne totale restera donc invisible
    // ici. Ce qui se mesure est l'autre moitié — et de très loin la plus
    // fréquente : le serveur debout qui répond « panne » à `/statut.json`,
    // auquel cas `sonde-api.js` détourne vers cette page ET le compteur passe.
    // Plus les réouvertures après coup, depuis un historique. Un chiffre qui
    // sous-estime de façon connue vaut mieux qu'une page dont on ne sait rien.
    "/incident.html",
    "/installer/",
    "/mentions-legales/",
    "/metre-sur-plan-pdf/",
    "/nouveautes/",
    "/tarifs/",
    "/vi/"
  ];

  /**
   * Le jalon que certaines pages posent EN PLUS de leur vue.
   *
   * `/tarifs/` pose `offres_vues` — la seconde marche de l'entonnoir. Sans lui,
   * l'entonnoir démarrerait sur `/acheter`, c'est-à-dire APRÈS le moment où
   * l'on perd le plus de monde. Les autres pages n'en posent aucun : une page
   * vue se dit déjà par sa vue.
   */
  var JALONS = { "/tarifs/": "offres_vues" };

  if (typeof window.fetch !== "function") return;

  /* Le chemin tel que le serveur l'attend : forme canonique, barre finale
     comprise. `/tarifs` sans barre est une 301 côté site ; on n'annonce que la
     forme qui figure au sitemap, sans quoi une même page ferait deux lignes. */
  var chemin = window.location.pathname;
  if (chemin.charAt(chemin.length - 1) !== "/" && chemin.indexOf(".") === -1) chemin += "/";

  var mesuree = false;
  for (var i = 0; i < PAGES.length; i++) if (PAGES[i] === chemin) mesuree = true;
  if (!mesuree) return;

  /* L'hôte référent, RÉDUIT À SON NOM DE DOMAINE et jamais son chemin : celui-ci
     porte des identifiants de fil et des jetons de partage. Le serveur le
     réduit de son côté aussi (`hoteReferent`) — on ne lui envoie pas ce qu'on
     ne veut pas qu'il garde. Une navigation interne ne compte pas : elle ferait
     de notre propre site notre premier apporteur d'affaires. */
  var referent = "";
  try {
    if (document.referrer) {
      var hote = new URL(document.referrer).hostname;
      if (hote && hote !== window.location.hostname) referent = hote;
    }
  } catch (e) { /* un référent illisible n'est pas une provenance */ }

  var params = new URLSearchParams();
  params.set("p", chemin);
  if (referent) params.set("r", "https://" + referent + "/");

  /* Les quatre marques de campagne, recopiées telles quelles. PAS `utm_term`,
     qui recopie ce que le visiteur a TAPÉ dans un moteur — une requête de
     recherche porte des noms d'entreprise, parfois de personnes. Le serveur le
     refuse aussi ; ne pas l'envoyer est la première des deux gardes. */
  var entrantes = new URLSearchParams(window.location.search);
  var MARQUES = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "parrain"];
  for (var m = 0; m < MARQUES.length; m++) {
    var valeur = entrantes.get(MARQUES[m]);
    if (valeur) params.set(MARQUES[m], valeur);
  }

  var jalon = JALONS[chemin];
  if (jalon) params.set("e", jalon);

  var adresse = API + "?" + params.toString();

  /*
   * `sendBeacon` D'ABORD, `fetch` À DÉFAUT.
   *
   * `sendBeacon` survit à la fermeture de l'onglet — c'est-à-dire au seul
   * moment qui définit une SORTIE, la dernière page d'une visite. Un `fetch`
   * ordinaire y serait abandonné, et les pages de sortie seraient
   * systématiquement sous-comptées.
   *
   * Rien n'est lu de la réponse — le serveur rend 204 — donc aucun en-tête CORS
   * n'est nécessaire pour que cela marche. Et RIEN N'EST TENTÉ DEUX FOIS : une
   * mesure perdue est une mesure perdue, et réessayer ferait compter deux fois
   * la même page le jour où le premier envoi avait abouti sans qu'on le sache.
   */
  try {
    if (typeof window.navigator.sendBeacon === "function"
      && window.navigator.sendBeacon(adresse)) return;
  } catch (e) { /* refusé : on retombe sur `fetch` */ }

  try {
    window.fetch(adresse, { method: "GET", mode: "no-cors", keepalive: true })
      ["catch"](function () { /* une mesure qui n'arrive pas ne casse pas la page */ });
  } catch (e) { /* idem */ }
})();
