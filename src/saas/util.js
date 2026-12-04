export const TYPES_CHAMP = {
  TEXTE: "Texte court",
  TEXTE_LONG: "Texte long",
  EMAIL: "Email",
  TELEPHONE: "Téléphone",
  NOMBRE: "Nombre",
  DATE: "Date",
  LISTE: "Liste déroulante (un choix)",
  CHOIX_MULTIPLE: "Cases (plusieurs choix)",
  CASE_A_COCHER: "Case à cocher (oui / non)",
};

export const AVEC_OPTIONS = ["LISTE", "CHOIX_MULTIPLE"];

export const STATUTS_FORMULAIRE = { BROUILLON: "Brouillon", PUBLIE: "Publié", FERME: "Fermé" };
export const STATUTS_INSCRIPTION = { EN_ATTENTE: "En attente", CONFIRMEE: "Confirmée", ANNULEE: "Annulée" };

export function montant(n, devise) {
  const v = Number(n || 0);
  return `${v.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${devise || ""}`.trim();
}

export const fmtDateHeure = (iso) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "";

export const fmtJour = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "");

/** Instant ISO -> valeur d'un <input type="datetime-local"> (heure locale). */
export function versLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const depuisLocal = (v) => (v ? new Date(v).toISOString() : null);

/** « Prénom de l'élève » -> « prenom_de_l_eleve » (clé technique d'un champ). */
export function versCle(libelle) {
  const s = (libelle || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return /^[a-z]/.test(s) ? s : `champ_${s}`.replace(/_+$/, "") || "champ";
}

/** « Mon Organisation » -> « mon-organisation » (identifiant d'URL). */
export function versSlug(texte, max = 60) {
  return (texte || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/, "");
}

/** Valeur lisible d'une réponse (tableaux, booléens). */
export function lisible(v) {
  if (v === true) return "Oui";
  if (v === false) return "Non";
  if (Array.isArray(v)) return v.join(", ");
  return v ?? "";
}

export const debutMois = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1)).toISOString().slice(0, 10);
};
export const aujourdhui = () => new Date().toISOString().slice(0, 10);

/** Contrôle côté navigateur avant envoi d'un logo ; null si l'image est acceptable. */
export function problemeImage(fichier) {
  if (!["image/png", "image/jpeg"].includes(fichier.type)) return "Format accepté : PNG ou JPEG.";
  if (fichier.size > 2 * 1024 * 1024) return "Logo trop volumineux (2 Mo maximum).";
  return null;
}

export const MOYENS_RETRAIT = {
  ORANGE_MONEY: "Orange Money", MOOV_MONEY: "Moov Money", WAVE: "Wave", VIREMENT: "Virement bancaire", AUTRE: "Autre",
};
export const STATUTS_RETRAIT = { DEMANDE: "En attente", PAYE: "Payé", REFUSE: "Refusé", ANNULE: "Annulé" };
export const CLASSE_RETRAIT = { DEMANDE: "brouillon", PAYE: "publie", REFUSE: "ferme", ANNULE: "brouillon" };
