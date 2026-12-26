'use client';
/** Sélection locale puis envoi explicite du mois : aucune sauvegarde cachée. */
import { useEffect, useState } from 'react';
import { useSessionRequest } from './useSessionRequest.js';
import { oldestOpenMonth, toggleWeekday } from '../domain/calendar.js';
/**
 * Déclaration d'absences du participant pour le mois affiché.
 * Les clics modifient une sélection locale ; rien n'est envoyé avant « Enregistrer » ou « Valider ».
 */
export function useDeclaration(user, month, data, reload) {
  const request = useSessionRequest();
  const [days, setDays] = useState([]);
  // dirty = des changements ne sont pas encore enregistrés.
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Dernier envoi en échec (true = validation, false = brouillon), pour « Réessayer ».
  const [failedConfirm, setFailedConfirm] = useState(false);
  const [message, setMessage] = useState('');
  // Avertissement : l'enregistrement a rendu incompatible une tâche déjà attribuée.
  const [warning, setWarning] = useState('');
  // À chaque chargement des données, on repart des absences enregistrées sur le serveur, sauf si des jours
  // viennent d'être cochés : une actualisation lancée au retour ne doit pas effacer la saisie.
  useEffect(() => {
    if (dirty && data) return;
    setDays(data?.absences.filter((row) => row.user_id === user.id).map((row) => row.day) || []);
    setDirty(false);
  }, [data, user.id, month]);
  // Les messages sont effacés au changement de mois seulement : save() recharge les données
  // juste avant d'afficher son message, qui serait sinon effacé aussitôt.
  useEffect(() => {
    setError('');
    setMessage('');
    setWarning('');
  }, [month]);
  // Avertit le navigateur avant de quitter la page s'il reste des changements non enregistrés.
  useEffect(() => {
    const warn = (event) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  // Applique une modification locale et marque la déclaration comme modifiée.
  const edit = (transform) => {
    setDays(transform);
    setDirty(true);
    setMessage('');
    setWarning('');
  };
  /**
   * Envoie la sélection au serveur.
   * @param confirm true pour valider le mois, false pour un simple brouillon
   */
  async function save(confirm) {
    setBusy(true);
    setError('');
    setMessage('');
    setWarning('');
    try {
      // PUT /api/declarations : remplace les absences du mois.
      const result = await request('/api/declarations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month, days, confirm }),
      });
      await reload();
      setDirty(false);
      setMessage(
        confirm
          ? 'Disponibilités validées et transmises.'
          : 'Brouillon enregistré. Pensez à valider le mois.',
      );
      // Le serveur signale qu'une tâche déjà attribuée n'est plus compatible. La version publiée, s'il y en a une, reste visible.
      if (result.conflict) {
        setWarning(
          'Ce changement touche une tâche qui vous était déjà attribuée : l’administrateur doit corriger ' +
            `le planning.${data?.published ? ' D’ici là, la dernière version publiée reste affichée.' : ''}`,
        );
      }
    } catch (err) {
      setError(err.message);
      setFailedConfirm(confirm);
    } finally {
      setBusy(false);
    }
  }
  return {
    days,
    dirty,
    busy,
    error,
    message,
    warning,
    // Mois terminé : plus modifiable (le serveur applique la même règle, fuseau le plus tardif).
    closed: month < oldestOpenMonth(),
    // Validée = enregistrée côté serveur ET aucun changement local depuis.
    confirmed: !dirty && Boolean(data?.declarations.find((row) => row.user_id === user.id)?.confirmed_at),
    // Ajoute ou retire un jour de la sélection (la liste reste triée).
    toggle: (day) =>
      edit((old) => (old.includes(day) ? old.filter((value) => value !== day) : [...old, day].sort())),
    // Sélectionne ou retire tous les lundis, mardis… du mois.
    toggleWeek: (weekday) => edit((old) => toggleWeekday(month, old, weekday)),
    save,
    retry: () => save(failedConfirm),
  };
}
