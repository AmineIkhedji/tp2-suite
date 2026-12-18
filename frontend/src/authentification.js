import { store } from "./store";

export function isAuthentificated() {
  return Boolean(store.getState().auth.utilisateur);
}

export function whoIsAuthentificated() {
  return store.getState().auth.utilisateur?.nom_complet || "Mon Compte";
}
