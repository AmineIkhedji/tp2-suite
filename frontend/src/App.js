import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Page from "./Page";
import FormulaireBouquet from "./FormulaireBouquet";
import FormulaireBackofficeBouquet from "./FormulaireBackofficeBouquet";
import FormulaireConnexion from "./FormulaireConnexion";
import Panier from "./Panier";
import HistoriqueAchats from "./HistoriqueAchats";
import Menu from "./Menu";
import Footer from "./Footer";
import { fetchData, postData } from "./api";
import { isAuthentificated } from "./authentification";
import { definirAuthentification, effacerAuthentification } from "./store";

function App() {
  const dispatch = useDispatch();
  const utilisateur = useSelector((state) => state.auth.utilisateur);
  const [bouquets, setBouquets] = useState([]);
  const [fleurs, setFleurs] = useState([]);
  const [achats, setAchats] = useState([]);
  const [panier, setPanier] = useState([]);
  const [brouillon, setBrouillon] = useState(null);
  const [bouquetEnModification, setBouquetEnModification] = useState(null);
  const [page, setPage] = useState("accueil");
  const [chargement, setChargement] = useState(true);
  const [chargementBrouillon, setChargementBrouillon] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [achatConfirme, setAchatConfirme] = useState(null);

  useEffect(() => {
    let actif = true;

    async function initialiser() {
      try {
        let session = null;
        try {
          session = await fetchData("/api/user/me");
          dispatch(definirAuthentification({ utilisateur: session }));
        } catch (erreurSession) {
          if (erreurSession.status !== 401) {
            throw erreurSession;
          }
          dispatch(effacerAuthentification());
        }
        const [donneesBouquets, donneesFleurs, historique] = await Promise.all([
          fetchData("/api/bouquets"),
          fetchData("/api/fleurs"),
          session
            ? fetchData("/api/user/achats")
            : Promise.resolve([]),
        ]);

        if (actif) {
          setBouquets(donneesBouquets);
          setFleurs(donneesFleurs);
          setAchats(historique);
        }
      } catch (erreurChargement) {
        if (actif) {
          setErreur(
            erreurChargement instanceof TypeError
              ? "Backend inaccessible sur le port 5000. Démarrez le serveur depuis le dossier backend."
              : erreurChargement.message
          );
        }
      } finally {
        if (actif) {
          setChargement(false);
        }
      }
    }

    initialiser();

    return () => {
      actif = false;
    };
  }, [dispatch]);

  async function changerLike(id) {
    const bouquet = bouquets.find((b) => b.id === id);
    if (!bouquet || !utilisateur) {
      return false;
    }

    try {
      const bouquetMisAJour = await postData(
        `/api/bouquets/${id}/likes`,
        { liked: !bouquet.liked },
        { method: "PUT" }
      );
      setBouquets((actuels) =>
        actuels.map((element) => (element.id === id ? bouquetMisAJour : element))
      );
      setErreur("");
      return true;
    } catch (erreurLike) {
      setErreur(erreurLike.message);
      return false;
    }
  }

  async function chargerLikes(bouquetId) {
    return fetchData(`/api/bouquets/${bouquetId}/likes`);
  }

  async function chargerBouquets() {
    const donnees = await fetchData("/api/bouquets");
    setBouquets(donnees);
  }

  async function chargerAchats() {
    const donnees = await fetchData("/api/user/achats");
    setAchats(donnees);
  }

  async function chargerBrouillon(utilisateurId) {
    const resultat = await fetchData(`/api/backoffice/brouillons/${utilisateurId}`);
    setBrouillon(resultat.brouillon);
  }

  async function naviguer(nouvellePage) {
    if (nouvellePage === "achats") {
      try {
        await chargerAchats();
        setErreur("");
        setPage(nouvellePage);
      } catch (erreurHistorique) {
        setErreur(erreurHistorique.message);
      }
      return;
    }
    if (nouvellePage !== "backoffice") {
      setPage(nouvellePage);
      return;
    }
    if (utilisateur?.role !== "employe") {
      setErreur("Le backoffice est réservé aux employés.");
      return;
    }

    setChargementBrouillon(true);
    try {
      await chargerBrouillon(utilisateur.id);
      setErreur("");
      setPage("backoffice");
    } catch (erreurBrouillon) {
      setErreur(erreurBrouillon.message);
    } finally {
      setChargementBrouillon(false);
    }
  }

  async function sauvegarderBrouillon(donnees) {
    try {
      const resultat = await postData("/api/backoffice/brouillons", donnees);
      setBrouillon(resultat.brouillon);
      setErreur("");
      return resultat.brouillon;
    } catch (erreurSauvegarde) {
      setErreur(erreurSauvegarde.message);
      return null;
    }
  }

  async function finaliserBrouillon(donnees) {
    try {
      const bouquet = await postData(
        `/api/backoffice/brouillons/${utilisateur.id}/finaliser`,
        donnees
      );
      setBouquets((actuels) => [...actuels, bouquet]);
      setBrouillon(null);
      setMessage("Le bouquet a été finalisé et publié sur l’accueil.");
      setErreur("");
      setPage("accueil");
      return true;
    } catch (erreurFinalisation) {
      setErreur(erreurFinalisation.message);
      return false;
    }
  }

  async function authentifier(donnees) {
    try {
      const session = await postData("/api/user", donnees);
      dispatch(definirAuthentification({ utilisateur: session.utilisateur }));
      await Promise.all([
        chargerBouquets(),
        chargerAchats(),
      ]);
      setErreur("");
      setPage("accueil");
    } catch (erreurAuthentification) {
      setErreur(erreurAuthentification.message);
    }
  }

  async function inscrire(donnees) {
    try {
      await postData("/api/utilisateurs", donnees);
      await authentifier({
        login: donnees.nomComplet,
        password: donnees.motDePasse,
      });
    } catch (erreurInscription) {
      setErreur(erreurInscription.message);
    }
  }

  async function deconnecter() {
    if (!utilisateur) {
      return;
    }
    try {
      await postData("/api/user/logout", {});
      dispatch(effacerAuthentification());
      setAchats([]);
      setBrouillon(null);
      await Promise.all([chargerBouquets(), fetchData("/api/fleurs").then(setFleurs)]);
      setErreur("");
      setPage("accueil");
    } catch (erreurDeconnexion) {
      setErreur(erreurDeconnexion.message);
    }
  }

  async function ajouterBouquet(nouveauBouquet) {
    try {
      const bouquetCree = await postData("/api/bouquets", nouveauBouquet);
      setBouquets((actuels) => [...actuels, bouquetCree]);
      setErreur("");
      setPage("accueil");
    } catch (erreurCreation) {
      setErreur(erreurCreation.message);
    }
  }

  async function modifierBouquet(donnees) {
    try {
      const bouquet = await postData(
        `/api/bouquets/${bouquetEnModification.id}`,
        donnees,
        { method: "PUT" }
      );
      setBouquets((actuels) =>
        actuels.map((element) => (element.id === bouquet.id ? bouquet : element))
      );
      setBouquetEnModification(null);
      setErreur("");
      setPage("accueil");
    } catch (erreurModification) {
      setErreur(erreurModification.message);
    }
  }

  async function supprimerBouquet(bouquetId) {
    try {
      await fetchData(`/api/bouquets/${bouquetId}`, { method: "DELETE" });
      setBouquets((actuels) =>
        actuels.filter((element) => element.id !== bouquetId)
      );
      setErreur("");
    } catch (erreurSuppression) {
      setErreur(erreurSuppression.message);
    }
  }

  function ajouterAuPanier(bouquetId, quantite) {
    setPanier((actuel) => {
      const article = actuel.find((element) => element.bouquetId === bouquetId);
      return article
        ? actuel.map((element) =>
            element.bouquetId === bouquetId
              ? { ...element, quantite: element.quantite + quantite }
              : element
          )
        : [...actuel, { bouquetId, quantite }];
    });
    setMessage("Le bouquet a été ajouté à votre panier.");
  }

  async function commanderPanier() {
    if (!utilisateur) {
      setErreur("Connectez-vous pour valider votre commande.");
      setPage("compte");
      return;
    }
    if (panier.length === 0) {
      return;
    }
    try {
      const achat = await postData("/api/transactions", { bouquets: panier });
      setAchatConfirme(achat);
      setAchats((actuels) => [achat, ...actuels]);
      setPanier([]);
      setErreur("");
      setPage("accueil");
    } catch (erreurAchat) {
      setErreur(erreurAchat.message);
    }
  }

  function retirerDuPanier(bouquetId) {
    setPanier((actuel) =>
      actuel.filter((article) => article.bouquetId !== bouquetId)
    );
  }

  return (
    <div className="d-flex flex-column min-vh-100">
      <Menu
        page={page}
        onNavigate={naviguer}
        onDeconnexion={deconnecter}
        panierCount={panier.reduce((total, article) => total + article.quantite, 0)}
      />
      {erreur && (
        <div className="container mt-3">
          <div className="alert alert-danger" role="alert">
            {erreur}
          </div>
        </div>
      )}
      {message && (
        <div className="container mt-3">
          <div className="alert alert-success" role="status">
            {message}
          </div>
        </div>
      )}
      {chargement ? (
        <main className="container my-4">Chargement des bouquets...</main>
      ) : page === "panier" ? (
        <Panier
          articles={panier}
          bouquets={bouquets}
          utilisateur={utilisateur}
          onRetirer={retirerDuPanier}
          onCommander={commanderPanier}
        />
      ) : page === "bouquets" || page === "modifier-bouquet" ? (
        <FormulaireBouquet
          fleurs={fleurs}
          onAjouter={ajouterBouquet}
          onModifier={modifierBouquet}
          bouquet={
            page === "modifier-bouquet" ? bouquetEnModification : null
          }
          onAnnuler={() => setPage("accueil")}
        />
      ) : page === "backoffice" ? (
        chargementBrouillon ? (
          <main className="container my-4">Chargement du brouillon...</main>
        ) : (
          <FormulaireBackofficeBouquet
            key={`${utilisateur.id}-${brouillon?.id || "nouveau"}`}
            utilisateurId={utilisateur.id}
            fleurs={fleurs}
            brouillon={brouillon}
            onSauver={sauvegarderBrouillon}
            onFinaliser={finaliserBrouillon}
          />
        )
      ) : page === "achats" ? (
        <HistoriqueAchats achats={achats} />
      ) : page === "compte" ? (
        utilisateur ? (
          <main className="container my-4">
            <h1>Bonjour {utilisateur.nom_complet}</h1>
            <p>
              {utilisateur.role === "employe"
                ? "Compte employé — vous pouvez accéder au backoffice."
                : "Vous êtes connecté et pouvez liker les bouquets."}
            </p>
          </main>
        ) : (
          <FormulaireConnexion
            onConnexion={authentifier}
            onInscription={inscrire}
          />
        )
      ) : (
        <Page
          bouquets={bouquets}
          onLike={changerLike}
          onAfficherLikes={chargerLikes}
          onAcheter={ajouterAuPanier}
          peutGererBouquets={utilisateur?.role === "employe"}
          onModifierBouquet={(bouquet) => {
            setBouquetEnModification(bouquet);
            setPage("modifier-bouquet");
          }}
          onSupprimerBouquet={supprimerBouquet}
          utilisateur={utilisateur}
          peutLiker={isAuthentificated() && Boolean(utilisateur)}
          achatConfirme={achatConfirme}
        />
      )}
      <Footer />
    </div>
  );
}

export default App;