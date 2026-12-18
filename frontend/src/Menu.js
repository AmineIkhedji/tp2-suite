import { useState } from "react";
import { useSelector } from "react-redux";
import { whoIsAuthentificated } from "./authentification";

function Menu({ page, onNavigate, onDeconnexion, panierCount }) {
  const [menuCompteOuvert, setMenuCompteOuvert] = useState(false);
  const utilisateur = useSelector((state) => state.auth.utilisateur);
  const authentifie = Boolean(utilisateur);

  return (
    <nav className="navbar navbar-expand navbar-dark bg-success">
      <div className="container">
        <button
          className="navbar-brand border-0 bg-transparent"
          type="button"
          onClick={() => onNavigate("accueil")}
        >
          Fleurs Express
        </button>
        <ul className="navbar-nav">
          <li className="nav-item">
            <button
              className={`nav-link border-0 bg-transparent${page === "accueil" ? " active" : ""}`}
              type="button"
              onClick={() => onNavigate("accueil")}
            >
              Accueil
            </button>
          </li>
          {utilisateur?.role === "employe" && (
            <li className="nav-item">
              <button
                className={`nav-link border-0 bg-transparent${page === "bouquets" ? " active" : ""}`}
                type="button"
                onClick={() => onNavigate("bouquets")}
              >
                Ajouter
              </button>
            </li>
          )}
          <li className="nav-item">
            <button
              className={`nav-link border-0 bg-transparent${page === "panier" ? " active" : ""}`}
              type="button"
              onClick={() => onNavigate("panier")}
            >
              Panier ({panierCount})
            </button>
          </li>
          {utilisateur?.role === "employe" && (
            <li className="nav-item">
              <button
                className={`nav-link border-0 bg-transparent${page === "backoffice" ? " active" : ""}`}
                type="button"
                onClick={() => onNavigate("backoffice")}
              >
                Backoffice
              </button>
            </li>
          )}
          {authentifie ? (
            <li className="nav-item dropdown">
              <button
                className="nav-link dropdown-toggle border-0 bg-transparent"
                type="button"
                aria-expanded={menuCompteOuvert}
                onClick={() => setMenuCompteOuvert((ouvert) => !ouvert)}
              >
                {whoIsAuthentificated()}
              </button>
              {menuCompteOuvert && (
                <ul className="dropdown-menu show">
                  <li>
                    <button
                      className="dropdown-item"
                      type="button"
                      onClick={() => {
                        onNavigate("compte");
                        setMenuCompteOuvert(false);
                      }}
                    >
                      Mon compte
                    </button>
                  </li>
                  <li>
                    <button
                      className="dropdown-item"
                      type="button"
                      onClick={() => {
                        onNavigate("achats");
                        setMenuCompteOuvert(false);
                      }}
                    >
                      Mes achats
                    </button>
                  </li>
                  <li>
                    <button
                      className="dropdown-item"
                      type="button"
                      onClick={() => {
                        onDeconnexion();
                        setMenuCompteOuvert(false);
                      }}
                    >
                      Logout
                    </button>
                  </li>
                </ul>
              )}
            </li>
          ) : (
            <li className="nav-item">
              <button
                className={`nav-link border-0 bg-transparent${page === "compte" ? " active" : ""}`}
                type="button"
                onClick={() => onNavigate("compte")}
              >
                {whoIsAuthentificated()}
              </button>
            </li>
          )}
        </ul>
      </div>
    </nav>
  );
}

export default Menu;