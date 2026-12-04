const API = import.meta.env.VITE_API_URL;
const KEY = "saasSession";

/** Session SaaS : { token, compteId, nom, email, role, organisation }. */
export const session = {
  get() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      return s?.token && s?.role ? s : null; // session incomplète = pas de session
    } catch { return null; }
  },
  set(s) { localStorage.setItem(KEY, JSON.stringify(s)); },
  clear() { localStorage.removeItem(KEY); },
};

export function deconnecter() {
  session.clear();
  window.location.href = "/app/connexion";
}

async function request(path, { method = "GET", body, auth = true, blob = false } = {}) {
  const headers = {};
  if (auth) {
    const s = session.get();
    if (s?.token) headers.Authorization = `Bearer ${s.token}`;
  }
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(`${API}${path}`, {
      method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    const err = new Error("Serveur injoignable. Réessayez dans un instant.");
    err.status = 0;
    throw err;
  }

  // Session expirée ou rôle insuffisant : retour à la connexion
  if (auth && (res.status === 401 || res.status === 403)) {
    deconnecter();
    const err = new Error("Session expirée.");
    err.status = res.status;
    throw err;
  }
  if (blob && res.ok) return res.blob();
  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || "Une erreur est survenue.");
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
}

const qs = (params) => {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));
  const s = p.toString();
  return s ? `?${s}` : "";
};

// ------------------------------------------------------------------ authentification
export const connexion = (payload) =>
  request("/api/saas/auth/connexion", { method: "POST", body: payload, auth: false });
export const inscriptionOrganisation = (payload) =>
  request("/api/saas/auth/inscription", { method: "POST", body: payload, auth: false });

// ------------------------------------------------------------------ public
export const lireFormulairePublic = (org, slug) =>
  request(`/api/public/f/${encodeURIComponent(org)}/${encodeURIComponent(slug)}`, { auth: false });
export const soumettre = (org, slug, donnees) =>
  request(`/api/public/f/${encodeURIComponent(org)}/${encodeURIComponent(slug)}`,
    { method: "POST", body: { donnees }, auth: false });

// ------------------------------------------------------------------ espace organisation
export const monOrganisation = () => request("/api/saas/org");
export const modifierOrganisation = (payload) => request("/api/saas/org", { method: "PUT", body: payload });
export const envoyerLogo = (fichier) => {
  const fd = new FormData();
  fd.append("fichier", fichier);
  return request("/api/saas/org/logo", { method: "POST", body: fd });
};
export const supprimerLogo = () => request("/api/saas/org/logo", { method: "DELETE" });
export const statsOrganisation = (du, au) => request(`/api/saas/org/stats${qs({ du, au })}`);

export const listerFormulaires = () => request("/api/saas/org/formulaires");
export const lireFormulaire = (id) => request(`/api/saas/org/formulaires/${id}`);
export const creerFormulaire = (payload) =>
  request("/api/saas/org/formulaires", { method: "POST", body: payload });
export const modifierFormulaire = (id, payload) =>
  request(`/api/saas/org/formulaires/${id}`, { method: "PUT", body: payload });
export const changerStatutFormulaire = (id, statut) =>
  request(`/api/saas/org/formulaires/${id}/statut`, { method: "PATCH", body: { statut } });
export const envoyerLogoFormulaire = (id, fichier) => {
  const fd = new FormData();
  fd.append("fichier", fichier);
  return request(`/api/saas/org/formulaires/${id}/logo`, { method: "POST", body: fd });
};
export const supprimerLogoFormulaire = (id) =>
  request(`/api/saas/org/formulaires/${id}/logo`, { method: "DELETE" });
export const supprimerFormulaire = (id) =>
  request(`/api/saas/org/formulaires/${id}`, { method: "DELETE" });

export const listerInscriptions = (id, page = 0, taille = 50) =>
  request(`/api/saas/org/formulaires/${id}/inscriptions${qs({ page, taille })}`);
export const exporterInscriptions = (id) =>
  request(`/api/saas/org/formulaires/${id}/inscriptions.csv`, { blob: true });
export const changerStatutInscription = (id, statut) =>
  request(`/api/saas/org/inscriptions/${id}/statut`, { method: "PATCH", body: { statut } });

// ------------------------------------------------------------------ plateforme (super-admin)
export const statsPlateforme = (du, au) => request(`/api/saas/plateforme/stats${qs({ du, au })}`);
export const lireParametres = () => request("/api/saas/plateforme/parametres");
export const modifierParametres = (payload) =>
  request("/api/saas/plateforme/parametres", { method: "PUT", body: payload });
export const listerOrganisations = () => request("/api/saas/plateforme/organisations");
export const changerStatutOrganisation = (id, statut) =>
  request(`/api/saas/plateforme/organisations/${id}/statut`, { method: "PATCH", body: { statut } });
export const changerCommissionOrganisation = (id, payload) =>
  request(`/api/saas/plateforme/organisations/${id}/commission`, { method: "PUT", body: payload });

// ------------------------------------------------------------------ finances (organisation)
export const mesFinances = () => request("/api/saas/org/finances");
export const mesRetraits = () => request("/api/saas/org/retraits");
export const demanderRetrait = (payload) => request("/api/saas/org/retraits", { method: "POST", body: payload });
export const annulerRetrait = (id) => request(`/api/saas/org/retraits/${id}/annulation`, { method: "PATCH" });

// ------------------------------------------------------------------ suivi des organisations (super-admin)
export const detailOrganisation = (id) => request(`/api/saas/plateforme/organisations/${id}`);
export const formulaireOrganisation = (orgId, id) =>
  request(`/api/saas/plateforme/organisations/${orgId}/formulaires/${id}`);
export const inscriptionsOrganisation = (orgId, id, page = 0, taille = 50) =>
  request(`/api/saas/plateforme/organisations/${orgId}/formulaires/${id}/inscriptions${qs({ page, taille })}`);
export const marquerPaiement = (id, payee, reference) =>
  request(`/api/saas/plateforme/inscriptions/${id}/paiement`, { method: "PATCH", body: { payee, reference } });
export const listerRetraits = (statut) => request(`/api/saas/plateforme/retraits${qs({ statut })}`);
export const traiterRetrait = (id, payload) =>
  request(`/api/saas/plateforme/retraits/${id}`, { method: "PATCH", body: payload });

// ------------------------------------------------------------------ brochure / partage
export const envoyerAfficheFormulaire = (id, blob) => {
  const fd = new FormData();
  fd.append("fichier", blob, "visuel.jpg");
  return request(`/api/saas/org/formulaires/${id}/affiche`, { method: "POST", body: fd });
};
