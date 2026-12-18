import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { waitFor } from "@testing-library/dom";
import CarteBouquet from "./CarteBouquet";

const bouquet = {
  id: 1,
  nom: "Bouquet de roses",
  description: "12 roses rouges",
  prix: 30,
  totalLikes: 1,
  liked: false,
};

test("masque les likes sans authentification et permet d'ajouter au panier", () => {
  render(
    <CarteBouquet
      bouquet={bouquet}
      onLike={jest.fn()}
      onAfficherLikes={jest.fn()}
      onAcheter={jest.fn()}
      peutLiker={false}
    />
  );

  expect(screen.queryByRole("button", { name: "J'aime" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "1 like(s)" })).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Ajouter au panier" })
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Modifier" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Supprimer" })).not.toBeInTheDocument();
});

test("affiche les actions de gestion uniquement pour un employé", () => {
  render(
    <CarteBouquet
      bouquet={bouquet}
      onLike={jest.fn()}
      onAfficherLikes={jest.fn()}
      onAcheter={jest.fn()}
      peutLiker={false}
      peutGerer={true}
      onModifier={jest.fn()}
      onSupprimer={jest.fn()}
    />
  );

  expect(screen.getByRole("button", { name: "Modifier" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Supprimer" })).toBeInTheDocument();
});

test("affiche la liste des utilisateurs qui ont aimé le bouquet", async () => {
  const onAfficherLikes = jest
    .fn()
    .mockResolvedValue([{ id: 2, nom_complet: "Camille Test" }]);
  render(
    <CarteBouquet
      bouquet={bouquet}
      onLike={jest.fn()}
      onAfficherLikes={onAfficherLikes}
      onAcheter={jest.fn()}
      peutLiker={true}
    />
  );

  fireEvent.click(screen.getByRole("button", { name: "1 like(s)" }));

  expect(await screen.findByText("Camille Test")).toBeInTheDocument();
  await waitFor(() => expect(onAfficherLikes).toHaveBeenCalledWith(bouquet.id));
});
