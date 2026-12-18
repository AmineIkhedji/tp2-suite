import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import Menu from "./Menu";
import { definirAuthentification, effacerAuthentification, store } from "./store";

test("affiche Mon Compte quand aucun utilisateur n'est connecté", () => {
  store.dispatch(effacerAuthentification());
  render(
    <Provider store={store}>
      <Menu
        page="accueil"
        onNavigate={jest.fn()}
        onDeconnexion={jest.fn()}
        panierCount={0}
      />
    </Provider>
  );

  expect(screen.getByRole("button", { name: "Mon Compte" })).toBeInTheDocument();
});

test("affiche le nom complet de l'utilisateur connecté", () => {
  store.dispatch(
    definirAuthentification({
      utilisateur: { id: 1, nom_complet: "Camille Test", role: "client" },
    })
  );
  const { unmount } = render(
    <Provider store={store}>
      <Menu
        page="accueil"
        onNavigate={jest.fn()}
        onDeconnexion={jest.fn()}
        panierCount={0}
      />
    </Provider>
  );

  expect(screen.getByRole("button", { name: "Camille Test" })).toBeInTheDocument();
  unmount();
  store.dispatch(effacerAuthentification());
});

test("propose l'historique à l'utilisateur et les commandes aux employés", () => {
  store.dispatch(
    definirAuthentification({
      utilisateur: { id: 2, nom_complet: "Employé Test", role: "employe" },
    })
  );
  const { unmount } = render(
    <Provider store={store}>
      <Menu
        page="accueil"
        onNavigate={jest.fn()}
        onDeconnexion={jest.fn()}
        panierCount={0}
      />
    </Provider>
  );

  fireEvent.click(screen.getByRole("button", { name: "Employé Test" }));
  expect(screen.getByRole("button", { name: "Mes achats" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ajouter" })).toBeInTheDocument();
  unmount();
  store.dispatch(effacerAuthentification());
});
