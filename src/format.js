export const fmtDate = (d) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString("fr-FR") : null;

export function periode(f) {
  const a = fmtDate(f.dateDebut);
  const b = fmtDate(f.dateFin);
  if (a && b && a !== b) return `du ${a} au ${b}`;
  return a ? `le ${a}` : "à définir";
}

export function prix(f) {
  const n = Number(f.cout);
  return n > 0 ? `${n.toLocaleString("fr-FR")} ${f.devise || ""}`.trim() : "Gratuit";
}