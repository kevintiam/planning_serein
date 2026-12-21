/**
 * Magasin de l'invite d'installation d'Android, un par document, sans React.
 * Chrome émet beforeinstallprompt au moins une fois par document, souvent dès l'accueil ou la connexion,
 * et parfois de nouveau aux navigations client : la capture démarre donc dans le layout racine
 * (InstallPromptCapture), et l'encart de l'espace connecté (useInstallPrompt) lit l'invite gardée ici,
 * même si elle est arrivée avant son montage.
 */
import { installPlatform, isInstalled } from '../domain/installation.js';

// Clé de sessionStorage : l'encart masqué revient seulement à la visite suivante.
const DISMISS_KEY = 'planning-serein:aide-installation-masquee';

// État vide : aucune invite gardée, encart non masqué, application non installée.
const EMPTY = Object.freeze({ prompt: null, hidden: false, installed: false });

// Invariant : prompt vaut null dès que hidden ou installed est vrai.
let state = EMPTY;
// Fonctions appelées à chaque changement d'état (hooks montés).
const listeners = new Set();
// Fonction d'arrêt de la capture en cours ; null tant que la capture n'a pas démarré.
let activeStop = null;

/** Remplace l'état (nouvel objet, EMPTY pour la remise à zéro) et prévient les abonnés. */
function setState(patch) {
  state = patch === EMPTY ? EMPTY : Object.freeze({ ...state, ...patch });
  for (const listener of listeners) listener();
}

/** true si l'utilisateur a masqué l'encart pendant cette visite (stockage indisponible : false). */
export function dismissedThisVisit(win) {
  try {
    return win.sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** Retient le masquage pour la visite en cours (stockage indisponible : ignoré). */
export function rememberDismissed(win) {
  try {
    win.sessionStorage.setItem(DISMISS_KEY, '1');
  } catch {
    /* Stockage indisponible : l'encart reste masqué jusqu'au prochain chargement (markHidden). */
  }
}

/**
 * Démarre la capture de l'invite d'installation pour tout le document.
 * Idempotent : un second appel pendant la capture renvoie la même fonction d'arrêt.
 * Application installée, ou plateforme autre qu'Android : aucun écouteur, l'invite native reste intacte.
 * @param win objet window du navigateur (ou un faux window dans les tests)
 * @returns fonction d'arrêt : retire les écouteurs et remet l'état à zéro
 */
export function startInstallCapture(win) {
  if (activeStop) return activeStop;
  if (!win || isInstalled(win) || installPlatform(win.navigator?.userAgent) !== 'android') {
    // Rien à retirer ; l'arrêt remet seulement à zéro l'état laissé par markHidden (iPhone).
    return () => {
      if (!activeStop) setState(EMPTY);
    };
  }
  // Masqué lors d'un chargement précédent de la même visite : pas d'interception.
  if (dismissedThisVisit(win)) setState({ hidden: true });
  // Le navigateur propose l'installation : l'invite est gardée pour le bouton « Installer »,
  // seulement si l'encart peut encore l'utiliser ; sinon l'événement n'est pas touché.
  const onPrompt = (event) => {
    if (state.hidden || state.installed) return;
    event.preventDefault();
    setState({ prompt: event });
  };
  // Installation terminée : l'invite ne sert plus et l'encart ne revient pas.
  const onInstalled = () => setState({ prompt: null, installed: true });
  win.addEventListener('beforeinstallprompt', onPrompt);
  win.addEventListener('appinstalled', onInstalled);
  const stop = () => {
    if (activeStop !== stop) return;
    win.removeEventListener('beforeinstallprompt', onPrompt);
    win.removeEventListener('appinstalled', onInstalled);
    activeStop = null;
    setState(EMPTY);
  };
  activeStop = stop;
  return stop;
}

/**
 * Abonne une fonction aux changements d'état.
 * @returns fonction de désabonnement
 */
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** État courant : { prompt, hidden, installed } (objet figé, remplacé à chaque changement). */
export function getInstallState() {
  return state;
}

/** Rend l'invite gardée une seule fois (null ensuite, ou si aucune invite n'est disponible). */
export function takePrompt() {
  const { prompt } = state;
  if (prompt) setState({ prompt: null });
  return prompt;
}

/** Encart masqué : l'invite gardée est abandonnée et les suivantes ne sont plus interceptées. */
export function markHidden() {
  setState({ prompt: null, hidden: true });
}
