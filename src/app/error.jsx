'use client';
/** Page d'erreur générique de Next.js : message lisible, sans détail technique (rien sur la base
    de données ou la configuration, utile seulement à un attaquant), et bouton pour réessayer.
    retry redemande la page au serveur ; reset se contenterait de réafficher la même erreur. */
export default function ErrorPage({ retry }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>Une erreur est survenue.</h1>
        <p>Le service est momentanément indisponible. Réessayez dans un instant.</p>
        <button onClick={() => retry()}>Réessayer</button>
      </section>
    </main>
  );
}
