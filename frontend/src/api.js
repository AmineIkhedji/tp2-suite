const API_URL = "http://localhost:5000";

export async function fetchData(url, options = {}) {
  const reponse = await fetch(
    url.startsWith("http") ? url : `${API_URL}${url}`,
    {
      ...options,
      credentials: "include",
      headers: options.headers || {},
    }
  );
  const contenu = await reponse.text();
  if (reponse.status === 204 && !contenu.trim()) {
    return null;
  }

  let resultat = null;
  if (contenu.trim()) {
    try {
      resultat = JSON.parse(contenu);
    } catch {
      const typeContenu = reponse.headers.get("content-type") || "inconnu";
      throw new Error(
        `Le serveur a répondu ${reponse.status} avec un format inattendu (${typeContenu}).`
      );
    }
  }
  if (!reponse.ok) {
    const erreur = new Error(
      resultat?.erreur || `Le serveur a répondu avec l'erreur HTTP ${reponse.status}.`
    );
    erreur.status = reponse.status;
    throw erreur;
  }
  if (!contenu.trim()) {
    throw new Error("Le serveur a renvoyé une réponse vide.");
  }
  return resultat;
}

export function postData(url, donnees, options = {}) {
  const headers = { ...(options.headers || {}) };
  const estFormulaire =
    typeof FormData !== "undefined" && donnees instanceof FormData;
  if (
    !estFormulaire &&
    !Object.keys(headers).some((nom) => nom.toLowerCase() === "content-type")
  ) {
    headers["Content-Type"] = "application/json";
  }
  return fetchData(url, {
    ...options,
    method: options.method || "POST",
    headers,
    body: estFormulaire ? donnees : JSON.stringify(donnees),
  });
}

export async function fetchBlob(url) {
  const reponse = await fetch(
    url.startsWith("http") ? url : `${API_URL}${url}`,
    { credentials: "include" }
  );
  if (!reponse.ok) {
    throw new Error(`Le serveur a répondu avec l'erreur HTTP ${reponse.status}.`);
  }
  return reponse.blob();
}
