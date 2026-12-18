import { useEffect, useState } from "react";
import { fetchBlob } from "./api";

function FormulaireBackofficeBouquet({
  utilisateurId,
  fleurs,
  brouillon,
  onSauver,
  onFinaliser,
}) {
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [prix, setPrix] = useState("");
  const [quantites, setQuantites] = useState({});
  const [image, setImage] = useState(null);
  const [apercu, setApercu] = useState("");
  const [enregistrement, setEnregistrement] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setNom(brouillon?.nom || "");
    setDescription(brouillon?.description || "");
    setPrix(brouillon?.prix ?? "");
    setQuantites(
      Object.fromEntries(
        (brouillon?.composition || []).map((element) => [
          element.fleurId,
          String(element.quantite),
        ])
      )
    );
    setImage(null);
  }, [brouillon]);

  useEffect(() => {
    let actif = true;
    let urlApercu;
    if (brouillon?.imageUrl) {
      fetchBlob(brouillon.imageUrl)
        .then((imageChargee) => {
          urlApercu = URL.createObjectURL(imageChargee);
          if (actif) {
            setApercu(urlApercu);
          }
        })
        .catch((erreur) => {
          if (actif) {
            setMessage(erreur.message);
          }
        });
    } else {
      setApercu("");
    }

    return () => {
      actif = false;
      if (urlApercu) {
        URL.revokeObjectURL(urlApercu);
      }
    };
  }, [brouillon?.imageUrl]);

  function creerDonneesFormulaire() {
    const donnees = new FormData();
    donnees.append("utilisateurId", utilisateurId);
    donnees.append("nom", nom);
    donnees.append("description", description);
    donnees.append("prix", prix);
    donnees.append(
      "composition",
      JSON.stringify(
        Object.entries(quantites)
          .map(([fleurId, quantite]) => ({
            fleurId: Number(fleurId),
            quantite: Number(quantite),
          }))
          .filter((element) => element.quantite > 0)
      )
    );
    if (image) {
      donnees.append("image", image);
    }
    return donnees;
  }

  async function enregistrerBrouillon(event) {
    event.preventDefault();
    setEnregistrement(true);
    setMessage("");
    const resultat = await onSauver(creerDonneesFormulaire());
    if (resultat) {
      setMessage("Brouillon enregistré. Vous pourrez le reprendre après reconnexion.");
    }
    setEnregistrement(false);
  }

  async function finaliserBouquet() {
    setEnregistrement(true);
    setMessage("");
    await onFinaliser(creerDonneesFormulaire());
    setEnregistrement(false);
  }

  return (
    <main className="container my-4">
      <h1 className="mb-1">Backoffice — créer un bouquet</h1>
      <p className="text-muted mb-4">
        Enregistrez le brouillon pour le reprendre plus tard, même après déconnexion.
      </p>

      <form className="row g-3" onSubmit={enregistrerBrouillon}>
        <div className="col-12">
          <label className="form-label" htmlFor="backoffice-nom">
            Nom du bouquet
          </label>
          <input
            className="form-control"
            id="backoffice-nom"
            value={nom}
            maxLength="100"
            onChange={(event) => setNom(event.target.value)}
          />
        </div>
        <div className="col-12">
          <label className="form-label" htmlFor="backoffice-description">
            Description
          </label>
          <textarea
            className="form-control"
            id="backoffice-description"
            rows="3"
            maxLength="500"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <div className="col-sm-6">
          <label className="form-label" htmlFor="backoffice-prix">
            Prix (DA)
          </label>
          <input
            className="form-control"
            id="backoffice-prix"
            type="number"
            min="0"
            step="0.01"
            value={prix}
            onChange={(event) => setPrix(event.target.value)}
          />
        </div>
        <div className="col-sm-6">
          <label className="form-label" htmlFor="backoffice-image">
            Image du bouquet (JPEG, PNG ou WEBP, 5 Mo maximum)
          </label>
          <input
            className="form-control"
            id="backoffice-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const fichier = event.target.files[0] || null;
              setImage(fichier);
              setApercu(fichier ? URL.createObjectURL(fichier) : "");
            }}
          />
          {apercu && (
            <img
              className="img-thumbnail mt-2"
              src={apercu}
              alt="Aperçu du bouquet"
              style={{ maxHeight: "220px" }}
            />
          )}
        </div>

        <fieldset className="col-12">
          <legend className="form-label">Composition</legend>
          <div className="row g-3">
            {fleurs.map((fleur) => (
              <div className="col-sm-6 col-lg-4" key={fleur.id}>
                <label
                  className="form-label"
                  htmlFor={`backoffice-fleur-${fleur.id}`}
                >
                  {fleur.nom} — {fleur.description}
                </label>
                <input
                  className="form-control"
                  id={`backoffice-fleur-${fleur.id}`}
                  type="number"
                  min="0"
                  step="1"
                  value={quantites[fleur.id] || "0"}
                  onChange={(event) =>
                    setQuantites((actuelles) => ({
                      ...actuelles,
                      [fleur.id]: event.target.value,
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </fieldset>

        {message && (
          <div className="col-12 text-success" role="status">
            {message}
          </div>
        )}
        <div className="col-12 d-flex flex-wrap gap-2">
          <button
            className="btn btn-outline-success"
            type="submit"
            disabled={enregistrement}
          >
            Enregistrer le brouillon
          </button>
          <button
            className="btn btn-success"
            type="button"
            disabled={enregistrement}
            onClick={finaliserBouquet}
          >
            Finaliser et publier
          </button>
        </div>
      </form>
    </main>
  );
}

export default FormulaireBackofficeBouquet;
