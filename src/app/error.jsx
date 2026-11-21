'use client';
/** Page d'erreur générique de Next.js : message lisible, sans détail technique (rien sur la base
    de données ou la configuration, utile seulement à un attaquant), et bouton pour réessayer. */
export default function ErrorPage({ reset }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>Une erreur est survenue.</h1>
        <p>Le service est momentanément indisponible. Réessayez dans un instant.</p>
        <button onClick={reset}>Réessayer</button>
      </section>
    </main>
  );
}
