const API = import.meta.env.VITE_API_URL;

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API}${path}`, options);
  } catch {
    const err = new Error("Serveur injoignable. Réessayez dans un instant.");
    err.status = 0;
    throw err;
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || "Une erreur est survenue.");
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
}

export const getFormations = () => request("/api/formations");

export const inscrire = (payload) =>
  request("/api/inscriptions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

export const getInscriptions = (token) =>
  request("/api/admin/inscriptions", { headers: { "X-Admin-Token": token } });

export const envoyerEmail = (token, payload) =>
  request("/api/admin/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Admin-Token": token },
    body: JSON.stringify(payload),
  });

  export const supprimerInscriptions = (token, ids) =>
  request("/api/admin/inscriptions/suppression", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Admin-Token": token },
    body: JSON.stringify({ ids }),
  });

  const adminHeaders = (token) => ({ "Content-Type": "application/json", "X-Admin-Token": token });

export const getFormationsAdmin = (token) =>
  request("/api/admin/formations", { headers: adminHeaders(token) });

export const creerFormation = (token, payload) =>
  request("/api/admin/formations", {
    method: "POST", headers: adminHeaders(token), body: JSON.stringify(payload),
  });

export const modifierFormation = (token, id, payload) =>
  request(`/api/admin/formations/${id}`, {
    method: "PUT", headers: adminHeaders(token), body: JSON.stringify(payload),
  });

export const changerActifFormation = (token, id, actif) =>
  request(`/api/admin/formations/${id}/actif`, {
    method: "PATCH", headers: adminHeaders(token), body: JSON.stringify({ actif }),
  });