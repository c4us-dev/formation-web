import QRCode from "qrcode";
import { montant } from "./util";

export const MODALITES = { PRESENTIEL: "Présentiel", EN_LIGNE: "En ligne", HYBRIDE: "Hybride (présentiel et en ligne)" };

const jour = (d, opts = { day: "numeric", month: "long", year: "numeric" }) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("fr-FR", opts);

/** « Du 10 au 12 mars 2027 », « Le 10 mars 2027 » ou null. */
export function periodeFormation(d) {
  if (!d?.dateDebut) return null;
  if (!d.dateFin || d.dateFin === d.dateDebut) return `Le ${jour(d.dateDebut)}`;
  const a = new Date(`${d.dateDebut}T00:00:00`), b = new Date(`${d.dateFin}T00:00:00`);
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return `Du ${a.getDate()} au ${jour(d.dateFin)}`;
  }
  return `Du ${jour(d.dateDebut)} au ${jour(d.dateFin)}`;
}

/** « Ouagadougou », « En ligne », « Ouagadougou · Hybride » ou null. */
export function lieuFormation(d) {
  if (!d) return null;
  if (d.modalite === "EN_LIGNE") return "En ligne";
  if (d.modalite === "HYBRIDE") return [d.lieu, "Hybride"].filter(Boolean).join(" · ");
  return d.lieu || null;
}

export const etapes = (d) => (d?.programme || "").split("\n").map((l) => l.replace(/^[-•*\s]+/, "").trim()).filter(Boolean);

export const prixTexte = (p) => (Number(p.prix) > 0 ? montant(p.prix, p.devise) : "Gratuit");

export const qrCode = (url, couleur = "#16233a") =>
  QRCode.toDataURL(url, { margin: 1, width: 480, errorCorrectionLevel: "M", color: { dark: couleur, light: "#ffffff" } });

/** Texte prêt à publier sur les réseaux sociaux. */
export function textePublication(p, url) {
  const d = p.details || {};
  const lignes = [`📢 ${p.titre}`];
  const accroche = d.accroche || p.description?.split("\n")[0];
  if (accroche) lignes.push(accroche);
  lignes.push("");
  const periode = periodeFormation(d);
  if (periode) lignes.push(`📅 ${periode}${d.horaires ? ` (${d.horaires})` : ""}`);
  const lieu = lieuFormation(d);
  if (lieu) lignes.push(`📍 ${lieu}`);
  lignes.push(`💰 ${prixTexte(p)}`);
  if (p.capacite) lignes.push(`👥 ${p.capacite} places`);
  lignes.push("", `👉 Inscription : ${url}`, "", `${p.organisation}`);
  return lignes.join("\n");
}

/** Charge une image distante comme blob local (évite que le canvas soit « contaminé » par une image d'un autre domaine). */
async function chargerImage(src) {
  if (!src) return null;
  try {
    let url = src;
    if (!src.startsWith("data:")) {
      const res = await fetch(src, { mode: "cors", cache: "reload" });
      if (!res.ok) return null;
      url = URL.createObjectURL(await res.blob());
    }
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/** Découpe un texte en lignes tenant dans `largeur` (au plus `max` lignes, « … » si tronqué). */
function lignes(ctx, texte, largeur, max) {
  const mots = (texte || "").replace(/\s+/g, " ").trim().split(" ");
  const res = [];
  let ligne = "";
  for (const mot of mots) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (ctx.measureText(essai).width <= largeur) { ligne = essai; continue; }
    if (ligne) res.push(ligne);
    ligne = mot;
    if (res.length === max) break;
  }
  if (ligne && res.length < max) res.push(ligne);
  if (res.length === max && res.join(" ").length < mots.join(" ").length) {
    let der = res[max - 1];
    while (der && ctx.measureText(`${der}…`).width > largeur) der = der.slice(0, -1);
    res[max - 1] = `${der.trimEnd()}…`;
  }
  return res;
}

/** Découpe un texte sans espaces (URL) caractère par caractère. */
function lignesUrl(ctx, texte, largeur, max) {
  const res = [];
  let ligne = "";
  for (const c of texte) {
    if (ctx.measureText(ligne + c).width > largeur) {
      res.push(ligne);
      ligne = c;
      if (res.length === max) return res;
    } else ligne += c;
  }
  if (ligne) res.push(ligne);
  return res;
}

const POLICE = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/**
 * Visuel 1080×1350 (format portrait recommandé pour Facebook, Instagram et LinkedIn).
 * p : formulaire public (FormulairePublicDto) ; url : lien d'inscription (pour le QR code).
 */
export async function dessinerVisuel(p, url) {
  const W = 1080, H = 1350, M = 72;
  const couleur = p.couleur || "#007396";
  const d = p.details || {};
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  const [logo, qr] = await Promise.all([chargerImage(p.logoUrl), chargerImage(await qrCode(url))]);

  // Fond et bandeau
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = couleur; ctx.fillRect(0, 0, W, 300);
  ctx.globalAlpha = 0.12; ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(W - 60, 40, 260, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W - 250, 300, 120, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  // Logo (carte blanche) ou nom de l'organisation
  let y = 64;
  if (logo) {
    const h = 110, w = Math.min(380, (logo.width / logo.height) * h);
    ctx.fillStyle = "#ffffff";
    arrondi(ctx, M - 20, y - 20, w + 40, h + 40, 20); ctx.fill();
    ctx.drawImage(logo, M, y, w, h);
    y += h + 70;
  } else {
    ctx.fillStyle = "#ffffff"; ctx.font = `700 54px ${POLICE}`;
    ctx.fillText(lignes(ctx, p.organisation, W - 2 * M, 1)[0], M, y + 60);
    y += 130;
  }
  ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.font = `600 30px ${POLICE}`;
  ctx.fillText("FORMATION · INSCRIPTIONS OUVERTES", M, Math.min(y, 268));

  // Titre et accroche
  y = 380;
  ctx.fillStyle = couleur; ctx.font = `800 76px ${POLICE}`;
  for (const l of lignes(ctx, p.titre, W - 2 * M, 3)) { ctx.fillText(l, M, y); y += 84; }
  const accroche = d.accroche || p.description;
  if (accroche) {
    y += 6;
    ctx.fillStyle = "#3b4a63"; ctx.font = `400 36px ${POLICE}`;
    for (const l of lignes(ctx, accroche, W - 2 * M, 3)) { ctx.fillText(l, M, y); y += 48; }
  }

  // Informations clés
  y += 30;
  const infos = [
    ["Dates", periodeFormation(d) && `${periodeFormation(d)}${d.horaires ? ` · ${d.horaires}` : ""}`],
    ["Lieu", lieuFormation(d)],
    ["Tarif", prixTexte(p)],
    ["Places", p.capacite ? `${p.capacite} places` : null],
  ].filter(([, v]) => v);
  for (const [k, v] of infos) {
    ctx.fillStyle = couleur; arrondi(ctx, M, y - 30, 12, 40, 6); ctx.fill();
    ctx.fillStyle = "#5b6b82"; ctx.font = `600 28px ${POLICE}`; ctx.fillText(k.toUpperCase(), M + 32, y);
    ctx.fillStyle = "#16233a"; ctx.font = `700 36px ${POLICE}`;
    ctx.fillText(lignes(ctx, v, W - 2 * M - 230, 1)[0], M + 220, y + 2);
    y += 60;
  }

  // Programme (aperçu)
  const prog = etapes(d);
  const basContenu = H - 300; // le pied commence à H - 290
  if (prog.length && y < basContenu - 90) {
    y += 16;
    ctx.fillStyle = couleur; ctx.font = `700 32px ${POLICE}`; ctx.fillText("Au programme", M, y); y += 46;
    ctx.font = `400 30px ${POLICE}`;
    for (const [i, e] of prog.entries()) {
      if (y > basContenu) break;
      if (y + 42 > basContenu && i < prog.length - 1) {
        ctx.fillStyle = "#5b6b82"; ctx.fillText(`… et ${prog.length - i} autre${prog.length - i > 1 ? "s" : ""} étape${prog.length - i > 1 ? "s" : ""}`, M + 36, y);
        break;
      }
      ctx.fillStyle = couleur; ctx.beginPath(); ctx.arc(M + 10, y - 10, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#16233a"; ctx.fillText(lignes(ctx, e, W - 2 * M - 40, 1)[0], M + 36, y);
      y += 42;
    }
  }

  // Pied : appel à l'action + QR code
  const py = H - 290;
  ctx.fillStyle = "#eef4fb"; ctx.fillRect(0, py, W, 290);
  if (qr) {
    ctx.fillStyle = "#ffffff"; arrondi(ctx, W - M - 230, py + 30, 230, 230, 18); ctx.fill();
    ctx.drawImage(qr, W - M - 215, py + 45, 200, 200);
  }
  ctx.fillStyle = "#16233a"; ctx.font = `800 46px ${POLICE}`;
  ctx.fillText("Inscrivez-vous en ligne", M, py + 100);
  ctx.fillStyle = "#3b4a63"; ctx.font = `400 30px ${POLICE}`;
  ctx.fillText("Scannez le QR code ou rendez-vous sur :", M, py + 150);
  ctx.fillStyle = couleur; ctx.font = `600 28px ${POLICE}`;
  const court = url.replace(/^https?:\/\//, "");
  lignesUrl(ctx, court, W - 2 * M - 280, 2).forEach((l, i) => ctx.fillText(l, M, py + 196 + i * 34));
  if (p.fermeture) {
    ctx.fillStyle = "#b3261e"; ctx.font = `600 26px ${POLICE}`;
    ctx.fillText(`Clôture des inscriptions : ${new Date(p.fermeture).toLocaleDateString("fr-FR")}`, M, py + 262);
  }
  return canvas;
}

function arrondi(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const versBlob = (canvas, type = "image/jpeg", qualite = 0.9) =>
  new Promise((ok) => canvas.toBlob(ok, type, qualite));
