import { useEffect, useState } from "react";
import { envoyerAfficheFormulaire, lireFormulairePublic } from "./api";
import { dessinerVisuel, textePublication, versBlob } from "./visuel";

const enc = encodeURIComponent;

/** Fenêtre « Partager la formation » : visuel, brochure PDF, texte et boutons de partage. */
export default function Partage({ formulaire, org, onMaj, onFermer }) {
  const [p, setP] = useState(null);
  const [visuel, setVisuel] = useState(null); // { url, blob }
  const [etat, setEtat] = useState("Préparation du visuel…");
  const [texte, setTexte] = useState("");
  const [copie, setCopie] = useState("");

  const lien = formulaire.urlPartage;
  const brochure = `/f/${org.slug}/${formulaire.slug}/brochure`;

  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        const pub = await lireFormulairePublic(org.slug, formulaire.slug);
        if (annule) return;
        setP(pub);
        setTexte(textePublication(pub, lien));
        const blob = await versBlob(await dessinerVisuel(pub, formulaire.urlPublique));
        if (annule) return;
        setVisuel({ url: URL.createObjectURL(blob), blob });
        setEtat("Enregistrement de l'aperçu pour les réseaux…");
        // Le visuel devient l'image d'aperçu affichée quand le lien est partagé
        onMaj(await envoyerAfficheFormulaire(formulaire.id, blob));
        if (!annule) setEtat("");
      } catch (e) {
        if (!annule) setEtat(`Visuel non enregistré : ${e.message}`);
      }
    })();
    return () => { annule = true; };
  }, []); // eslint-disable-line

  const copier = (t, quoi) => navigator.clipboard?.writeText(t).then(() => { setCopie(quoi); setTimeout(() => setCopie(""), 2000); });

  function telecharger() {
    const a = document.createElement("a");
    a.href = visuel.url;
    a.download = `${formulaire.slug}-visuel.jpg`;
    a.click();
  }

  async function partagerNatif() {
    const fichier = new File([visuel.blob], `${formulaire.slug}.jpg`, { type: "image/jpeg" });
    const data = { title: formulaire.titre, text: texte, url: lien };
    try {
      if (navigator.canShare?.({ files: [fichier] })) await navigator.share({ ...data, files: [fichier] });
      else await navigator.share(data);
    } catch { /* partage annulé */ }
  }

  const court = `📢 ${formulaire.titre} — inscriptions ouvertes`;
  const reseaux = [
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${enc(lien)}`, "fb"],
    ["WhatsApp", `https://wa.me/?text=${enc(`${texte}`)}`, "wa"],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${enc(lien)}`, "li"],
    ["X", `https://twitter.com/intent/tweet?text=${enc(court)}&url=${enc(lien)}`, "x"],
    ["Telegram", `https://t.me/share/url?url=${enc(lien)}&text=${enc(court)}`, "tg"],
  ];
  const pages = [
    ["Facebook", org.reseaux?.facebook], ["Instagram", org.reseaux?.instagram], ["LinkedIn", org.reseaux?.linkedin],
  ].filter(([, u]) => u);

  return (
    <div className="backdrop" onClick={onFermer}>
      <div className="modal partage" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Partager la formation">
        <div className="bar">
          <h2 className="neutre">Partager la formation</h2>
          <button className="ghost mini" onClick={onFermer} aria-label="Fermer">✕</button>
        </div>
        <div className="partage-grille">
          <div className="partage-visuel">
            {visuel ? <img src={visuel.url} alt="Visuel de la formation" /> : <div className="visuel-attente">{etat}</div>}
            <div className="partage-actions">
              <button disabled={!visuel} onClick={telecharger}>Télécharger le visuel</button>
              <a className="btn ghost" href={brochure} target="_blank" rel="noreferrer">Brochure PDF</a>
            </div>
            {etat && visuel && <p className="muted small">{etat}</p>}
          </div>

          <div className="partage-texte">
            <p className="etape">1. Partagez le lien</p>
            <div className="boutons-reseaux">
              {typeof navigator.share === "function" && visuel && (
                <button className="reseau natif" onClick={partagerNatif}>Partager…</button>
              )}
              {reseaux.map(([nom, url, cls]) => (
                <a key={nom} className={`reseau ${cls}`} href={url} target="_blank" rel="noreferrer">{nom}</a>
              ))}
            </div>
            <p className="lien-public small">
              {lien} <button className="link" onClick={() => copier(lien, "lien")}>{copie === "lien" ? "Copié ✓" : "Copier"}</button>
            </p>

            <p className="etape">2. Ou publiez le visuel avec ce texte</p>
            <textarea rows={9} value={texte} onChange={(e) => setTexte(e.target.value)} />
            <button className="ghost mini" onClick={() => copier(texte, "texte")}>{copie === "texte" ? "Texte copié ✓" : "Copier le texte"}</button>
            {pages.length > 0 ? (
              <p className="small">
                Ouvrir vos pages :{" "}
                {pages.map(([nom, u]) => <a key={nom} href={u} target="_blank" rel="noreferrer" className="page-reseau">{nom} ↗</a>)}
              </p>
            ) : (
              <p className="muted small">Ajoutez vos pages Facebook, Instagram, LinkedIn dans « Mon organisation » pour les retrouver ici et sur vos brochures.</p>
            )}
            {!p?.details && (
              <p className="warn small">Astuce : remplissez « Détails de la formation » (dates, lieu, programme) pour une brochure plus complète.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
