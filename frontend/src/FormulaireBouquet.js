import { useState } from "react";

function FormulaireBouquet({
  fleurs,
  onAjouter,
  onModifier,
  onAnnuler,
  bouquet,
}) {
  const [erreurComposition, setErreurComposition] = useState("");
  const modification = Boolean(bouquet);

  function gererSoumission(event) {
    event.preventDefault();

    const donnees = new FormData(event.currentTarget);
    const composition = fleurs.reduce((selection, fleur) => {
      const quantite = Number(donnees.get(`fleur-${fleur.id}`));
      if (quantite > 0) {
        selection.push({ fleurId: fleur.id, quantite });
      }
      return selection;
    }, []);

    if (composition.length === 0) {
      setErreurComposition("Choisissez au moins un genre de fleur.");
      return;
    }

    setErreurComposition("");
    const donneesBouquet = {
      nom: donnees.get("nom").trim(),
      description: donnees.get("description").trim(),
      prix: Number(donnees.get("prix")),
      fleurs: composition,
    };
    if (modification) {
      onModifier(donneesBouquet);
    } else {
      onAjouter(donneesBouquet);
    }
  }

  return (
    <main className="container my-4">
      <h1 className="mb-1">
        {modification ? "Modifier un bouquet" : "Créer un bouquet"}
      </h1>
      <p className="text-muted mb-4">
        Renseignez les informations du bouquet à afficher sur l’accueil.
      </p>

      <form className="row g-3" onSubmit={gererSoumission}>
        <div className="col-12">
          <label className="form-label" htmlFor="nom">
            Nom du bouquet
          </label>
          <input
            className="form-control"
            id="nom"
            name="nom"
            type="text"
            maxLength="100"
            defaultValue={bouquet?.nom || ""}
            required
          />
        </div>

        <div className="col-12">
          <label className="form-label" htmlFor="description">
            Description
          </label>
          <textarea
            className="form-control"
            id="description"
            name="description"
            rows="3"
            maxLength="500"
            defaultValue={bouquet?.description || ""}
            required
          />
        </div>

        <div className="col-sm-6">
          <label className="form-label" htmlFor="prix">
            Prix (DA)
          </label>
          <input
            className="form-control"
            id="prix"
            name="prix"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={bouquet?.prix ?? ""}
            required
          />
        </div>

        <fieldset className="col-12">
          <legend className="form-label">Composition du bouquet</legend>
          <div className="row g-3">
            {fleurs.map((fleur) => (
              <div className="col-sm-6 col-lg-4" key={fleur.id}>
                <label className="form-label" htmlFor={`fleur-${fleur.id}`}>
                  {fleur.nom} — {fleur.description}
                </label>
                {fleur.prix_unitaire !== undefined && (
                  <p className="form-text">
                    {fleur.prix_unitaire} DA par fleur
                  </p>
                )}
                <input
                  className="form-control"
                  id={`fleur-${fleur.id}`}
                  name={`fleur-${fleur.id}`}
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={
                    bouquet?.fleurs?.find((selection) => selection.id === fleur.id)
                      ?.quantite || "0"
                  }
                />
              </div>
            ))}
          </div>
          {erreurComposition && (
            <div className="text-danger mt-2" role="alert">
              {erreurComposition}
            </div>
          )}
        </fieldset>

        <div className="col-12 d-flex gap-2">
          <button className="btn btn-success" type="submit">
            {modification ? "Enregistrer" : "Créer le bouquet"}
          </button>
          <button className="btn btn-outline-secondary" type="button" onClick={onAnnuler}>
            Annuler
          </button>
        </div>
      </form>
    </main>
  );
}

export default FormulaireBouquet;
