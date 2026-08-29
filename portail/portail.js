/* Le client de la passerelle, pour le portail web.
 *
 * CE QU'IL NE GARDE PAS, ET POURQUOI. Le jeton d'accès vit en sessionStorage :
 * il meurt avec l'onglet, et il ne vaut qu'une heure. AUCUN jeton de
 * rafraîchissement côté web — un navigateur de bureau se partage, s'oublie
 * ouvert, et quatre-vingt-dix jours de compte dans localStorage seraient le
 * premier butin d'un XSS. Se reconnecter chaque session est le prix, il est
 * bas.
 *
 * Tout le rendu passe par textContent — jamais innerHTML sur une donnée. Un
 * titre d'annonce est écrit par un inconnu ; l'écrire dans le DOM comme du
 * balisage, c'est lui donner la main sur la page de l'administrateur.
 */

const RACINE = window.LQITO_API ?? 'http://localhost:4000';
const CLE_JETON = 'lqito.portail.jeton';

export function jeton() {
  try { return sessionStorage.getItem(CLE_JETON); } catch { return null; }
}
export function poserJeton(valeur) {
  try {
    if (valeur) sessionStorage.setItem(CLE_JETON, valeur);
    else sessionStorage.removeItem(CLE_JETON);
  } catch { /* navigation privée : la session tient en mémoire de page */ }
}

export async function appeler(methode, chemin, corps) {
  let reponse;
  try {
    reponse = await fetch(`${RACINE}${chemin}`, {
      method: methode,
      headers: {
        'content-type': 'application/json',
        ...(jeton() ? { authorization: `Bearer ${jeton()}` } : {}),
      },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
  } catch {
    // `fetch` lève avant toute réponse : coupure réseau, service arrêté, ou
    // origine refusée. Le navigateur dit « Failed to fetch » — en anglais, sans
    // rien apprendre à personne. C'est ce que le portail affichait.
    const erreur = new Error(
      'Le service est injoignable. Vérifiez votre connexion, puis réessayez.'
    );
    erreur.code = 0;
    throw erreur;
  }
  let donnees = null;
  try { donnees = await reponse.json(); } catch { /* réponse vide */ }
  if (!reponse.ok) {
    if (reponse.status === 401) {
      poserJeton(null);
      // La session est morte : on retourne à la porte, sans boucle.
      if (!location.pathname.endsWith('connexion.html')) {
        location.href = './connexion.html';
      }
    }
    const erreur = new Error(donnees?.erreur ?? 'Le service ne répond pas correctement.');
    erreur.code = reponse.status;
    throw erreur;
  }
  return donnees;
}

export function exigerSession() {
  if (!jeton()) location.href = './connexion.html';
}

export function deconnexion({ silencieux = false } = {}) {
  poserJeton(null);
  // `silencieux` : après une suppression de compte, la page annonce déjà ce qui
  // vient de se passer. La renvoyer aussitôt sur la connexion effacerait le
  // seul message qui compte, et donnerait l'impression d'un échec.
  if (!silencieux) location.href = './connexion.html';
}

/** DH depuis des centimes — espace insécable étroite, comme l'application. */
export function prix(centimes) {
  const dh = Math.round(centimes / 100);
  return `${String(dh).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} DH`;
}

export function dateCourte(iso) {
  return new Date(iso).toLocaleDateString('fr-MA', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

/** Fabrique un élément avec du TEXTE — jamais de balisage venu des données. */
export function el(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

export function montrerErreur(zone, message) {
  zone.textContent = message;
  zone.hidden = false;
}
