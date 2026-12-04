import { useEffect, useState } from "react";
import { lireFormulairePublic } from "./api";
import {
  MODALITES, dessinerVisuel, etapes, periodeFormation, prixTexte, qrCode, versBlob,
} from "./visuel";
import { fmtDateHeure } from "./util";

/** Brochure A4 imprimable (ou à enregistrer en PDF) : /f/{organisation}/{formulaire}/brochure */
export default function Brochure({ org, slug }) {
  const [p, setP] = useState(null);
  const [qr, setQr] = useState(null);
  const [erreur, setErreur] = useState("");
  const url = `${window.location.origin}/f/${org}/${slug}`;

  useEffect(() => {
    lireFormulairePublic(org, slug)
      .then((data) => {
        setP(data);
        document.title = `Brochure · ${data.titre}`;
        return qrCode(url, "#16233a").then(setQr);
      })
      .catch((e) => setErreur(e.status === 404 ? "Formulaire introuvable." : e.message));
  }, [org, slug]); // eslint-disable-line

  if (!p) return <main className="card"><p className={erreur ? "error" : "muted"}>{erreur || "Chargement…"}</p></main>;

  const d = p.details || {};
  const prog = etapes(d);
  const r = p.reseaux || {};
  const contacts = [
    r.telephone && `☎ ${r.telephone}`, r.whatsapp && `WhatsApp ${r.whatsapp}`,
    r.siteWeb && r.siteWeb.replace(/^https?:\/\//, ""),
    r.facebook && `Facebook : ${r.facebook.replace(/^https?:\/\/(www\.)?/, "")}`,
    r.linkedin && `LinkedIn : ${r.linkedin.replace(/^https?:\/\/(www\.)?/, "")}`,
    r.instagram && `Instagram : ${r.instagram.replace(/^https?:\/\/(www\.)?/, "")}`,
  ].filter(Boolean);

  async function telechargerVisuel() {
    const blob = await versBlob(await dessinerVisuel(p, url));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${slug}-visuel.jpg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const infos = [
    ["Dates", periodeFormation(d)],
    ["Horaires", d.horaires],
    ["Format", d.modalite ? MODALITES[d.modalite] : null],
    ["Lieu", d.modalite === "EN_LIGNE" ? null : d.lieu],
    ["Tarif", prixTexte(p)],
    ["Places", p.capacite ? `${p.capacite} places` : null],
    ["Clôture des inscriptions", p.fermeture ? fmtDateHeure(p.fermeture) : null],
  ].filter(([, v]) => v);

  return (
    <div className="brochure-fond" style={{ "--c": p.couleur || "#007396" }}>
      <div className="brochure-outils no-print">
        <button onClick={() => window.print()}>Imprimer / Enregistrer en PDF</button>{" "}
        <button className="ghost" onClick={telechargerVisuel}>Télécharger le visuel réseaux sociaux</button>{" "}
        <a className="btn ghost" href={`/f/${org}/${slug}`}>Formulaire d'inscription</a>
      </div>

      <article className="brochure">
        <header className="b-tete">
          {p.logoUrl ? <img src={p.logoUrl} alt={p.organisation} /> : <strong>{p.organisation}</strong>}
          <span>Formation</span>
        </header>

        <section className="b-titre">
          <h1>{p.titre}</h1>
          {d.accroche && <p className="b-accroche">{d.accroche}</p>}
        </section>

        <section className="b-infos">
          {infos.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
        </section>

        <div className="b-corps">
          <div>
            {p.description && <section><h2>Présentation</h2><p className="details">{p.description}</p></section>}
            {prog.length > 0 && (
              <section><h2>Programme</h2><ol>{prog.map((e, i) => <li key={i}>{e}</li>)}</ol></section>
            )}
          </div>
          <aside>
            {d.publicCible && <section><h2>Public</h2><p className="details">{d.publicCible}</p></section>}
            {d.prerequis && <section><h2>Prérequis</h2><p className="details">{d.prerequis}</p></section>}
            {d.intervenants && <section><h2>Intervenants</h2><p className="details">{d.intervenants}</p></section>}
          </aside>
        </div>

        <footer className="b-pied">
          {qr && <img src={qr} alt="QR code vers le formulaire d'inscription" />}
          <div>
            <h2>Inscrivez-vous en ligne</h2>
            <p>Scannez le QR code ou rendez-vous sur</p>
            <p className="b-url">{url.replace(/^https?:\/\//, "")}</p>
            {!p.ouvert && <p className="b-ferme">{p.motifFermeture}</p>}
          </div>
          <div className="b-contacts">
            <b>{p.organisation}</b>
            {contacts.map((c) => <span key={c}>{c}</span>)}
          </div>
        </footer>
      </article>
    </div>
  );
}
