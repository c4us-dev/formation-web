import { useEffect, useState } from "react";
import { getFormations, inscrire } from "./api";
import { PROFILS } from "./constants";
import { periode, prix } from "./format";
import Logo from "./Logo";

const EMPTY = {
  nom: "", prenom: "", email: "", telephone: "",
  organisation: "", fonction: "", profil: "", website: "", consent: false,
};

export default function InscriptionForm() {
  const [formations, setFormations] = useState([]);
  const [selected, setSelected] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    getFormations().then(setFormations).catch((e) => setError(e.message));
  }, []);

  const set = (k) => (e) =>
    setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const toggle = (code) =>
    setSelected((s) => (s.includes(code) ? s.filter((c) => c !== code) : [...s, code]));

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    if (form.website) { setDone(true); return; } // champ piège : on ignore les robots
    if (selected.length === 0) { setError("Choisissez au moins une formation."); return; }
    setLoading(true);
    try {
      const { website, consent, ...payload } = form;
      await inscrire({ ...payload, formations: selected });
      setDone(true);
    } catch (err) {
      setError(err.status === 409 ? "Cette adresse email est déjà inscrite." : err.message);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <main className="card">
        <Logo />
        <h1>Merci pour votre inscription !</h1>
        <p>Un email de confirmation vous a été envoyé (pensez à vérifier vos spams).
           Les informations non encore définies vous seront communiquées par email.</p>
      </main>
    );
  }

  return (
    <main className="card">
      <Logo />
      <h1>Formation CommCare</h1>
      <p className="muted">Renforcez vos compétences en collecte de données. Inscription aux étapes de votre choix.</p>

      <form onSubmit={onSubmit}>
        <fieldset>
          <legend>Formations *</legend>
          {formations.length === 0 && !error && (
            <p className="muted">Aucune formation n'est ouverte aux inscriptions pour le moment.</p>
          )}
          {formations.map((f) => (
            <label key={f.code} className="choice">
              <input type="checkbox" checked={selected.includes(f.code)} onChange={() => toggle(f.code)} />
              <span>
                <strong>{f.titre}</strong>
                {f.description && <small>{f.description}</small>}
                <small>Dates : {periode(f)} · Lieu : {f.lieu || "à définir"} · Coût : {prix(f)}</small>
                {f.details && <small className="details">{f.details}</small>}
              </span>
            </label>
          ))}
        </fieldset>

        <div className="grid">
          <label>Nom *<input required maxLength={100} value={form.nom} onChange={set("nom")} /></label>
          <label>Prénom *<input required maxLength={100} value={form.prenom} onChange={set("prenom")} /></label>
          <label>Email *<input required type="email" maxLength={150} value={form.email} onChange={set("email")} /></label>
          <label>Téléphone<input type="tel" maxLength={30} value={form.telephone} onChange={set("telephone")} /></label>
          <label>Organisation<input maxLength={150} value={form.organisation} onChange={set("organisation")} /></label>
          <label>Fonction<input maxLength={150} value={form.fonction} onChange={set("fonction")} /></label>
        </div>

        <label>Profil *
          <select required value={form.profil} onChange={set("profil")}>
            <option value="">Sélectionnez…</option>
            {Object.entries(PROFILS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>

        {/* Champ piège anti-robots, invisible pour les humains */}
        <input name="website" tabIndex={-1} autoComplete="off" value={form.website}
               onChange={set("website")} className="hp" aria-hidden="true" />

        <label className="choice">
          <input type="checkbox" required checked={form.consent} onChange={set("consent")} />
          <span>J'accepte que mes données soient utilisées pour gérer mon inscription et me contacter au sujet de la formation. *</span>
        </label>

        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={loading || formations.length === 0}>{loading ? "Envoi…" : "Je m'inscris"}</button>
      </form>
    </main>
  );
}