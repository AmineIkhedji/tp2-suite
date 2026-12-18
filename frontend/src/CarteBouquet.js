import { useState } from "react";

function CarteBouquet({
  bouquet,
  onLike,
  onAfficherLikes,
  onAcheter,
  peutLiker,
  peutGerer,
  onModifier,
  onSupprimer,
}) {
  const [quantite, setQuantite] = useState(1);
  const [afficherLikes, setAfficherLikes] = useState(false);
  const [utilisateursLikes, setUtilisateursLikes] = useState([]);
  const [chargementLikes, setChargementLikes] = useState(false);
  const [erreurLikes, setErreurLikes] = useState("");

  async function chargerListeLikes() {
    setChargementLikes(true);
    setErreurLikes("");
    try {
      setUtilisateursLikes(await onAfficherLikes(bouquet.id));
    } catch (erreur) {
      setErreurLikes(erreur.message);
    } finally {
      setChargementLikes(false);
    }
  }

  async function basculerLikes() {
    if (afficherLikes) {
      setAfficherLikes(false);
      return;
    }

    setAfficherLikes(true);
    await chargerListeLikes();
  }

  async function changerLike() {
    const succes = await onLike(bouquet.id);
    if (succes && afficherLikes) {
      await chargerListeLikes();
    }
  }

  return (
    <div className="col-12 col-md-6 col-lg-3 mb-3">
      <div className="card h-100">
        <div className="card-header">{bouquet.nom}</div>
        {bouquet.imageUrl && (
          <img
            className="card-img-top"
            src={`http://localhost:5000${bouquet.imageUrl}`}
            alt={bouquet.nom}
            style={{ maxHeight: "220px", objectFit: "cover" }}
          />
        )}
        <div className="card-body">
          <p className="card-text">{bouquet.description}</p>
          {bouquet.fleurs?.length > 0 && (
            <ul className="card-text">
              {bouquet.fleurs.map((fleur) => (
                <li key={fleur.id}>
                  {fleur.quantite} × {fleur.nom} — {fleur.description}
                  {fleur.prix_unitaire !== undefined &&
                    ` (${fleur.prix_unitaire} DA/unité)`}
                </li>
              ))}
            </ul>
          )}
          {peutLiker && (
            <button
              type="button"
              className={
                bouquet.liked ? "btn btn-dark" : "btn btn-outline-dark"
              }
              onClick={changerLike}
            >
              {bouquet.liked ? "Je n'aime plus" : "J'aime"}
            </button>
          )}
          {peutLiker && afficherLikes && (
            <div
              className="mt-2"
              id={`likes-${bouquet.id}`}
              aria-label={`Utilisateurs qui aiment ${bouquet.nom}`}
            >
              {chargementLikes ? (
                <p className="mb-1 text-muted">Chargement des likes...</p>
              ) : erreurLikes ? (
                <p className="mb-1 text-danger" role="alert">
                  {erreurLikes}
                </p>
              ) : utilisateursLikes.length > 0 ? (
                <ul className="mb-1">
                  {utilisateursLikes.map((utilisateur) => (
                    <li key={utilisateur.id}>{utilisateur.nom_complet}</li>
                  ))}
                </ul>
              ) : (
                <p className="mb-1 text-muted">Aucun like pour le moment.</p>
              )}
            </div>
          )}
          <div className="mt-3">
            <label className="form-label" htmlFor={`quantite-${bouquet.id}`}>
              Quantité
            </label>
            <div className="d-flex gap-2">
              <input
                className="form-control"
                id={`quantite-${bouquet.id}`}
                type="number"
                min="1"
                max="99"
                step="1"
                value={quantite}
                onChange={(event) => setQuantite(Number(event.target.value))}
              />
              <button
                className="btn btn-success text-nowrap"
                type="button"
                disabled={!Number.isSafeInteger(quantite) || quantite < 1}
                onClick={() => onAcheter(bouquet.id, quantite)}
              >
                Ajouter au panier
              </button>
            </div>
          </div>
        </div>
        <div className="card-footer d-flex justify-content-between">
          {bouquet.prix !== undefined ? (
            <span>{bouquet.prix} DA</span>
          ) : (
            <span className="text-muted">Prix après connexion</span>
          )}
          {peutLiker ? (
            <button
              className="btn btn-link p-0"
              type="button"
              aria-expanded={afficherLikes}
              aria-controls={`likes-${bouquet.id}`}
              onClick={basculerLikes}
            >
              {bouquet.totalLikes} like(s)
            </button>
          ) : (
            <span className="text-muted">Likes après connexion</span>
          )}
        </div>
        {peutGerer && (
          <div className="card-footer d-flex gap-2">
            <button
              className="btn btn-outline-success"
              type="button"
              onClick={onModifier}
            >
              Modifier
            </button>
            <button
              className="btn btn-outline-danger"
              type="button"
              onClick={onSupprimer}
            >
              Supprimer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default CarteBouquet;