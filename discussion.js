/*
 * La bulle de discussion de kantibat.com.
 *
 * UN FICHIER SÉPARÉ, ET C'EST UNE ENTORSE ASSUMÉE. Le site n'a aucun autre `.js`
 * ni `.css` : tout y est en ligne dans chaque page, pour zéro requête et zéro
 * risque de page sans habillage. Mais ce fichier fait six cents lignes avec son
 * dictionnaire en huit langues, et le recopier dans chaque page rendrait toute
 * correction impossible à tenir. Il n'est PAS une ressource externe — il part
 * avec le site, depuis le même hébergement, et `script-src 'self'` l'autorise
 * déjà. Voir LISEZMOI.md, § « Parti pris visuel ».
 *
 * ⚠️ IL DOIT ÊTRE DÉCLARÉ DANS `RACINE_FIXE` de `scripts/site-manifeste.mjs`.
 * Le manifeste déduit les PAGES du sitemap ; ce fichier n'en est pas une. Oublié
 * là, il ne partirait jamais et la bulle serait absente en ligne sans qu'aucune
 * erreur ne le dise.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * QUATRE RÈGLES DU SITE, TENUES ICI.
 *
 * 1. AUCUN CONTRÔLE INERTE. La bulle n'existe pas dans le HTML : ce script la
 *    crée. Sans JavaScript, la page reste entière et le formulaire de contact
 *    (`envoyer.php`) reste la voie — inchangé. Même parti pris que le sélecteur
 *    de langue, `hidden` puis révélé.
 * 2. UNE ABSENCE DE MESURE N'EST PAS UNE MESURE DE ZÉRO. Le champ `duree` n'est
 *    envoyé que s'il a réellement été relevé.
 * 3. LE POT DE MIEL SANS DÉCALAGE `left`/`right` — c'est ce qui le garde correct
 *    en arabe, où la page passe en `rtl`.
 * 4. LE RETOUR D'ÉTAT est une région `role="status"` révélée VIDE puis remplie
 *    50 ms plus tard : sans ce délai, aucun lecteur d'écran n'annonce.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * AUCUN CHAMP DE FICHIER, nulle part. C'est une absence de chemin, pas un
 * filtre : l'API refuse de son côté tout `multipart` en 415 sans même le lire.
 *
 * AUCUN COOKIE. Le jeton du fil vit dans `localStorage` : un cookie posé par
 * `api.kantibat.com` depuis cette page serait tiers, donc bloqué, et ferait
 * entrer la bulle dans le régime du bandeau de consentement que ce site n'a
 * délibérément pas.
 *
 * ES5, `var` et `function`, comme le reste du site.
 */
(function () {
  "use strict";

  var API = "https://api.kantibat.com";
  var CLE_FIL = "kantibat-discussion";
  var CLE_LANGUE = "kantibat-langue";
  /* LA FENÊTRE OUVERTE OU REPLIÉE, DANS `sessionStorage` — et pas dans
     `localStorage` comme le fil. Chaque lien du site recharge la page, donc
     rejoue ce script depuis zéro : sans cette clé, une conversation commencée
     se referme au premier lien suivi, et le visiteur parti lire les tarifs
     revient sur une bulle repliée en croyant avoir tout perdu. Le fil, lui,
     survivait déjà — c'est la FENÊTRE qui ne suivait pas.

     LA PORTÉE ONGLET EST VOULUE. `localStorage` est partagé entre les onglets
     et survit à la fermeture du navigateur : la fenêtre se déplierait toute
     seule dans un onglet d'à côté, et le mois suivant sur une page où personne
     ne l'a demandée. `sessionStorage` dit exactement ce qu'on veut dire — le
     temps de cette visite, dans cet onglet-là. Ce n'est toujours pas un cookie,
     et rien n'en sort de la page. */
  var CLE_OUVERTE = "kantibat-discussion-fenetre";
  var DELAI_MINIMUM_MS = 3000;

  /* Deux messages du même auteur à moins de cinq minutes d'écart forment UN
     bloc : un seul avatar, un seul nom, une seule heure. C'est ce qui distingue
     un fil de discussion d'une liste d'enregistrements — et c'est aussi ce qui
     rend l'heure lisible, puisqu'elle ne se répète plus à chaque ligne. */
  var FENETRE_GROUPE_MS = 5 * 60 * 1000;

  /* On ne recolle le fil au bas que si le lecteur Y ÉTAIT DÉJÀ. Quelqu'un qui
     remonte lire une réponse plus haut ne doit pas être ramené de force chaque
     fois qu'un message arrive. Soixante pixels de marge : le bas « à peu près ». */
  var MARGE_BAS_PX = 60;

  /*
   * ⚠️ CE QUI FAISAIT QUE LA TRADUCTION N'ARRIVAIT JAMAIS.
   *
   * La réponse de l'éditeur est écrite en base et envoyée AUSSITÔT, à l'état
   * `en_attente` ; sa traduction est posée quelques secondes plus tard. Le
   * widget, lui, demandait `?depuis=<dernier rang vu>` : un message déjà affiché
   * n'était jamais redemandé. La traduction arrivait en base et n'atteignait
   * jamais l'écran — le visiteur lisait du français, pour toujours.
   *
   * Le serveur annonce pourtant l'attente dans `traduction`, et le fait EXPRÈS
   * pour ce widget. On la suit donc : tant qu'un message est en attente, le
   * sondage redescend `depuis` juste avant lui pour le redemander, et la bulle
   * est REMPLACÉE sur place au lieu d'être ajoutée une seconde fois.
   *
   * Le nombre de relances est BORNÉ. Une traduction finit toujours par tomber
   * sur `faite` ou `echouee`, mais un serveur redémarré au mauvais moment peut
   * laisser un message en attente : sans borne, chaque sondage redemanderait
   * alors le fil entier, toutes les deux secondes, pour toujours.
   */
  var RELANCES_TRADUCTION = 30;

  /*
   * Les huit langues du site. Le FRANÇAIS EST LA SOURCE, écrit ici en clair :
   * c'est la seule langue qui ne peut pas manquer, et la retrouver dans un
   * dictionnaire l'exposerait à disparaître comme les autres.
   */
  var FR = {
    ouvrir: "Nous écrire",
    titre: "Comment pouvons-nous vous aider ?",
    sous: "Nous répondons nous-mêmes, en direct.",
    champ: "Écrivez votre message…",
    envoyer: "Envoyer",
    fermer: "Réduire",
    erreur: "Le message n'est pas parti. Réessayez dans un instant.",
    vide: "Écrivez votre question avant d'envoyer.",
    accueil: "Bonjour, écrivez-nous votre question.",
    donnees: "Un humain vous répond. Cette discussion est enregistrée le temps d'y répondre.",
    emojis: "Émojis",
    menu: "Autres actions",
    agrandir: "Agrandir la fenêtre",
    reduireFenetre: "Réduire la fenêtre",
    transcription: "Télécharger la transcription",
    enLigne: "En ligne",
    absent: "Absent",
    occupe: "Occupé",
    vous: "Vous",
    nous: "Kantibat",
    traduit: "traduit automatiquement",
    enTraduction: "traduction en cours…",
    aujourdhui: "Aujourd'hui",
    hier: "Hier"
  };

  var TRADUCTIONS = {
    en: {
      ouvrir: "Message us", titre: "How can we help?",
      sous: "We answer ourselves, live.", champ: "Write your message…",
      envoyer: "Send", fermer: "Minimise",
      erreur: "The message did not go through. Try again shortly.",
      vide: "Write your question before sending.",
      accueil: "Hello, write us your question.",
      donnees: "A human answers you. This conversation is stored only as long as needed to answer.",
      traduit: "automatically translated", enTraduction: "translating…",
      aujourdhui: "Today", hier: "Yesterday",
      emojis: "Emojis", menu: "More actions", agrandir: "Expand window", reduireFenetre: "Shrink window", transcription: "Download transcript", vous: "You", nous: "Kantibat", enLigne: "Online", absent: "Away", occupe: "Busy"
    },
    de: {
      ouvrir: "Schreiben Sie uns", titre: "Wie können wir Ihnen helfen?",
      sous: "Wir antworten selbst, direkt.", champ: "Ihre Nachricht…",
      envoyer: "Senden", fermer: "Minimieren",
      erreur: "Die Nachricht wurde nicht gesendet. Bitte gleich erneut versuchen.",
      vide: "Schreiben Sie Ihre Frage, bevor Sie senden.",
      accueil: "Guten Tag, schreiben Sie uns Ihre Frage.",
      donnees: "Ein Mensch antwortet Ihnen. Dieses Gespräch wird nur so lange gespeichert, wie zur Antwort nötig.",
      traduit: "automatisch übersetzt", enTraduction: "wird übersetzt…",
      aujourdhui: "Heute", hier: "Gestern",
      emojis: "Emojis", menu: "Weitere Aktionen", agrandir: "Fenster vergrößern", reduireFenetre: "Fenster verkleinern", transcription: "Verlauf herunterladen", vous: "Sie", nous: "Kantibat", enLigne: "Online", absent: "Abwesend", occupe: "Beschäftigt"
    },
    es: {
      ouvrir: "Escríbanos", titre: "¿Cómo podemos ayudarle?",
      sous: "Respondemos nosotros mismos, en directo.", champ: "Escriba su mensaje…",
      envoyer: "Enviar", fermer: "Minimizar",
      erreur: "El mensaje no se envió. Inténtelo de nuevo en un momento.",
      vide: "Escriba su pregunta antes de enviar.",
      accueil: "Hola, escríbanos su pregunta.",
      donnees: "Le responde una persona. Esta conversación se guarda solo el tiempo necesario para responder.",
      traduit: "traducido automáticamente", enTraduction: "traduciendo…",
      aujourdhui: "Hoy", hier: "Ayer",
      emojis: "Emojis", menu: "Más acciones", agrandir: "Ampliar la ventana", reduireFenetre: "Reducir la ventana", transcription: "Descargar la transcripción", vous: "Usted", nous: "Kantibat", enLigne: "En línea", absent: "Ausente", occupe: "Ocupado"
    },
    vi: {
      ouvrir: "Nhắn cho chúng tôi", titre: "Chúng tôi có thể giúp gì cho bạn?",
      sous: "Chúng tôi tự trả lời, trực tiếp.", champ: "Viết tin nhắn của bạn…",
      envoyer: "Gửi", fermer: "Thu nhỏ",
      erreur: "Tin nhắn chưa gửi được. Vui lòng thử lại sau giây lát.",
      vide: "Hãy viết câu hỏi trước khi gửi.",
      accueil: "Xin chào, hãy viết câu hỏi của bạn.",
      donnees: "Một người thật trả lời bạn. Cuộc trò chuyện này chỉ được lưu trong thời gian cần để trả lời.",
      traduit: "dịch tự động", enTraduction: "đang dịch…",
      aujourdhui: "Hôm nay", hier: "Hôm qua",
      emojis: "Biểu tượng", menu: "Thao tác khác", agrandir: "Mở rộng cửa sổ", reduireFenetre: "Thu nhỏ cửa sổ", transcription: "Tải bản ghi", vous: "Bạn", nous: "Kantibat", enLigne: "Đang trực tuyến", absent: "Vắng mặt", occupe: "Đang bận"
    },
    zh: {
      ouvrir: "联系我们", titre: "我们能为您做些什么？",
      sous: "我们亲自实时回复。", champ: "请输入您的消息…",
      envoyer: "发送", fermer: "最小化",
      erreur: "消息未能发送，请稍后重试。",
      vide: "发送前请先写下您的问题。",
      accueil: "您好，请写下您的问题。",
      donnees: "由真人回复。此对话仅在回复所需期间保存。",
      traduit: "自动翻译", enTraduction: "翻译中…",
      aujourdhui: "今天", hier: "昨天",
      emojis: "表情", menu: "更多操作", agrandir: "放大窗口", reduireFenetre: "缩小窗口", transcription: "下载记录", vous: "您", nous: "Kantibat", enLigne: "在线", absent: "离开", occupe: "忙碌中"
    },
    ko: {
      ouvrir: "문의하기", titre: "무엇을 도와드릴까요?",
      sous: "저희가 직접 실시간으로 답변합니다.", champ: "메시지를 입력하세요…",
      envoyer: "보내기", fermer: "최소화",
      erreur: "메시지가 전송되지 않았습니다. 잠시 후 다시 시도해 주세요.",
      vide: "보내기 전에 질문을 입력해 주세요.",
      accueil: "안녕하세요, 질문을 남겨 주세요.",
      donnees: "사람이 직접 답변합니다. 이 대화는 답변에 필요한 기간 동안만 저장됩니다.",
      traduit: "자동 번역됨", enTraduction: "번역 중…",
      aujourdhui: "오늘", hier: "어제",
      emojis: "이모지", menu: "추가 작업", agrandir: "창 확대", reduireFenetre: "창 축소", transcription: "대화 내용 저장", vous: "고객님", nous: "Kantibat", enLigne: "온라인", absent: "부재중", occupe: "다른 용무 중"
    },
    ar: {
      ouvrir: "راسلنا", titre: "كيف يمكننا مساعدتك؟",
      sous: "نردّ بأنفسنا، مباشرة.", champ: "اكتب رسالتك…",
      envoyer: "إرسال", fermer: "تصغير",
      erreur: "لم تُرسل الرسالة. أعد المحاولة بعد قليل.",
      vide: "اكتب سؤالك قبل الإرسال.",
      accueil: "مرحبًا، اكتب لنا سؤالك.",
      donnees: "يردّ عليك إنسان. تُحفظ هذه المحادثة فقط للمدة اللازمة للرد.",
      traduit: "مُترجَم آليًا", enTraduction: "جارٍ الترجمة…",
      aujourdhui: "اليوم", hier: "أمس",
      emojis: "الرموز", menu: "إجراءات أخرى", agrandir: "تكبير النافذة", reduireFenetre: "تصغير النافذة", transcription: "تنزيل المحادثة", vous: "أنت", nous: "Kantibat", enLigne: "متصل", absent: "غير متصل", occupe: "مشغول"
    }
  };

  var mots = FR;
  var langue = "fr";

  function choisirLangue() {
    var code = "";
    try { code = window.localStorage.getItem(CLE_LANGUE) || ""; } catch (e) { code = ""; }
    if (!code) code = (document.documentElement.getAttribute("lang") || "fr");
    code = String(code).slice(0, 2).toLowerCase();
    mots = TRADUCTIONS[code] || FR;
    langue = code;
    return code;
  }

  /*
   * ⚠️ LA LANGUE SE CHOISIT APRÈS QUE LA BULLE EST FAITE, et c'est le cas
   * NORMAL — pas un cas limite.
   *
   * Le sélecteur de `index.html` réécrit la page SUR PLACE : `appliquer()` pose
   * `lang` sur `<html>`, retraduit tout ce qui porte `data-t`, et ne recharge
   * rien. Cette bulle-ci, elle, lisait la langue UNE FOIS, au démarrage, et
   * n'en changeait plus jamais. Une page passée en français gardait donc une
   * fenêtre de discussion en vietnamien, en plein milieu — constaté sur le site
   * en ligne, le 2026-08-15, et c'est ce que ces deux canaux réparent :
   *
   *   1. l'attribut `lang` du document, observé — c'est le geste du sélecteur,
   *      et il vaut pour n'importe quel autre code qui changerait la langue de
   *      la page sans rien savoir de cette bulle ;
   *   2. `storage`, pour l'onglet D'À CÔTÉ : la langue choisie est retenue dans
   *      `localStorage`, et un second onglet resté ouvert doit suivre.
   *
   * On NE recharge pas la page et on ne redemande rien au serveur : le fil
   * affiché est réhabillé sur place, message par message. Un visiteur qui
   * change de langue au milieu d'une conversation ne perd donc pas ce qu'il
   * était en train d'écrire.
   */
  function relireLangue() {
    var avant = langue;
    choisirLangue();
    if (langue === avant) return;
    if (etat.habiller) etat.habiller();
    habillerFil();
    /* La pastille redit le MÊME état, avec le mot de la nouvelle langue : on ne
       redemande pas `/discussion/etat`, dont la réponse n'a pas changé. */
    if (etat.presence) marquerPresence(etat.presence);
  }

  function suivreLangue() {
    if (typeof MutationObserver === "function") {
      new MutationObserver(relireLangue).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["lang"]
      });
    }
    /* `null` en clé : c'est un `localStorage.clear()`, qui efface aussi la
       langue retenue. */
    window.addEventListener("storage", function (evenement) {
      if (!evenement || evenement.key === null || evenement.key === CLE_LANGUE) relireLangue();
    });
  }

  /* Le style, injecté par le script : `style-src 'unsafe-inline'` l'autorise, et
     il n'a de sens que si la bulle existe.

     ─────────────────────────────────────────────────────────────────────────
     LE BLEU DE LA BULLE EST À ELLE, ET C'EST DÉLIBÉRÉ.

     `--kb-bleu` (#163892) est le bleu du site DESCENDU EN CLARTÉ, à teinte
     constante : même 224°, même saturation, la lumière en moins. Ce n'est donc
     pas une autre couleur, c'est la même en plus grave — et c'est ce qui permet
     à la bulle de ne pas répéter l'aplat vif de la page tout en restant
     reconnaissable comme la sienne.

     `--cote` (#1f4fd0) N'EST PAS TOUCHÉ. Il reste la couleur d'action du site —
     liens, repères, cotes — et la bulle est la seule surface qui s'en écarte.
     Repeindre `--cote` repeindrait le site entier : c'est une décision d'une
     tout autre portée, et elle ne se prend pas depuis ce fichier.

     C'est aussi pourquoi `--kb-bleu` est posé ICI, sans valeur de repli dans
     chaque `var()`, à l'inverse de `--papier` ou `--filet` : ceux-là viennent de
     la PAGE, qui pourrait ne pas les définir ; celui-ci vient de cette feuille,
     qui est toujours là quand ses règles le sont.
     ─────────────────────────────────────────────────────────────────────────
     TROIS PLANS, TROIS FONDS — et c'est CE QUI FAIT EXISTER LES BULLES.

     Le fil est sur `--papier` (#f4f2ed), nos réponses sont sur `--surface`
     (blanc) et les messages du visiteur sur `--kb-bleu`. Un fil blanc
     avec des bulles beiges — ce qu'on avait — donnait trois rectangles pâles
     alignés à gauche qui se lisaient comme des CHAMPS DE SAISIE désactivés,
     pas comme une conversation. Constaté sur le site en ligne, le 2026-08-13.

     LE VISITEUR EST À DROITE, EN BLEU. C'est l'usage de toutes les messageries,
     et l'inverse de ce que faisait ce fichier. Le piège était dans les noms :
     l'ancienne classe `kb-nous` désignait le VISITEUR et `kb-eux` KANTIBAT —
     l'exact contraire du dictionnaire, où `mots.nous` vaut « Kantibat ». D'où
     `kb-de-vous` et `kb-de-nous`, qui se lisent comme le dictionnaire.

     LE BLEU EST DONC À DEUX ENDROITS : l'en-tête et les messages du visiteur.
     Ils ne se confondent pas, parce que le fil les sépare — bande pleine largeur
     en haut, bulles de 80 % contre le bord droit en dessous, et du papier entre
     les deux. C'est l'ancien fil BLANC qui interdisait ce partage, faute de quoi
     que ce soit pour marquer la limite.
     ───────────────────────────────────────────────────────────────────────── */
  function poserStyle() {
    var css = [
      /* LE BLEU DE LA BULLE, déclaré une fois. Le changer ici les change tous :
         le lanceur, l'en-tête, les messages du visiteur et la pastille d'envoi. */
      ":root{--kb-bleu:#163892}",
      ".kb-bulle{position:fixed;inset-inline-end:1.25rem;inset-block-end:1.25rem;z-index:60;",
      "  border:0;border-radius:999px;padding:.8rem 1.3rem;cursor:pointer;",
      "  background:var(--kb-bleu);color:#fff;font:600 1rem/1.2 var(--texte,sans-serif);",
      "  box-shadow:0 24px 70px -20px rgba(28,27,25,.26);transition:filter .15s ease}",
      /* Sur un téléphone, la bulle couvrait les dernières lignes du pied de
         page : la page finit un peu plus bas qu'elle (F2858). */
      "@media (max-width:48rem){body{padding-block-end:5.5rem}}",
      ".kb-bulle:hover{filter:brightness(1.12)}",
      ".kb-bulle:active{transform:translateY(1px)}",
      /* 17 px, pas 16 : le site tourne à 19 px, et une bulle plus petite que la
         page qu'elle recouvre se lit mal — c'est ce qu'on a constaté en ligne. */
      ".kb-panneau{font:1.0625rem/1.55 var(--texte,sans-serif);",
      "  position:fixed;inset-inline-end:1.25rem;inset-block-end:1.25rem;z-index:61;",
      "  width:min(24rem,calc(100vw - 2.5rem));max-height:min(36rem,calc(100vh - 2.5rem));",
      "  display:flex;flex-direction:column;background:var(--surface,#fff);",
      "  border:1px solid var(--filet,#e6e2d8);border-radius:14px;overflow:hidden;",
      "  box-shadow:0 28px 80px -22px rgba(28,27,25,.34)}",

      /* L'EN-TÊTE TIENT SUR UNE LIGNE ET DEMIE. Il en faisait trois (titre,
         sous-titre, présence) sur un panneau de 34 rem : le fil n'avait plus la
         place d'exister. Le sous-titre a rejoint l'accueil, où il est lu une
         fois, au bon moment — quand le fil est encore vide. */
      ".kb-tete{position:relative;background:var(--kb-bleu);color:#fff;",
      "  padding:.65rem .75rem;display:flex;align-items:center;gap:.6rem}",
      ".kb-titres{min-width:0}",
      /* PAS `--titre` ICI. Barlow Condensed est fait pour les grands titres du
         site ; à 1 rem, en blanc sur bleu, il devient illisible. Le corps de
         texte s'en charge, en demi-gras. */
      /* ⚠️ NI `nowrap` NI `ellipsis` ICI. Le titre les portait quand il tenait
         en deux mots ; « Comment pouvons-nous vous aider ? » demande 259 px
         pour 251 disponibles, et il sortait tronqué à « …vous aide… ». La coupe
         aurait été SILENCIEUSE et dépendante de la langue — l'allemand et le
         vietnamien sont plus longs encore. Il revient donc à la ligne, et
         .95rem lui suffit à tenir sur une seule en français. */
      ".kb-tete h2{margin:0;font:600 .95rem/1.25 var(--texte,sans-serif)}",
      /* `.92` et non `.8` : sous ce seuil, du blanc sur #1f4fd0 passe sous le
         contraste minimal, et cette ligne dit justement qui répond. */
      ".kb-etat{display:flex;align-items:center;gap:.4rem;margin:.05rem 0 0;",
      "  font-size:.78rem;line-height:1.3;opacity:.92}",
      ".kb-pastille{width:.45rem;height:.45rem;border-radius:50%;background:#9aa3ad;",
      "  flex:0 0 auto}",
      ".kb-pastille.kb-actif{background:#5ee08a;box-shadow:0 0 0 3px rgba(94,224,138,.3)}",
      /* L'AMBRE DIT « ça peut tarder », pas « personne ». Elle se distingue du
         vert ET du gris à la fois, ce qu'aucune nuance de vert ne ferait. */
      ".kb-pastille.kb-occupe{background:#f0b849;box-shadow:0 0 0 3px rgba(240,184,73,.3)}",
      ".kb-portrait{width:2.3rem;height:2.3rem;border-radius:50%;object-fit:cover;",
      "  flex:0 0 auto;background:rgba(255,255,255,.2)}",
      ".kb-tete .kb-portrait{box-shadow:0 0 0 2px rgba(255,255,255,.28)}",
      ".kb-outils{display:flex;gap:.15rem;margin-inline-start:auto;align-items:center}",
      ".kb-outils button{background:none;border:0;color:#fff;cursor:pointer;",
      "  font-size:1.15rem;line-height:1;padding:.2rem .35rem;border-radius:6px}",
      ".kb-outils button:hover{background:rgba(255,255,255,.18)}",
      ".kb-fermer{font-size:1.35rem}",

      /* LE FIL. `overscroll-behavior:contain` empêche la page de défiler derrière
         quand on arrive en bout de fil — sur mobile, c'est ce qui donnait
         l'impression que la bulle « lâchait » sous le doigt. */
      ".kb-fil{flex:1;overflow-y:auto;overscroll-behavior:contain;margin:0;",
      "  padding:.9rem .8rem 1rem;list-style:none;background:var(--papier,#f4f2ed);",
      "  scrollbar-width:thin;scrollbar-color:#cfcabf transparent}",

      /* UN BLOC PAR PRISE DE PAROLE : l'avatar, le nom et l'heure une fois, puis
         autant de bulles que de messages. `align-items:flex-end` colle l'avatar
         au bas du bloc, contre la dernière bulle. */
      ".kb-groupe{display:flex;align-items:flex-end;gap:.45rem;margin:0 0 .75rem}",
      /* `row-reverse` et non `margin-inline-start:auto` : c'est ce qui garde
         l'avatar du bon côté quand la page passe en `rtl` pour l'arabe. */
      ".kb-groupe.kb-de-vous{flex-direction:row-reverse}",
      ".kb-corps{display:flex;flex-direction:column;min-width:0;max-width:80%}",
      ".kb-de-vous .kb-corps{align-items:flex-end}",
      ".kb-mini{width:1.9rem;height:1.9rem;margin-bottom:.1rem;",
      "  box-shadow:0 0 0 1px var(--filet,#e6e2d8)}",
      ".kb-meta{display:flex;align-items:baseline;gap:.4rem;margin:0 0 .22rem;",
      "  padding-inline:.25rem;font-size:.75rem;color:var(--graphite,#5f636b)}",
      /* L'HEURE EN JETBRAINS MONO, comme les cotes et les relevés du site : un
         chiffre qui se lit d'un coup d'œil, et la signature de la maison. */
      ".kb-heure{font-family:var(--releve,ui-monospace,monospace);font-size:.72rem;",
      "  letter-spacing:.01em;opacity:.85}",
      ".kb-msg{margin:0;padding:.5rem .8rem;border-radius:14px;",
      "  overflow-wrap:anywhere;white-space:pre-wrap;font-size:1rem;line-height:1.5}",
      ".kb-msg+.kb-msg{margin-top:.2rem}",
      ".kb-de-nous .kb-msg{background:var(--surface,#fff);color:var(--encre,#16181c);",
      "  border:1px solid var(--filet,#e6e2d8)}",
      ".kb-de-vous .kb-msg{background:var(--kb-bleu);color:#fff}",
      /* LE COIN CARRÉ DE LA DERNIÈRE BULLE tient lieu de pointe. En propriétés
         logiques, donc juste en arabe sans une seule règle de plus. */
      ".kb-de-nous .kb-msg:last-child{border-end-start-radius:5px}",
      ".kb-de-vous .kb-msg:last-child{border-end-end-radius:5px}",
      /* LE MESSAGE PARTI MAIS PAS ENCORE CONFIRMÉ. Il s'affiche tout de suite —
         sans quoi on tape dans le vide pendant l'aller-retour — mais en retrait,
         et il DISPARAÎT si l'envoi échoue : jamais un faux « envoyé ». */
      ".kb-msg.kb-encours{opacity:.5}",
      ".kb-origine{display:block;margin-top:.3rem;font-size:.8rem;opacity:.72}",
      ".kb-origine.kb-attente{font-style:italic;opacity:.6}",

      /* LE SÉPARATEUR DE JOUR : deux filets et une date au milieu. */
      ".kb-jour{display:flex;align-items:center;gap:.6rem;margin:.1rem 0 .8rem;",
      "  color:var(--graphite,#5f636b);font-size:.74rem;letter-spacing:.02em}",
      ".kb-jour::before,.kb-jour::after{content:\"\";flex:1;height:1px;",
      "  background:var(--filet-fort,#dcd8cf)}",

      /* L'ACCUEIL, tant que le fil est vide. Il porte le sous-titre repris de
         l'en-tête : c'est le moment où il sert, et il ne coûte plus une ligne
         permanente. */
      ".kb-intro{margin:.2rem 0 1rem;padding:0 .4rem;text-align:center}",
      ".kb-intro strong{display:block;font-weight:600;font-size:1rem;",
      "  color:var(--encre,#16181c);margin-bottom:.2rem}",
      ".kb-intro span{display:block;font-size:.9rem;line-height:1.5;",
      "  color:var(--graphite,#5f636b)}",

      /* LE COMPOSEUR. Un champ arrondi qui contient tout : la saisie, les émojis
         et l'envoi. L'ancien bouton bleu pleine largeur prenait 3 rem sous le
         champ — sur un panneau de 36 rem, c'est une bulle de conversation en
         moins à l'écran. */
      ".kb-bas{position:relative;border-top:1px solid var(--filet,#e6e2d8);",
      "  padding:.6rem .7rem .7rem;background:var(--surface,#fff)}",
      ".kb-champ{display:flex;align-items:flex-end;gap:.2rem;",
      "  padding:.28rem .3rem;padding-inline-start:.7rem;",
      "  border:1px solid var(--filet-fort,#dcd8cf);border-radius:1.4rem;",
      "  background:var(--surface,#fff)}",
      /* PAS DE CADRE MARINE ICI. Le champ signalait le focus par une bordure bleue
         doublée d'un halo de 3 px : deux traits autour d'une boîte déjà
         cerclée, ça faisait un encadré, pas une mise en évidence. Le filet
         fonce, et rien de plus — l'état reste VISIBLE, ce qui est la seule
         chose qu'on n'a pas le droit de retirer à qui navigue au clavier. */
      ".kb-champ:focus-within{border-color:var(--graphite,#5f636b)}",
      /* ⚠️ IL FAUT LES DEUX PSEUDO-CLASSES, ET C'EST UNE QUESTION DE POIDS.
         `.kb-saisie{outline:none}` ne suffit pas : la page pose
         `textarea:focus-visible{outline:2px solid var(--cote)}` — (0,1,1)
         contre (0,1,0), elle gagne. Un rectangle BLEU VIF, celui du site et
         non celui de la bulle, se rallumait donc autour de la saisie dès
         qu'on cliquait dedans, par-dessus le contour arrondi du champ.
         Le focus reste dit par `.kb-champ:focus-within`, dont le filet fonce :
         c'est la boîte entière qui se signale, pas la zone de texte seule. */
      ".kb-saisie:focus,.kb-saisie:focus-visible{outline:none}",
      /* `resize:none` ET une hauteur qui suit le texte : la poignée de
         redimensionnement d'un `textarea` n'a aucun sens dans une messagerie, et
         personne ne s'en sert pour écrire trois lignes. */
      /* `min-height` N'EST PAS DÉCORATIF : la hauteur du champ est posée en
         ligne par `ajusterHauteur()`, et elle vaut zéro tant que le panneau est
         `hidden` — un élément caché n'a pas de `scrollHeight`. Ce plancher est
         ce qui empêche le champ de s'ouvrir aplati. */
      ".kb-saisie{flex:1;min-width:0;min-height:2.4rem;border:0;outline:none;",
      "  background:none;resize:none;font:inherit;line-height:1.45;",
      "  color:var(--encre,#16181c);padding:.45rem .1rem;max-height:8.5rem;",
      "  overflow-y:auto}",
      ".kb-emoji,.kb-envoyer{flex:0 0 auto;width:2.1rem;height:2.1rem;border:0;",
      "  border-radius:50%;cursor:pointer;display:flex;align-items:center;",
      "  justify-content:center;padding:0}",
      ".kb-emoji{background:none;color:var(--graphite,#5f636b);font-size:1.15rem;",
      "  line-height:1}",
      ".kb-emoji:hover{background:var(--papier,#f4f2ed)}",
      ".kb-envoyer{background:var(--kb-bleu);color:#fff;transition:filter .15s ease}",
      ".kb-envoyer:hover{filter:brightness(1.12)}",
      /* LA FLÈCHE EST DESSINÉE EN CSS, comme les obliques de la ligne de cote de
         la page d'accueil : aucune icône à charger, et elle POINTE VERS LE HAUT
         — la seule direction qui ne se retourne pas en arabe. */
      ".kb-fleche{position:relative;display:block;width:.9rem;height:.9rem}",
      ".kb-fleche::before{content:\"\";position:absolute;left:50%;bottom:.02rem;",
      "  width:2px;height:.74rem;margin-left:-1px;background:currentColor;",
      "  border-radius:1px}",
      ".kb-fleche::after{content:\"\";position:absolute;left:50%;top:.06rem;",
      "  width:.42rem;height:.42rem;margin-left:-.21rem;",
      "  border-top:2px solid currentColor;border-left:2px solid currentColor;",
      "  transform:rotate(45deg)}",
      ".kb-retour{margin:0 0 .5rem;padding:.45rem .65rem;border-radius:8px;",
      "  font-size:.88rem;line-height:1.4;background:#fbeee7;color:#8a3417;",
      "  border:1px solid #f0d3c4}",
      ".kb-note{margin:.5rem 0 0;font-size:.78rem;line-height:1.4;",
      "  color:var(--graphite,#5f636b);text-align:center}",
      ".kb-piege{position:absolute;width:1px;height:1px;overflow:hidden;",
      "  clip-path:inset(50%);white-space:nowrap}",
      ".kb-bulle:focus-visible,.kb-outils button:focus-visible,",
      ".kb-envoyer:focus-visible,.kb-emoji:focus-visible,",
      ".kb-menu button:focus-visible,.kb-emojis button:focus-visible{",
      "  outline:2px solid var(--kb-bleu);outline-offset:3px}",
      ".kb-outils button:focus-visible{outline-color:#fff}",
      "@media (prefers-reduced-motion:reduce){.kb-bulle,.kb-envoyer{transition:none}}",
      /* ⚠️ SANS CETTE LIGNE, LA CROIX NE FERME RIEN. `.kb-panneau` pose
         `display:flex`, et une règle d'auteur écrase le `display:none` que le
         navigateur applique à l'attribut `hidden` depuis sa feuille par défaut.
         Le panneau restait donc affiché, `hidden` posé, sans que rien ne le
         signale. La bulle, elle, n'a aucun `display` : elle se cachait bien,
         et l'écart entre les deux rendait le défaut encore plus opaque.
         Constaté le 2026-08-13, sur le site en ligne. */
      /* LE SÉLECTEUR DESCENDANT EST DÉLIBÉRÉ, et il vaut pour ce qui n'existe
         pas encore. La même erreur a été commise DEUX FOIS dans la même heure —
         d'abord sur le panneau, puis sur la palette d'émojis : les deux posent
         un `display`, qui écrase celui de l'attribut `hidden`. Une liste
         d'exceptions aurait fallu l'allonger à chaque élément ajouté, et on
         l'aurait oubliée une troisième fois. `.kb-panneau [hidden]` (0,1,1)
         l'emporte sur n'importe quelle classe simple à l'intérieur. */
      ".kb-panneau[hidden],.kb-bulle[hidden],.kb-panneau [hidden]{display:none}",
      /* AGRANDIR : une seule classe, et le panneau change de gabarit. Les bornes
         restent en `min()` pour qu'un petit écran ne se retrouve jamais avec une
         fenêtre plus large que lui. */
      ".kb-panneau.kb-grand{width:min(38rem,calc(100vw - 2.5rem));",
      "  max-height:min(46rem,calc(100vh - 2.5rem))}",
      /* Le menu tient à l'en-tête, la palette au composeur : chacun contre le
         bouton qui l'ouvre, jamais contre la page — sinon ils resteraient sur
         place quand la fenêtre s'agrandit. */
      ".kb-menu{position:absolute;inset-inline-end:.6rem;top:100%;z-index:2;",
      "  background:var(--surface,#fff);border:1px solid var(--filet,#e6e2d8);",
      "  border-radius:9px;box-shadow:0 12px 32px -12px rgba(28,27,25,.3);",
      "  padding:.25rem;min-width:14rem}",
      ".kb-menu button{display:block;width:100%;text-align:start;background:none;",
      "  border:0;cursor:pointer;padding:.5rem .6rem;border-radius:6px;",
      "  font:inherit;font-size:.92rem;color:var(--encre,#16181c)}",
      ".kb-menu button:hover{background:var(--papier,#f4f2ed)}",
      ".kb-emojis{position:absolute;inset-block-end:100%;inset-inline-end:.7rem;",
      "  z-index:3;display:flex;flex-wrap:wrap;gap:.1rem;width:14.5rem;",
      "  padding:.35rem;background:var(--surface,#fff);",
      "  border:1px solid var(--filet,#e6e2d8);border-radius:10px;",
      "  box-shadow:0 14px 34px -14px rgba(28,27,25,.35)}",
      ".kb-emojis button{background:none;border:0;cursor:pointer;font-size:1.25rem;",
      "  line-height:1;padding:.2rem .3rem;border-radius:6px}",
      ".kb-emojis button:hover{background:var(--papier,#f4f2ed)}"
    ].join("");
    var style = document.createElement("style");
    style.appendChild(document.createTextNode(css));
    document.head.appendChild(style);
  }

  /* ---- L'état du fil, dans localStorage ---- */

  function lireFil() {
    try {
      var brut = window.localStorage.getItem(CLE_FIL);
      if (!brut) return null;
      var lu = JSON.parse(brut);
      return (lu && lu.fil && lu.jeton) ? lu : null;
    } catch (e) { return null; }
  }

  function ecrireFil(fil, jeton) {
    try {
      window.localStorage.setItem(CLE_FIL, JSON.stringify({ fil: fil, jeton: jeton }));
    } catch (e) { /* navigation privée : la discussion vivra le temps de l'onglet */ }
  }

  function oublierFil() {
    try { window.localStorage.removeItem(CLE_FIL); } catch (e) { /* rien */ }
  }

  /* ---- L'état de la fenêtre, le temps de l'onglet ---- */

  /* L'INSTANT DE PREMIÈRE OUVERTURE VOYAGE AVEC L'ÉTAT, et ce n'est pas un
     détail : c'est lui que le piège temporel mesure. Le remettre à zéro à
     chaque page rendrait le compte faux dans le sens qui accuse — quelqu'un
     qui ouvre la fenêtre, change de page et envoie son premier message dans la
     foulée s'y verrait répondre « parti trop vite pour avoir été tapé ». Le
     temps de rédaction se compte depuis le geste du visiteur, pas depuis le
     dernier chargement. */
  function lireFenetre() {
    try {
      var brut = window.sessionStorage.getItem(CLE_OUVERTE);
      if (!brut) return null;
      var lu = JSON.parse(brut);
      if (!lu || lu.ouverte !== true) return null;
      var depuis = (typeof lu.depuis === "number" && isFinite(lu.depuis) && lu.depuis > 0)
        ? lu.depuis
        : 0;
      return { depuis: depuis };
    } catch (e) { return null; }
  }

  function ecrireFenetre(ouverte, depuis) {
    try {
      if (ouverte) {
        window.sessionStorage.setItem(
          CLE_OUVERTE,
          JSON.stringify({ ouverte: true, depuis: depuis || 0 }),
        );
      } else {
        window.sessionStorage.removeItem(CLE_OUVERTE);
      }
    } catch (e) { /* stockage refusé : la fenêtre repartira repliée, sans plus */ }
  }

  /* ---- Le réseau ---- */

  function poster(chemin, charge) {
    return fetch(API + chemin, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(charge)
    }).then(function (r) {
      return r.json().then(function (data) { return { ok: r.ok, data: data }; });
    });
  }

  /* ---- La construction ---- */

  var etat = {
    ouvert: false, fil: null, jeton: null, dernier: 0,
    ouvertLe: 0, minuteur: 0, panneau: null, liste: null, champ: null, retour: null,
    pastille: null, etatTexte: null,
    /* Le bloc en cours de constitution, et de qui il est : c'est ce qui décide
       si le prochain message ouvre un nouveau bloc ou rejoint celui-là. */
    groupe: null, groupeDeNous: null, groupeInstant: 0, jour: "",
    /* Les bulles PAR RANG, et les rangs dont la traduction se fait attendre :
       à eux deux, ils permettent de remplacer un texte déjà affiché plutôt que
       de l'ajouter une seconde fois. */
    bulles: {}, attentes: {},
    /* Un envoi en vol suspend le battement. Sans cela, le sondage des deux
       secondes peut redemander le fil AVANT que le rang du message parti soit
       connu — et le serveur le renvoie, par-dessus celui déjà affiché. */
    envoiEnCours: false,
    /* CE QU'IL FAUT POUR CHANGER DE LANGUE SANS RIEN REDEMANDER : le geste qui
       réécrit les libellés de la fenêtre, et la dernière réponse de
       `/discussion/etat`, dont seul le MOT dépend de la langue. */
    habiller: null, presence: null
  };

  /* ---- Les dates, sans dictionnaire ---- */

  function jourDe(date) {
    return date.getFullYear() + "-" + date.getMonth() + "-" + date.getDate();
  }

  /* « Aujourd'hui » et « Hier » sont traduits ; au-delà, `toLocaleDateString`
     s'en charge dans la langue de la page — huit alphabets sans une ligne de
     dictionnaire de plus. */
  function libelleJour(date) {
    var maintenant = new Date();
    if (jourDe(date) === jourDe(maintenant)) return mots.aujourdhui;
    if (jourDe(date) === jourDe(new Date(maintenant.getTime() - 86400000))) return mots.hier;
    try {
      return date.toLocaleDateString(langue, { day: "numeric", month: "long", year: "numeric" });
    } catch (e) { return date.toLocaleDateString(); }
  }

  function heureDe(date) {
    try {
      return date.toLocaleTimeString(langue, { hour: "2-digit", minute: "2-digit" });
    } catch (e) { return ""; }
  }

  /* Le serveur date chaque message (`envoyeLe`, en ISO). Un message qu'on vient
     d'écrire n'a pas encore de date : c'est maintenant. */
  function dateDuMessage(message) {
    var date = message.envoyeLe ? new Date(message.envoyeLe) : new Date();
    return isNaN(date.getTime()) ? new Date() : date;
  }

  /* ---- Le fil ---- */

  function auBasDuFil() {
    var l = etat.liste;
    return (l.scrollHeight - l.scrollTop - l.clientHeight) < MARGE_BAS_PX;
  }

  function collerAuBas() {
    etat.liste.scrollTop = etat.liste.scrollHeight;
  }

  /* ⚠️ CHEMINS ABSOLUS DEPUIS LA RACINE, ET NON RELATIFS. Ce script est servi
     à toutes les pages du site, `/en/` compris depuis F935. Un chemin relatif
     s'y résout contre l'ADRESSE DE LA PAGE : `images/editeur.jpg` demandé
     depuis `/en/` va chercher `/en/images/editeur.jpg`, qui n'existe pas — et
     la bulle affiche alors son repli sans que rien ne le signale. Relevé sur
     la page anglaise, deux 404 dans le journal réseau et aucune erreur
     ailleurs.

     Le portrait cherche `/images/editeur.jpg` et retombe sur le logo tant que le
     fichier n'y est pas : déposer la photo suffit, aucun code à toucher.
     `img-src 'self'` de la CSP couvre les deux. */
  function portrait(classes) {
    var img = document.createElement("img");
    img.className = classes;
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.addEventListener("error", function () {
      if (img.src.indexOf("kantibat-180") < 0) img.src = "/images/kantibat-180.png";
    });
    img.src = "/images/editeur.jpg";
    return img;
  }

  function separateurDeJour(date) {
    var li = document.createElement("li");
    li.className = "kb-jour";
    /* LA DATE RESTE ÉCRITE À CÔTÉ DE SON LIBELLÉ. « Aujourd'hui » ne se
       retraduit pas depuis le mot affiché : sans l'instant, changer de langue
       laisserait ce séparateur — et lui seul — dans l'ancienne. */
    li.setAttribute("data-instant", date.toISOString());
    li.appendChild(document.createTextNode(libelleJour(date)));
    etat.liste.appendChild(li);
  }

  function ouvrirGroupe(deNous, date) {
    var li = document.createElement("li");
    li.className = "kb-groupe " + (deNous ? "kb-de-nous" : "kb-de-vous");
    /* L'AVATAR N'EST QUE DE NOTRE CÔTÉ. Le visiteur sait qui il est ; lui poser
       une silhouette générique en face de ses propres phrases n'apprend rien et
       vole la moitié de la largeur utile. */
    if (deNous) li.appendChild(portrait("kb-portrait kb-mini"));

    var corps = document.createElement("div");
    corps.className = "kb-corps";

    var meta = document.createElement("p");
    meta.className = "kb-meta";
    var qui = document.createElement("span");
    qui.className = "kb-qui";
    qui.appendChild(document.createTextNode(deNous ? mots.nous : mots.vous));
    var quand = document.createElement("time");
    quand.className = "kb-heure";
    quand.setAttribute("datetime", date.toISOString());
    quand.appendChild(document.createTextNode(heureDe(date)));
    meta.appendChild(qui);
    meta.appendChild(quand);

    corps.appendChild(meta);
    li.appendChild(corps);
    etat.liste.appendChild(li);

    etat.groupe = corps;
    etat.groupeDeNous = deNous;
    return corps;
  }

  /* Pose un message dans le fil et rend sa bulle — l'appelant en a besoin pour
     la retirer si l'envoi échoue. */
  function poserMessage(message) {
    var date = dateDuMessage(message);
    var jour = jourDe(date);
    if (jour !== etat.jour) {
      separateurDeJour(date);
      etat.jour = jour;
      etat.groupe = null;
    }

    var deNous = message.auteur === "editeur";
    if (!etat.groupe
      || etat.groupeDeNous !== deNous
      || (date.getTime() - etat.groupeInstant) > FENETRE_GROUPE_MS) {
      ouvrirGroupe(deNous, date);
    }
    etat.groupeInstant = date.getTime();

    var bulle = document.createElement("div");
    bulle.className = "kb-msg";
    remplirBulle(bulle, message);
    etat.groupe.appendChild(bulle);
    /* RETENUE PAR SON RANG : c'est ce qui permet de la retrouver quand sa
       traduction arrive, quelques secondes après le texte. */
    if (message.rang) {
      etat.bulles[String(message.rang)] = bulle;
      suivreTraduction(message);
    }
    return bulle;
  }

  /* Le contenu d'une bulle, posé ou REPOSÉ. Une bulle dont la traduction vient
     d'arriver est vidée puis réécrite : c'est le même texte à la même place, le
     lecteur n'a rien à retrouver. */
  function remplirBulle(bulle, message) {
    while (bulle.firstChild) bulle.removeChild(bulle.firstChild);
    /* LE MESSAGE RESTE ACCROCHÉ À SA BULLE. « traduit » et « traduction en
       cours… » sont les seuls mots de la fenêtre qui vivent DANS le fil : sans
       cette prise, un changement de langue laisserait ces mentions-là — au
       milieu des messages — dans la langue d'avant. */
    bulle.kbMessage = message;

    var texte = document.createElement("span");
    texte.className = "kb-texte";
    texte.appendChild(document.createTextNode(message.texte));
    bulle.appendChild(texte);

    /* L'ORIGINAL accompagne la traduction : quelqu'un qui lit une réponse
       traduite dans sa langue doit pouvoir vérifier ce qu'on lui répond. */
    if (message.original) {
      var petit = document.createElement("span");
      petit.className = "kb-origine";
      petit.appendChild(document.createTextNode(mots.traduit + " — " + message.original));
      bulle.appendChild(petit);
    }
    /* L'ATTENTE SE DIT. Un texte qui change tout seul sous les yeux, sans avoir
       prévenu, se lit comme un défaut d'affichage — pas comme une traduction.
       Seulement pour NOS messages : le visiteur relit ses propres mots tels
       qu'il les a écrits, même pendant qu'on les traduit pour nous. */
    if (message.traduction === "en_attente" && message.auteur === "editeur") {
      var note = document.createElement("span");
      note.className = "kb-origine kb-attente";
      note.appendChild(document.createTextNode(mots.enTraduction));
      bulle.appendChild(note);
    }
  }

  /* Retient — ou oublie — un message dont la traduction n'est pas encore posée. */
  function suivreTraduction(message) {
    var cle = String(message.rang);
    if (message.traduction === "en_attente" && message.auteur === "editeur") {
      if (!etat.attentes[cle]) etat.attentes[cle] = RELANCES_TRADUCTION;
      return;
    }
    delete etat.attentes[cle];
  }

  /* Le rang à partir duquel redemander le fil : le dernier vu, SAUF si un
     message plus ancien attend encore sa traduction. */
  function depuisOuRelancer() {
    var depuis = etat.dernier;
    for (var cle in etat.attentes) {
      if (!Object.prototype.hasOwnProperty.call(etat.attentes, cle)) continue;
      etat.attentes[cle] -= 1;
      if (etat.attentes[cle] <= 0) { delete etat.attentes[cle]; continue; }
      var avant = Number(cle) - 1;
      if (avant < depuis) depuis = avant;
    }
    return depuis;
  }

  /* Retire une bulle ET tout ce qui n'existait que pour elle : le bloc, s'il ne
     reste plus rien dedans, puis le séparateur de jour s'il se retrouve en
     dernier. Un avatar seul devant le vide, ou un « Aujourd'hui » sous lequel
     rien n'a été dit, sont les restes visibles d'un envoi raté. */
  function retirerBulle(bulle) {
    var corps = bulle.parentNode;
    if (!corps) return;
    corps.removeChild(bulle);
    if (corps.querySelector(".kb-msg")) return;

    var groupe = corps.parentNode;
    if (groupe && groupe.parentNode) groupe.parentNode.removeChild(groupe);
    etat.groupe = null;

    var dernier = etat.liste.lastChild;
    if (dernier && dernier.className === "kb-jour") {
      etat.liste.removeChild(dernier);
      /* Le jour est oublié avec son séparateur : le prochain message doit en
         reposer un, sans quoi il arriverait sans date. */
      etat.jour = "";
    }
  }

  /* L'ACCUEIL, tout en haut, tant que le fil est vide. Il est INSÉRÉ EN TÊTE et
     non ajouté : l'état de la discussion arrive par une requête à part, et rien
     ne garantit qu'elle réponde avant le premier message du fil repris. */
  function accueil() {
    var li = document.createElement("li");
    li.className = "kb-intro";
    var fort = document.createElement("strong");
    fort.appendChild(document.createTextNode(mots.sous));
    var doux = document.createElement("span");
    doux.appendChild(document.createTextNode(mots.accueil));
    li.appendChild(fort);
    li.appendChild(doux);
    etat.liste.insertBefore(li, etat.liste.firstChild);
  }

  /* LE FIL DÉJÀ AFFICHÉ, REPASSÉ DANS LA NOUVELLE LANGUE. Il ne contient rien
     qu'on ne sache reconstruire : l'accueil et les noms viennent du
     dictionnaire, les dates et les heures se reformatent depuis l'instant que
     chaque élément porte. LES MESSAGES, EUX, NE SONT PAS TOUCHÉS — ce sont les
     phrases écrites de part et d'autre, et c'est au serveur, jamais à ce
     script, de les traduire. */
  function habillerFil() {
    if (!etat.liste) return;

    var intro = etat.liste.querySelector(".kb-intro");
    if (intro) {
      var fort = intro.querySelector("strong");
      var doux = intro.querySelector("span");
      if (fort) fort.textContent = mots.sous;
      if (doux) doux.textContent = mots.accueil;
    }

    var jours = etat.liste.querySelectorAll(".kb-jour");
    for (var j = 0; j < jours.length; j += 1) {
      var instant = new Date(jours[j].getAttribute("data-instant"));
      if (!isNaN(instant.getTime())) jours[j].textContent = libelleJour(instant);
    }

    var groupes = etat.liste.querySelectorAll(".kb-groupe");
    for (var g = 0; g < groupes.length; g += 1) {
      var deNous = groupes[g].className.indexOf("kb-de-nous") >= 0;
      var qui = groupes[g].querySelector(".kb-qui");
      if (qui) qui.textContent = deNous ? mots.nous : mots.vous;
      var heure = groupes[g].querySelector(".kb-heure");
      if (heure) {
        var quand = new Date(heure.getAttribute("datetime"));
        if (!isNaN(quand.getTime())) heure.textContent = heureDe(quand);
      }
    }

    var bulles = etat.liste.querySelectorAll(".kb-msg");
    for (var b = 0; b < bulles.length; b += 1) {
      if (bulles[b].kbMessage) remplirBulle(bulles[b], bulles[b].kbMessage);
    }
  }

  /* Révélé VIDE puis rempli 50 ms plus tard : sans ce délai, aucun lecteur
     d'écran n'annonce. Même motif que `afficher()` du formulaire. */
  function montrerRetour(texte) {
    etat.retour.textContent = "";
    etat.retour.hidden = false;
    window.setTimeout(function () { etat.retour.textContent = texte; }, 50);
  }

  function cacherRetour() {
    etat.retour.hidden = true;
    etat.retour.textContent = "";
  }

  function battre() {
    if (!etat.fil || document.hidden || etat.envoiEnCours) return;
    var url = API + "/discussion/suite?fil=" + encodeURIComponent(etat.fil)
      + "&depuis=" + String(depuisOuRelancer());
    /* LE JETON VOYAGE EN EN-TÊTE, PLUS DANS L'ADRESSE. Un secret porteur qui
       rouvre le fil à lui seul n'a rien à faire dans une URI, que les relais et
       le navigateur journalisent ; Caddy caviarde `Authorization` nativement.

       CE N'EST PAS UNE PRÉCAUTION TARDIVE, C'EST LA RÉPARATION D'UNE PANNE. Le
       serveur ne lit plus que cet en-tête depuis le 14 août 2026 : un `?jeton=`
       y vaut jeton VIDE, donc 404, donc `oublierFil()` — la fenêtre perd son
       fil au premier battement et n'affiche plus jamais une réponse. Elle
       continue pourtant d'ENVOYER, puisque `/discussion/message` porte le jeton
       dans son corps : le visiteur écrit, l'alerte part, l'éditeur répond depuis
       Telegram et lit « Envoyé au visiteur », et personne ne voit rien arriver.

       CE FICHIER ET LE SERVEUR SONT DANS DEUX DÉPÔTS, et aucun test ne tient la
       jonction : les deux suites peuvent être vertes pendant que la discussion
       est morte. Toucher au contrat de `/discussion/suite` oblige à ouvrir les
       deux — voir `docs/discussion.md` du dépôt `kantibat-abonnements`. */
    fetch(url, {
      headers: {
        "Accept": "application/json",
        "Authorization": "Bearer " + etat.jeton
      }
    })
      .then(function (r) {
        /* 404 = le fil a été purgé ou le jeton ne vaut plus : on repart à neuf
           plutôt que de sonder dans le vide pour toujours. */
        if (r.status === 404) { oublierFil(); etat.fil = null; return null; }
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        if (!data || !data.messages || !data.messages.length) return;
        var suivre = auBasDuFil();
        var ajoutes = 0;
        for (var i = 0; i < data.messages.length; i += 1) {
          var m = data.messages[i];
          var connue = m.rang ? etat.bulles[String(m.rang)] : null;
          if (connue) {
            /* DÉJÀ À L'ÉCRAN : on repose son contenu, on ne l'ajoute pas. C'est
               par ce chemin qu'une traduction finit par s'afficher. */
            remplirBulle(connue, m);
            suivreTraduction(m);
          } else {
            poserMessage(m);
            ajoutes += 1;
          }
          if (m.rang > etat.dernier) etat.dernier = m.rang;
        }
        /* On ne recolle qu'à l'ARRIVÉE d'un message. Une traduction qui se pose
           plus haut dans le fil ne doit pas déplacer ce qu'on est en train de
           lire. */
        if (suivre && ajoutes) collerAuBas();
      })
      .catch(function () { /* une coupure réseau ne dit rien : on rejouera */ });
  }

  /*
   * TROIS MOTS, ET LE BOOLÉEN QUI SURVIT.
   *
   * Le serveur rend `etat` — « en_ligne », « occupe », « absent » — et rend
   * TOUJOURS `ouvert` à côté. On lit `etat` s'il est là, et on retombe sur le
   * booléen sinon : c'est ce qui laisse ce widget fonctionner contre un serveur
   * qui n'aurait pas encore été redéployé, plutôt que d'afficher une pastille
   * vide en attendant.
   *
   * « OCCUPÉ » EST OUVERT. C'est un mot, pas un régime : on répond, plus
   * lentement peut-être. Le fermer reviendrait à « absent », et il n'y aurait
   * alors aucune raison d'avoir deux mots.
   */
  function marquerPresence(donnees) {
    if (!etat.pastille) return;
    /* RETENUE POUR LA REDIRE. Le mot dépend de la langue, l'état non : changer
       de langue ne redemande donc rien au serveur. */
    etat.presence = donnees;
    var etatDit = donnees.etat;
    if (etatDit !== "en_ligne" && etatDit !== "occupe" && etatDit !== "absent") {
      etatDit = donnees.ouvert ? "en_ligne" : "absent";
    }
    var MOTS = { en_ligne: mots.enLigne, occupe: mots.occupe, absent: mots.absent };
    var CLASSES = { en_ligne: " kb-actif", occupe: " kb-occupe", absent: "" };
    etat.pastille.className = "kb-pastille" + CLASSES[etatDit];
    etat.etatTexte.textContent = MOTS[etatDit];
  }

  function cadencer() {
    window.clearInterval(etat.minuteur);
    /* Deux secondes panneau ouvert, quinze réduit. Un onglet caché ne bat pas :
       une page laissée ouverte la nuit ne doit pas sonder l'API sans fin. */
    etat.minuteur = window.setInterval(battre, etat.ouvert ? 2000 : 15000);
  }

  function envoyer() {
    if (etat.envoiEnCours) return;
    var texte = etat.champ.value.trim();
    if (!texte) { montrerRetour(mots.vide); etat.champ.focus(); return; }
    cacherRetour();

    /* LA BULLE PARAÎT AVANT LA RÉPONSE DU SERVEUR, en retrait. Écrire et ne rien
       voir pendant l'aller-retour donne l'impression que rien n'est parti — on
       recliquait, et on envoyait deux fois. Elle est RETIRÉE si l'envoi échoue :
       le doute vaut mieux qu'un faux « envoyé ». */
    var suivre = auBasDuFil();
    var provisoire = poserMessage({ auteur: "visiteur", texte: texte, original: null });
    provisoire.className = "kb-msg kb-encours";
    provisoire.setAttribute("aria-busy", "true");
    if (suivre) collerAuBas();

    var duree = etat.ouvertLe ? (Date.now() - etat.ouvertLe) : null;
    var envoiFil = etat.fil
      ? Promise.resolve({ ok: true, data: { fil: etat.fil, jeton: etat.jeton } })
      : poster("/discussion/ouvrir", { page: window.location.pathname });

    etat.envoiEnCours = true;
    etat.champ.value = "";
    ajusterHauteur();

    function echouer(message) {
      etat.envoiEnCours = false;
      retirerBulle(provisoire);
      /* Le texte revient dans le champ : il n'est nulle part ailleurs, et le
         reperdre serait la pire façon d'annoncer un échec. */
      if (!etat.champ.value) { etat.champ.value = texte; ajusterHauteur(); }
      montrerRetour(message || mots.erreur);
    }

    envoiFil.then(function (ouvert) {
      if (!ouvert.ok) throw new Error("ouverture refusée");
      etat.fil = ouvert.data.fil;
      etat.jeton = ouvert.data.jeton;
      ecrireFil(etat.fil, etat.jeton);
      return poster("/discussion/message", {
        fil: etat.fil,
        jeton: etat.jeton,
        texte: texte,
        /* `duree` n'est envoyé que s'il a été RELEVÉ. Une absence de mesure
           n'est pas une mesure de zéro, et le serveur ne refuse rien sans. */
        duree: duree,
        /* LA LANGUE ANNONCÉE EST CELLE DE LA FENÊTRE, plus celle de la page :
           depuis que la bulle suit le sélecteur, les deux ne sont plus toujours
           d'accord — une page laissée en français et une fenêtre passée au
           vietnamien, le temps d'un `storage` venu de l'onglet d'à côté. C'est
           celle sous laquelle le visiteur écrit qui compte. */
        langue: langue || document.documentElement.getAttribute("lang") || null,
        /* Le pot de miel, sous le même nom que dans `envoyer.php` : un robot
           réglé pour l'un l'est pour l'autre. */
        site: etat.panneau.querySelector(".kb-piege input").value
      });
    }).then(function (envoi) {
      if (!envoi.ok) { echouer(envoi.data && envoi.data.message); return; }
      /* `rang: null` est le pot de miel : le serveur répond comme un succès, et
         il n'y a rien à afficher. La bulle provisoire s'efface, comme si elle
         était partie. */
      if (envoi.data.rang === null || envoi.data.rang === undefined) {
        retirerBulle(provisoire);
      } else {
        provisoire.className = "kb-msg";
        provisoire.removeAttribute("aria-busy");
        etat.dernier = envoi.data.rang;
      }
      /* Le battement ne reprend qu'ICI, le rang connu : sinon le sondage
         redemanderait le message qu'on vient d'afficher. */
      etat.envoiEnCours = false;
      battre();
    }).catch(function () { echouer(null); });
  }

  /* La saisie grandit avec le texte, jusqu'à six lignes environ. `auto` d'abord,
     sans quoi `scrollHeight` garderait la hauteur précédente et le champ ne
     redescendrait jamais. */
  function ajusterHauteur() {
    var champ = etat.champ;
    champ.style.height = "auto";
    /* Panneau replié, le champ n'a AUCUNE hauteur mesurable : on ne pose rien
       plutôt que zéro, et `min-height` tient le champ jusqu'à la réouverture. */
    if (!champ.scrollHeight) return;
    champ.style.height = Math.min(champ.scrollHeight, 136) + "px";
  }

  function construire() {
    var panneau = document.createElement("section");
    panneau.className = "kb-panneau";
    panneau.hidden = true;

    var tete = document.createElement("div");
    tete.className = "kb-tete";
    tete.appendChild(portrait("kb-portrait"));

    var titres = document.createElement("div");
    titres.className = "kb-titres";
    /* AUCUN LIBELLÉ N'EST POSÉ À LA CONSTRUCTION : ils le sont tous par
       `habiller()`, plus bas, qui est aussi ce qu'on rappelle quand la page
       change de langue. Deux endroits où écrire le même mot, et l'un des deux
       finirait par ne pas suivre. */
    var h = document.createElement("h2");
    /* L'ÉTAT DE PRÉSENCE. Il dit ce que les HORAIRES disent, et rien de plus :
       « en ligne » signifie « c'est l'heure où l'on répond », pas « quelqu'un
       regarde en ce moment ». Annoncer une présence qu'on ne mesure pas ferait
       attendre devant un écran vide — précisément ce que cette bulle existe
       pour éviter. C'est aussi pourquoi il n'y a AUCUN indicateur « écrit en ce
       moment » : on ne le mesure pas davantage. */
    var etatLigne = document.createElement("p");
    etatLigne.className = "kb-etat";
    var pastille = document.createElement("span");
    pastille.className = "kb-pastille";
    var etatTexte = document.createElement("span");
    etatLigne.appendChild(pastille);
    etatLigne.appendChild(etatTexte);
    etat.pastille = pastille;
    etat.etatTexte = etatTexte;

    titres.appendChild(h);
    titres.appendChild(etatLigne);
    /* Les outils de l'en-tête. UN SEUL bouton porte un menu plutôt que trois
       icônes en ligne : la barre fait 24 rem, et trois commandes qu'on touche
       une fois par conversation y prendraient la place du titre. */
    var outils = document.createElement("div");
    outils.className = "kb-outils";

    var plus = document.createElement("button");
    plus.type = "button";
    plus.setAttribute("aria-expanded", "false");
    plus.appendChild(document.createTextNode("⋯"));

    var fermer = document.createElement("button");
    fermer.type = "button";
    fermer.className = "kb-fermer";
    // « Réduire » et non « Fermer » : la conversation n'est pas close, elle
    // se replie — la bulle revient, et le fil avec elle.
    fermer.appendChild(document.createTextNode("×"));

    outils.appendChild(plus);
    outils.appendChild(fermer);
    tete.appendChild(titres);
    tete.appendChild(outils);

    var menu = document.createElement("div");
    menu.className = "kb-menu";
    menu.hidden = true;
    var agrandir = document.createElement("button");
    agrandir.type = "button";
    var telecharger = document.createElement("button");
    telecharger.type = "button";
    menu.appendChild(agrandir);
    menu.appendChild(telecharger);
    tete.appendChild(menu);

    var liste = document.createElement("ul");
    liste.className = "kb-fil";

    var bas = document.createElement("div");
    bas.className = "kb-bas";

    var retour = document.createElement("p");
    retour.className = "kb-retour";
    retour.setAttribute("role", "status");
    retour.hidden = true;

    /* LE CHAMP EST UN SEUL OBJET : saisie, émojis et envoi dans le même contour
       arrondi. C'est ce que fait toute messagerie, et ce qui rend le composeur
       lisible d'un coup d'œil au lieu d'un empilement de contrôles. */
    var champBoite = document.createElement("div");
    champBoite.className = "kb-champ";
    var champ = document.createElement("textarea");
    champ.className = "kb-saisie";
    champ.rows = 1;

    var emoji = document.createElement("button");
    emoji.type = "button";
    emoji.className = "kb-emoji";
    emoji.setAttribute("aria-expanded", "false");
    emoji.appendChild(document.createTextNode("🙂"));

    var bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "kb-envoyer";
    /* LE BOUTON N'A PLUS DE MOT, il a une flèche — mais il garde le mot pour qui
       ne voit pas l'image (posé par `habiller()`). Et il n'est JAMAIS `disabled`
       sur un champ vide : un bouton mort n'explique rien, alors que `mots.vide`
       le dit. */
    var fleche = document.createElement("span");
    fleche.className = "kb-fleche";
    fleche.setAttribute("aria-hidden", "true");
    bouton.appendChild(fleche);

    champBoite.appendChild(champ);
    champBoite.appendChild(emoji);
    champBoite.appendChild(bouton);

    /* Le pot de miel. Hors écran SANS décalage `left`/`right` : c'est ce qui le
       garde correct quand la page passe en `rtl`. */
    var piege = document.createElement("div");
    piege.className = "kb-piege";
    piege.setAttribute("aria-hidden", "true");
    var appat = document.createElement("input");
    appat.type = "text";
    appat.name = "site";
    appat.tabIndex = -1;
    appat.autocomplete = "off";
    piege.appendChild(appat);

    var note = document.createElement("p");
    note.className = "kb-note";

    /* UNE PALETTE COURTE, pas un sélecteur complet. Le clavier du système en
       offre déjà un (Win + « . », ou la touche émoji d'un téléphone) ; ce qui
       manquait était de le RENDRE VISIBLE. Seize suffisent à ce qu'on écrit
       dans une conversation de devis. Elle s'ouvre AU-DESSUS du composeur, en
       surimpression : posée dans le flux, elle poussait le champ vers le bas au
       moment précis où l'on visait un émoji. */
    var palette = document.createElement("div");
    palette.className = "kb-emojis";
    palette.hidden = true;
    var EMOJIS = ["🙂", "👍", "🙏", "👋", "😀", "😉", "😅", "🤔",
                  "👌", "💪", "✅", "❌", "📐", "📄", "📞", "⏱️"];
    for (var e = 0; e < EMOJIS.length; e += 1) {
      (function (signe) {
        var b = document.createElement("button");
        b.type = "button";
        b.appendChild(document.createTextNode(signe));
        b.addEventListener("click", function () {
          /* On insère AU CURSEUR, pas à la fin : quelqu'un qui se relit et veut
             ajouter un émoji au milieu de sa phrase ne doit pas le voir atterrir
             après le point final. */
          var debut = champ.selectionStart === null ? champ.value.length : champ.selectionStart;
          var fin = champ.selectionEnd === null ? debut : champ.selectionEnd;
          champ.value = champ.value.slice(0, debut) + signe + champ.value.slice(fin);
          champ.selectionStart = champ.selectionEnd = debut + signe.length;
          champ.focus();
          ajusterHauteur();
        });
        palette.appendChild(b);
      })(EMOJIS[e]);
    }

    bas.appendChild(retour);
    bas.appendChild(champBoite);
    bas.appendChild(piege);
    bas.appendChild(note);
    bas.appendChild(palette);

    panneau.appendChild(tete);
    panneau.appendChild(liste);
    panneau.appendChild(bas);

    var bulle = document.createElement("button");
    bulle.type = "button";
    bulle.className = "kb-bulle";

    document.body.appendChild(bulle);
    document.body.appendChild(panneau);

    etat.panneau = panneau;
    etat.liste = liste;
    etat.champ = champ;
    etat.retour = retour;

    /* TOUS LES MOTS DE LA FENÊTRE, EN UN SEUL ENDROIT. Appelé une fois à la
       construction, et rappelé à chaque changement de langue de la page : c'est
       ce qui garantit qu'aucun libellé ne reste en arrière, puisqu'il n'existe
       pas d'autre endroit où l'écrire.

       LE MOT DU RETOUR N'EN EST PAS, et c'est délibéré : « le message n'est pas
       parti » raconte un geste déjà passé, dans les mots où on l'a lu. Le
       réécrire dans une autre langue relancerait l'annonce du lecteur d'écran
       pour un événement qui n'a pas eu lieu deux fois. */
    function habiller() {
      /* LA FENÊTRE DIT SA PROPRE LANGUE — celle de ses MOTS, pas celle qu'on a
         demandée. Une langue que ce dictionnaire ne connaît pas retombe sur le
         français : l'annoncer autrement ferait lire du français avec une voix
         portugaise. Et la fenêtre ne suit pas toujours la page — un `storage`
         venu de l'onglet d'à côté la change sans toucher à `<html lang>`. */
      var dite = TRADUCTIONS[langue] ? langue : "fr";
      panneau.setAttribute("lang", dite);
      bulle.setAttribute("lang", dite);
      panneau.setAttribute("aria-label", mots.titre);
      h.textContent = mots.titre;
      plus.setAttribute("aria-label", mots.menu);
      plus.title = mots.menu;
      fermer.setAttribute("aria-label", mots.fermer);
      fermer.title = mots.fermer;
      /* Le libellé dit le geste SUIVANT : agrandi, il propose de réduire. */
      agrandir.textContent = panneau.className.indexOf("kb-grand") >= 0
        ? mots.reduireFenetre
        : mots.agrandir;
      telecharger.textContent = mots.transcription;
      champ.setAttribute("aria-label", mots.champ);
      champ.placeholder = mots.champ;
      emoji.setAttribute("aria-label", mots.emojis);
      emoji.title = mots.emojis;
      bouton.setAttribute("aria-label", mots.envoyer);
      bouton.title = mots.envoyer;
      note.textContent = mots.donnees;
      bulle.textContent = mots.ouvrir;
    }
    etat.habiller = habiller;
    habiller();

    /* `reprise` distingue LE GESTE DU VISITEUR de la page suivante qui repose
       la fenêtre telle qu'il l'avait laissée. Une seule chose en dépend, et
       elle compte : on ne prend PAS le focus à la reprise. Un curseur qui saute
       dans la zone de saisie pendant qu'on lit une page qu'on vient d'ouvrir
       est une intrusion — et la barre d'espace n'y ferait plus défiler la page
       mais taperait dans le champ. Cliquer la bulle, à l'inverse, c'est
       demander à écrire : là, le focus est le service rendu. */
    function basculer(ouvrir, reprise) {
      etat.ouvert = ouvrir;
      panneau.hidden = !ouvrir;
      bulle.hidden = ouvrir;
      if (ouvrir) {
        /* L'horloge du piège temporel démarre à la PREMIÈRE ouverture, pas au
           chargement de la page : c'est le temps de rédaction qu'on mesure. */
        if (!etat.ouvertLe) etat.ouvertLe = Date.now();
      }
      /* RETENU À CHAQUE BASCULE, LA FERMETURE COMPRISE. « Repliée » est un état
         CHOISI, pas une absence d'état : refermer la fenêtre puis changer de
         page ne doit pas la faire revenir, pas plus que l'ouvrir ne doit la
         faire disparaître au lien suivant. */
      ecrireFenetre(ouvrir, etat.ouvertLe);
      if (ouvrir) {
        /* La hauteur du champ ne se mesure qu'ici : repliée, elle valait zéro. */
        ajusterHauteur();
        if (!reprise) champ.focus();
        /* Sans ce recollage, une conversation reprise s'ouvre sur son PREMIER
           message — celui d'il y a trois jours — et la réponse attendue reste
           hors de vue. */
        collerAuBas();
        battre();
      }
      cadencer();
    }

    function replierMenus() {
      menu.hidden = true;
      plus.setAttribute("aria-expanded", "false");
      palette.hidden = true;
      emoji.setAttribute("aria-expanded", "false");
    }

    bulle.addEventListener("click", function () { basculer(true); });
    fermer.addEventListener("click", function () { basculer(false); });

    plus.addEventListener("click", function (evenement) {
      evenement.stopPropagation();
      var ouvrir = menu.hidden;
      replierMenus();
      menu.hidden = !ouvrir;
      plus.setAttribute("aria-expanded", ouvrir ? "true" : "false");
    });

    emoji.addEventListener("click", function (evenement) {
      evenement.stopPropagation();
      var ouvrir = palette.hidden;
      replierMenus();
      palette.hidden = !ouvrir;
      emoji.setAttribute("aria-expanded", ouvrir ? "true" : "false");
    });

    /* ⚠️ UN CLIC AILLEURS REFERME — Y COMPRIS DANS LA FENÊTRE.
     *
     * Le panneau arrêtait la propagation de TOUT clic reçu, pour protéger les
     * menus du gestionnaire posé sur le document. Résultat : le document ne
     * voyait jamais un clic dans la bulle, et la palette d'émojis ne se
     * refermait qu'en cliquant HORS de la fenêtre. Cliquer dans le fil, dans le
     * champ, sur l'en-tête — elle restait ouverte par-dessus la conversation.
     *
     * Ce n'est pas la propagation qu'il fallait couper, mais la CIBLE qu'il faut
     * regarder : on ne referme pas quand le clic tombe dans le menu ou dans la
     * palette eux-mêmes — on y vient pour cliquer plusieurs émojis de suite.
     * Partout ailleurs, ils se replient. Les deux boutons qui les ouvrent
     * arrêtent déjà la propagation dans leur propre gestionnaire, sinon ils
     * rouvriraient et refermeraient dans le même clic.
     *
     * « Échap » referme aussi : sans l'un ou l'autre, il faudrait recliquer le
     * même bouton pour s'en défaire, ce que personne ne devine. */
    document.addEventListener("click", function (evenement) {
      var cible = evenement.target;
      if (menu.contains(cible) || palette.contains(cible)) return;
      replierMenus();
    });
    document.addEventListener("keydown", function (evenement) {
      if (evenement.key !== "Escape") return;
      if (!menu.hidden || !palette.hidden) { replierMenus(); return; }
      if (etat.ouvert) basculer(false);
    });

    agrandir.addEventListener("click", function () {
      var grand = panneau.className.indexOf("kb-grand") < 0;
      panneau.className = grand ? "kb-panneau kb-grand" : "kb-panneau";
      /* Le libellé du menu se relit depuis le gabarit qu'on vient de poser :
         c'est `habiller()` qui sait quel mot va avec lequel, et lui seul. */
      habiller();
      replierMenus();
      collerAuBas();
    });

    telecharger.addEventListener("click", function () {
      replierMenus();
      /* TOUT EST DÉJÀ DANS LA PAGE : on compose le fichier depuis le fil affiché,
         sans rien redemander au serveur. Le visiteur emporte donc exactement ce
         qu'il a sous les yeux. */
      var lignes = ["Discussion — kantibat.com", new Date().toLocaleString(), ""];
      var groupes = liste.querySelectorAll(".kb-groupe");
      for (var i = 0; i < groupes.length; i += 1) {
        var groupe = groupes[i];
        var qui = groupe.className.indexOf("kb-de-nous") >= 0 ? mots.nous : mots.vous;
        var heure = groupe.querySelector(".kb-heure");
        var bulles = groupe.querySelectorAll(".kb-msg");
        for (var j = 0; j < bulles.length; j += 1) {
          /* Le texte est dans son propre `span` : plus besoin de retrancher la
             traduction du `textContent` de la bulle à coups de `replace`, qui
             se trompait dès qu'une phrase contenait la même chaîne. */
          var corps = bulles[j].querySelector(".kb-texte");
          var origine = bulles[j].querySelector(".kb-origine");
          lignes.push(qui + (heure ? " (" + heure.textContent + ")" : "") + " : "
            + (corps ? corps.textContent : bulles[j].textContent));
          if (origine) lignes.push("    (" + origine.textContent + ")");
        }
      }
      var fichier = new Blob(
        [lignes.join("\n") + "\n"],
        { type: "text/plain;charset=utf-8" },
      );
      var lien = document.createElement("a");
      lien.href = URL.createObjectURL(fichier);
      lien.download = "discussion-kantibat.txt";
      document.body.appendChild(lien);
      lien.click();
      document.body.removeChild(lien);
      /* Relâché tout de suite : un `blob:` non révoqué tient la mémoire de
         l'onglet jusqu'à sa fermeture. */
      setTimeout(function () { URL.revokeObjectURL(lien.href); }, 0);
    });
    bouton.addEventListener("click", envoyer);
    champ.addEventListener("input", ajusterHauteur);
    champ.addEventListener("keydown", function (evenement) {
      /* Entrée envoie, Maj+Entrée passe à la ligne — l'usage de toutes les
         messageries. */
      if (evenement.key === "Enter" && !evenement.shiftKey) {
        evenement.preventDefault();
        envoyer();
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) battre();
    });

    ajusterHauteur();
    return { basculer: basculer };
  }

  function demarrer() {
    /* Une seule bulle par page, même si le script était inclus deux fois. */
    if (document.querySelector(".kb-bulle")) return;

    choisirLangue();
    poserStyle();
    var fenetre = construire();
    suivreLangue();

    var repris = lireFil();
    if (repris) {
      etat.fil = repris.fil;
      etat.jeton = repris.jeton;
      battre();
    }

    /* LA FENÊTRE REPREND OÙ LA PAGE PRÉCÉDENTE L'AVAIT LAISSÉE. Ouverte, elle
       se rouvre ; repliée — ou jamais ouverte — rien ne bouge, et c'est le cas
       de l'immense majorité des pages vues. On rouvre APRÈS avoir repris le
       fil : `basculer` bat aussitôt, et un battement sans fil ne demanderait
       rien, ce qui reculerait la première réponse affichée de deux secondes. */
    var laissee = lireFenetre();
    if (laissee) {
      etat.ouvertLe = laissee.depuis;
      fenetre.basculer(true, true);
    }

    /* L'ÉTAT est demandé une fois. Fermé, on le DIT — mais on n'empêche jamais
       d'écrire : le message sera lu le lendemain, et c'est le message qui
       compte, pas la présence. */
    fetch(API + "/discussion/etat", { headers: { "Accept": "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) { if (!repris) accueil(); return; }
        marquerPresence(data);
        if (!repris) accueil();
      })
      .catch(function () { if (!repris) accueil(); });

    cadencer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", demarrer);
  } else {
    demarrer();
  }
})();
