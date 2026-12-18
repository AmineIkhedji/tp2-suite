import { useState } from "react";

function FormulaireConnexion({ onConnexion, onInscription }) {
  const [mode, setMode] = useState("connexion");
  const inscription = mode === "inscription";

  function gererSoumission(event) {
    event.preventDefault();
    const donnees = new FormData(event.currentTarget);

    if (inscription) {
      onInscription({
        nomComplet: donnees.get("nomComplet").trim(),
        motDePasse: donnees.get("motDePasse"),
      });
    } else {
      onConnexion({
        login: donnees.get("login").trim(),
        password: donnees.get("motDePasse"),
      });
    }
  }

  return (
    <main className="container my-4" style={{ maxWidth: "640px" }}>
      <h1 className="mb-1">{inscription ? "Créer un compte" : "Connexion"}</h1>
      <p className="text-muted mb-4">
        {inscription
          ? "Créez un compte pour liker vos bouquets préférés."
          : "Connectez-vous pour liker les bouquets."}
      </p>

      <form className="row g-3" onSubmit={gererSoumission}>
        <div className="col-12">
          <label className="form-label" htmlFor={inscription ? "nomComplet" : "login"}>
            {inscription ? "Nom complet" : "Login"}
          </label>
          <input
            className="form-control"
            id={inscription ? "nomComplet" : "login"}
            name={inscription ? "nomComplet" : "login"}
            type="text"
            maxLength="120"
            required
          />
        </div>
        <div className="col-12">
          <label className="form-label" htmlFor="motDePasse">
            Mot de passe
          </label>
          <input
            className="form-control"
            id="motDePasse"
            name="motDePasse"
            type="password"
            required
          />
        </div>
        <div className="col-12 d-flex flex-wrap gap-2">
          <button className="btn btn-success" type="submit">
            {inscription ? "Créer mon compte" : "Se connecter"}
          </button>
          <button
            className="btn btn-outline-secondary"
            type="button"
            onClick={() =>
              setMode((modeActuel) =>
                modeActuel === "connexion" ? "inscription" : "connexion"
              )
            }
          >
            {inscription ? "J'ai déjà un compte" : "Créer un compte"}
          </button>
        </div>
      </form>
    </main>
  );
}

export default FormulaireConnexion;
