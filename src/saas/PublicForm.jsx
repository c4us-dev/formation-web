import { useEffect, useState } from "react";
import { lireFormulairePublic, soumettre } from "./api";
import Champ, { nettoyer, verifier } from "./Champ";
import { montant } from "./util";
import { MODALITES, etapes, periodeFormation } from "./visuel";

/** Formulaire d'inscription public : /f/{organisation}/{formulaire}. */
export default function PublicForm({ org, slug }) {
  const [f, setF] = useState(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [valeurs, setValeurs] = useState({});
  const [piege, setPiege] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    lireFormulairePublic(org, slug)
      .then((data) => {
        setF(data);
        document.title = `${data.titre} · ${data.organisation}`;
      })
      .catch((e) => (e.status === 404 ? setIntrouvable(true) : setErreur(e.message)));
  }, [org, slug]);

  if (introuvable) {
    return (
      <main className="card">
        <h1>Formulaire introuvable</h1>
        <p className="muted">Ce lien n'existe pas ou n'est plus disponible. Vérifiez l'adresse auprès de l'organisateur.</p>
      </main>
    );
  }
  if (!f) {
    return <main className="card"><p className="muted">{erreur || "Chargement…"}</p></main>;
  }

  const theme = { "--blue": f.couleur || undefined };
  const entete = (
    <header className="public-head">
      {f.logoUrl
        ? <img src={f.logoUrl} alt={f.organisation} className="logo" />
        : <p className="org-nom">{f.organisation}</p>}
    </header>
  );

  if (confirmation) {
    return (
      <main className="card" style={theme}>
        {entete}
        <h1>Merci !</h1>
        <p className="details">{confirmation}</p>
      </main>
    );
  }

  async function onSubmit(e) {
    e.preventDefault();
    setErreur("");
    if (piege) { setConfirmation("Votre inscription a bien été enregistrée."); return; } // robot
    const probleme = verifier(f.champs, valeurs);
    if (probleme) { setErreur(probleme); return; }
    setEnvoi(true);
    try {
      const res = await soumettre(org, slug, nettoyer(f.champs, valeurs));
      setConfirmation(res.message);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  }

  const payant = Number(f.prix) > 0;

  return (
    <main className="card" style={theme}>
      {entete}
      <h1>{f.titre}</h1>
      {f.details?.accroche && <p className="accroche-public">{f.details.accroche}</p>}
      {f.description && <p className="muted details">{f.description}</p>}
      <DetailsFormation d={f.details} />
      {payant && (
        <p className="prix">Frais d'inscription : <b>{montant(f.prix, f.devise)}</b></p>
      )}
      <p className="small"><a href={`/f/${org}/${slug}/brochure`}>Voir la brochure de la formation</a></p>

      {!f.ouvert ? (
        <p className="notice ferme" role="status">{f.motifFermeture}</p>
      ) : (
        <form onSubmit={onSubmit}>
          {f.champs.map((c) => (
            <Champ key={c.cle} champ={c} valeur={valeurs[c.cle]}
                   onChange={(v) => setValeurs((s) => ({ ...s, [c.cle]: v }))} />
          ))}

          {/* Champ piège anti-robots, invisible pour les humains */}
          <input name="website" tabIndex={-1} autoComplete="off" value={piege}
                 onChange={(e) => setPiege(e.target.value)} className="hp" aria-hidden="true" />

          {erreur && <p className="error" role="alert">{erreur}</p>}
          <button type="submit" disabled={envoi}>{envoi ? "Envoi…" : "Envoyer mon inscription"}</button>
        </form>
      )}
      <LiensReseaux r={f.reseaux} />
      <p className="propulse">Formulaire propulsé par C4US</p>
    </main>
  );
}

function DetailsFormation({ d }) {
  if (!d) return null;
  const prog = etapes(d);
  const infos = [
    ["Dates", periodeFormation(d)], ["Horaires", d.horaires],
    ["Format", d.modalite ? MODALITES[d.modalite] : null], ["Lieu", d.modalite === "EN_LIGNE" ? null : d.lieu],
  ].filter(([, v]) => v);
  return (
    <section className="details-formation">
      {infos.length > 0 && <dl>{infos.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {(prog.length > 0 || d.publicCible || d.prerequis || d.intervenants) && (
        <details>
          <summary>Programme et informations</summary>
          {prog.length > 0 && <ol>{prog.map((e, i) => <li key={i}>{e}</li>)}</ol>}
          {d.publicCible && <p><b>Public : </b>{d.publicCible}</p>}
          {d.prerequis && <p><b>Prérequis : </b>{d.prerequis}</p>}
          {d.intervenants && <p><b>Intervenants : </b>{d.intervenants}</p>}
        </details>
      )}
    </section>
  );
}

function LiensReseaux({ r }) {
  if (!r) return null;
  const liens = [["Site web", r.siteWeb], ["Facebook", r.facebook], ["Instagram", r.instagram], ["LinkedIn", r.linkedin],
    ["WhatsApp", r.whatsapp && `https://wa.me/${r.whatsapp.replace(/[^0-9]/g, "")}`]].filter(([, u]) => u);
  if (liens.length === 0 && !r.telephone) return null;
  return (
    <p className="reseaux-org small">
      {liens.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noreferrer">{n}</a>)}
      {r.telephone && <span>☎ {r.telephone}</span>}
    </p>
  );
}
