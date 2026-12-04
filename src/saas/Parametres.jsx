import { useEffect, useRef, useState } from "react";
import { envoyerLogo, modifierOrganisation, session, supprimerLogo } from "./api";
import { problemeImage } from "./util";

const RESEAUX = [
  ["facebook", "Page Facebook", "text", "facebook.com/votre-page"],
  ["instagram", "Instagram", "text", "instagram.com/votre-compte"],
  ["linkedin", "LinkedIn", "text", "linkedin.com/company/…"],
  ["siteWeb", "Site web", "text", "www.exemple.com"],
  ["whatsapp", "WhatsApp", "tel", "+226 70 00 00 00"],
  ["telephone", "Téléphone", "tel", "+226 25 00 00 00"],
];

/** Identité de l'organisation : nom, couleur, email de contact, logo. */
export default function Parametres({ org, setOrg }) {
  const [form, setForm] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [notice, setNotice] = useState("");
  const fichier = useRef(null);

  useEffect(() => {
    if (org && !form) {
      setForm({
        nom: org.nom, couleur: org.couleur || "#007396", emailContact: org.emailContact || "",
        reseaux: Object.fromEntries(RESEAUX.map(([k]) => [k, org.reseaux?.[k] || ""])),
      });
    }
  }, [org]); // eslint-disable-line

  if (!form) return <main className="card"><p className="muted">Chargement…</p></main>;

  // Garde la session à jour (nom/logo affichés dès le prochain chargement)
  const appliquer = (o) => {
    setOrg(o);
    const s = session.get();
    if (s) session.set({ ...s, organisation: o });
  };

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setNotice(""); };

  async function enregistrer(e) {
    e.preventDefault();
    setErreur(""); setNotice(""); setEnvoi(true);
    try {
      appliquer(await modifierOrganisation({
        nom: form.nom.trim(), couleur: form.couleur, emailContact: form.emailContact.trim() || null,
        reseaux: Object.fromEntries(RESEAUX.map(([k]) => [k, form.reseaux[k].trim() || null])),
      }));
      setNotice("Modifications enregistrées.");
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  }

  async function onLogo(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErreur(""); setNotice("");
    const probleme = problemeImage(f);
    if (probleme) { setErreur(probleme); return; }
    setEnvoi(true);
    try {
      appliquer(await envoyerLogo(f));
      setNotice("Logo mis à jour.");
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  }

  async function retirerLogo() {
    if (!window.confirm("Retirer le logo ? Le nom de l'organisation sera affiché à la place.")) return;
    try {
      appliquer(await supprimerLogo());
      setNotice("Logo retiré.");
    } catch (err) {
      setErreur(err.message);
    }
  }

  return (
    <main className="card">
      <h1>Mon organisation</h1>
      {notice && <p className="notice" role="status">{notice}</p>}
      {erreur && <p className="error" role="alert">{erreur}</p>}

      <section className="compose">
        <h2>Logo</h2>
        <p className="muted small">Affiché sur vos formulaires et dans les emails de confirmation. PNG ou JPEG, 2 Mo maximum.</p>
        <div className="logo-zone">
          {org.logoUrl
            ? <img src={org.logoUrl} alt={org.nom} className="logo" />
            : <div className="logo-vide" style={{ background: form.couleur }}>{org.nom}</div>}
          <div>
            <input ref={fichier} type="file" accept="image/png,image/jpeg" hidden onChange={onLogo} />
            <button type="button" disabled={envoi} onClick={() => fichier.current.click()}>
              {org.logoUrl ? "Changer le logo" : "Ajouter un logo"}
            </button>{" "}
            {org.logoUrl && <button type="button" className="ghost" onClick={retirerLogo}>Retirer</button>}
          </div>
        </div>
      </section>

      <form className="compose" onSubmit={enregistrer}>
        <h2>Informations</h2>
        <label>Nom affiché *
          <input required maxLength={120} value={form.nom} onChange={set("nom")} />
        </label>
        <div className="grid">
          <label>Couleur principale
            <span className="couleur">
              <input type="color" value={form.couleur} onChange={set("couleur")} />
              <code>{form.couleur}</code>
            </span>
          </label>
          <label>Email de contact (réponses des inscrits)
            <input type="email" maxLength={200} value={form.emailContact} onChange={set("emailContact")} />
          </label>
        </div>
        <h2 className="sous-titre">Réseaux sociaux et contact</h2>
        <p className="muted small">Affichés sur vos formulaires et vos brochures, et proposés au moment de partager une formation.</p>
        <div className="grid">
          {RESEAUX.map(([k, libelle, type, exemple]) => (
            <label key={k}>{libelle}
              <input type={type} maxLength={300} placeholder={exemple} value={form.reseaux[k]}
                     onChange={(e) => { setForm({ ...form, reseaux: { ...form.reseaux, [k]: e.target.value } }); setNotice(""); }} />
            </label>
          ))}
        </div>
        <p className="muted small">Adresse de vos formulaires : {window.location.origin}/f/<b>{org.slug}</b>/…</p>
        <button type="submit" disabled={envoi}>{envoi ? "Enregistrement…" : "Enregistrer"}</button>
      </form>
    </main>
  );
}
