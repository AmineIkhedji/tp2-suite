import { configureStore, createSlice } from "@reduxjs/toolkit";

const authSlice = createSlice({
  name: "auth",
  initialState: { utilisateur: null },
  reducers: {
    definirAuthentification(state, action) {
      state.utilisateur = action.payload.utilisateur;
    },
    effacerAuthentification(state) {
      state.utilisateur = null;
    },
  },
});

export const { definirAuthentification, effacerAuthentification } =
  authSlice.actions;
export const store = configureStore({
  reducer: { auth: authSlice.reducer },
});
