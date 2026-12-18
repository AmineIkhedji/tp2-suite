function HistoriqueAchats({ achats }) {
  return (
    <main className="container my-4">
      <h1 className="mb-1">Mes achats</h1>
      {achats.length === 0 ? (
        <p className="text-muted mt-3">
          Vous n’avez pas encore effectué d’achat.
        </p>
      ) : (
        <div className="list-group mt-3">
          {achats.map((achat) => (
            <section className="list-group-item" key={achat.id}>
              <div className="d-flex justify-content-between flex-wrap gap-2">
                <strong>
                  Achat du{" "}
                  {new Date(achat.dateTransaction).toLocaleString("fr-FR")}
                </strong>
                <strong>{Number(achat.total).toFixed(2)} DA</strong>
              </div>
              <ul className="mb-0 mt-2">
                {achat.bouquets.map((bouquet) => (
                  <li key={bouquet.bouquetId}>
                    {bouquet.quantite} × {bouquet.nom} —{" "}
                    {(bouquet.quantite * bouquet.prixUnitaire).toFixed(2)} DA
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

export default HistoriqueAchats;
