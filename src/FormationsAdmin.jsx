import { useEffect, useState } from "react";
import {
  changerActifFormation, creerFormation, getFormationsAdmin, modifierFormation,
} from "./api";
import { periode, prix } from "./format";
import Logo from "./Logo";

const EMPTY = {
  titre: "", description: "", details: "", dateDebut: "", dateFin: "",
  lieu: "", cout: "", devise: "FCFA", lien: "", actif: true,
};

const fromRow = (r) => ({
  titre: r.titre, description: r.description || "", details: r.details || "",
  dateDebut: r.dateDebut || "", dateFin: r.dateFin || "", lieu: r.lieu || "",
  cout: r.cout ?? "", devise: r.devise || "FCFA", lien: r.lien || "", actif: r.actif,
});

const toPayload = (f) => ({
  titre: f.titre.trim(),
  description: f.description.trim() || null,
  details: f.details.trim() || null,
  dateDebut: f.dateDebut || null,
  dateFin: f.dateFin || null,
  lieu: f.lieu.trim() || null,
  cout: f.cout === "" ? null : Number(f.cout),
  devise: f.devise.trim() || null,
  lien: f.lien.trim() || null,
  actif: f.actif,
});

export default function FormationsAdmin() {
  const token = sessionStorage.getItem("adminToken");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | id
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Retourne true si la session a expiré (jeton refusé) et redirige vers la connexion
  function sessionExpiree(err) {
    if (err.status !== 401) return false;
    sessionStorage.removeItem("adminToken");
    window.location.href = "/admin";
    return true;
  }

  async function load() {
    try {
      setRows(await getFormationsAdmin(token));
      setError("");
    } catch (e) {
      if (!sessionExpiree(e)) setError(e.message);
    }
  }

  useEffect(() => {
    if (!token) { window.location.href = "/admin"; return; }
    load();
  }, []); // eslint-disable-line

  if (!token) return null;

  const set = (k) => (e) =>
    setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  function openNew() { setForm(EMPTY); setFormError(""); setEditing("new"); }
  function openEdit(r) { setForm(fromRow(r)); setFormError(""); setEditing(r.id); }

  async function onSave(e) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const payload = toPayload(form);
      if (editing === "new") await creerFormation(token, payload);
      else await modifierFormation(token, editing, payload);
      setNotice(editing === "new" ? "Formation créée." : "Formation mise à jour.");
      setEditing(null);
      await load();
    } catch (err) {
      if (!sessionExpiree(err)) setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(r) {
    const msg = r.actif
      ? `Désactiver « ${r.titre} » ? Elle disparaîtra du formulaire public. Les inscrits existants sont conservés.`
      : `Réactiver « ${r.titre} » ? Elle réapparaîtra sur le formulaire public.`;
    if (!window.confirm(msg)) return;
    try {
      await changerActifFormation(token, r.id, !r.actif);
      setNotice(r.actif ? "Formation désactivée." : "Formation réactivée.");
      await load();
    } catch (err) {
      if (!sessionExpiree(err)) setError(err.message);
    }
  }

  return (
    <main className="card wide">
      <header className="bar">
        <div className="brand">
          <Logo className="logo small" />
          <h1>Formations</h1>
        </div>
        <div>
          <a className="btn ghost" href="/admin">← Inscriptions</a>{" "}
          <button onClick={openNew}>Nouvelle formation</button>
        </div>
      </header>

      {notice && (
        <p className="notice" role="status">
          {notice} <button className="link" onClick={() => setNotice("")}>Fermer</button>
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      {editing !== null && (
        <form className="compose" onSubmit={onSave}>
          <h2>{editing === "new" ? "Nouvelle formation" : "Modifier la formation"}</h2>

          <label>Titre *
            <input required maxLength={150} value={form.titre} onChange={set("titre")} />
          </label>
          <label>Description courte (affichée sous le titre)
            <input maxLength={1000} value={form.description} onChange={set("description")} />
          </label>
          <label>Détails (programme, prérequis, public…)
            <textarea rows={5} maxLength={5000} value={form.details} onChange={set("details")} />
          </label>

          <div className="grid">
            <label>Date de début
              <input type="date" value={form.dateDebut} onChange={set("dateDebut")} />
            </label>
            <label>Date de fin
              <input type="date" value={form.dateFin} min={form.dateDebut || undefined}
                     onChange={set("dateFin")} />
            </label>
            <label>Lieu
              <input maxLength={200} value={form.lieu} onChange={set("lieu")} />
            </label>
            <label>Coût (vide ou 0 = gratuit)
              <input type="number" min="0" step="0.01" value={form.cout} onChange={set("cout")} />
            </label>
            <label>Devise
              <input maxLength={10} value={form.devise} onChange={set("devise")} />
            </label>
            <label>Lien de la session (envoyé par email aux inscrits)
              <input type="url" maxLength={500} placeholder="https://…" value={form.lien}
                     onChange={set("lien")} />
            </label>
          </div>

          <label className="choice">
            <input type="checkbox" checked={form.actif} onChange={set("actif")} />
            <span>Ouverte aux inscriptions (visible sur le formulaire public)</span>
          </label>

          {formError && <p className="error" role="alert">{formError}</p>}
          <div>
            <button type="submit" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</button>{" "}
            <button type="button" className="ghost" onClick={() => setEditing(null)}>Annuler</button>
          </div>
        </form>
      )}

      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Formation</th><th>Dates</th><th>Lieu</th><th>Coût</th>
              <th>Inscrits</th><th>Statut</th><th></th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).map((r) => (
              <tr key={r.id} className={r.actif ? "" : "inactive"}>
                <td><b>{r.titre}</b><br /><small className="muted">{r.code}</small></td>
                <td>{periode(r)}</td>
                <td>{r.lieu || "à définir"}</td>
                <td>{prix(r)}</td>
                <td>{r.nbInscrits}</td>
                <td>
                  <span className={`badge ${r.actif ? "on" : "off"}`}>
                    {r.actif ? "Ouverte" : "Désactivée"}
                  </span>
                </td>
                <td>
                  <button className="ghost" onClick={() => openEdit(r)}>Modifier</button>{" "}
                  <button className={r.actif ? "danger" : ""} onClick={() => toggle(r)}>
                    {r.actif ? "Désactiver" : "Réactiver"}
                  </button>
                </td>
              </tr>
            ))}
            {rows && rows.length === 0 && <tr><td colSpan={7}>Aucune formation.</td></tr>}
            {!rows && !error && <tr><td colSpan={7}>Chargement…</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}