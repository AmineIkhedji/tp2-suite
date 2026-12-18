function Panier({ articles, bouquets, utilisateur, onRetirer, onCommander }) {
  const articlesAvecBouquets = articles
    .map((article) => ({
      ...article,
      bouquet: bouquets.find((bouquet) => bouquet.id === article.bouquetId),
    }))
    .filter((article) => article.bouquet);

  return (
    <main className="container my-4">
      <h1 className="mb-3">Mon panier</h1>
      {articlesAvecBouquets.length === 0 ? (
        <p className="text-muted">Votre panier est vide.</p>
      ) : (
        <>
          <ul className="list-group mb-3">
            {articlesAvecBouquets.map(({ bouquet, bouquetId, quantite }) => (
              <li
                className="list-group-item d-flex justify-content-between align-items-center gap-3"
                key={bouquetId}
              >
                <span>
                  {bouquet.nom} — {quantite} ×{" "}
                  {bouquet.prix === undefined
                    ? "prix visible après connexion"
                    : `${bouquet.prix} DA`}
                </span>
                <button
                  className="btn btn-outline-danger btn-sm"
                  type="button"
                  onClick={() => onRetirer(bouquetId)}
                >
                  Retirer
                </button>
              </li>
            ))}
          </ul>
          {utilisateur ? (
            <button
              className="btn btn-success"
              type="button"
              onClick={onCommander}
            >
              Valider la commande
            </button>
          ) : (
            <p className="text-muted">
              Connectez-vous pour valider votre commande.
            </p>
          )}
        </>
      )}
    </main>
  );
}

export default Panier;
