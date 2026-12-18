import { fetchData, postData } from "./api";
import { definirAuthentification, effacerAuthentification, store } from "./store";

const fetchInitial = global.fetch;

afterEach(() => {
  if (fetchInitial) {
    global.fetch = fetchInitial;
  } else {
    delete global.fetch;
  }
  store.dispatch(effacerAuthentification());
});

test("envoie les cookies de session sans exposer de JWT aux requêtes", async () => {
  const reponse = {
    headers: { get: () => "application/json" },
    ok: true,
    status: 200,
    text: async () => '{"ok":true}',
  };
  const fetchMock = jest.fn().mockResolvedValue(reponse);
  global.fetch = fetchMock;
  store.dispatch(
    definirAuthentification({
      utilisateur: { id: 1, nom_complet: "Camille Test" },
    })
  );

  await postData("/api/test", { valeur: 1 });
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  expect(fetchMock.mock.calls[0][1].credentials).toBe("include");
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ valeur: 1 });

  store.dispatch(effacerAuthentification());
  await fetchData("/api/test");
  expect(fetchMock.mock.calls[1][1].headers.Authorization).toBeUndefined();
  expect(fetchMock.mock.calls[1][1].credentials).toBe("include");
});
