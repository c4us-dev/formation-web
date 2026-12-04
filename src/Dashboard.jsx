import { useEffect, useMemo, useRef, useState } from "react";
import { envoyerEmail, getInscriptions, supprimerInscriptions } from "./api";
import { PROFILS } from "./constants";
import Logo from "./Logo";

export default function Dashboard() {
  const [token, setToken] = useState(sessionStorage.getItem("adminToken") || "");
  const [input, setInput] = useState("");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const [selected, setSelected] = useState(new Set());
  const [composeOpen, setComposeOpen] = useState(false);
  const [sujet, setSujet] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [notice, setNotice] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [delToken, setDelToken] = useState("");
  const [delError, setDelError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const headerCheck = useRef(null);

  function logout() {
    sessionStorage.removeItem("adminToken");
    setRows(null);
    setToken("");
    setSelected(new Set());
  }

  async function load(t) {
    setError("");
    try {
      const data = await getInscriptions(t);
      setRows(data);
      setSelected((prev) => new Set(data.filter((r) => prev.has(r.id)).map((r) => r.id)));
      sessionStorage.setItem("adminToken", t);
      setToken(t);
    } catch (e) {
      setRows(null);
      sessionStorage.removeItem("adminToken");
      setToken("");
      setError(e.status === 401 ? "Jeton invalide." : e.message);
    }
  }

  useEffect(() => { if (token) load(token); }, []); // eslint-disable-line

  const stats = useMemo(() => {
    const byFormation = {};
    (rows || []).forEach((r) =>
      r.formations.forEach((f) => (byFormation[f] = (byFormation[f] || 0) + 1)));
    return byFormation;
  }, [rows]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows || [];
    return (rows || []).filter((r) =>
      [r.nom, r.prenom, r.email, r.organisation, r.fonction, ...r.formations]
        .filter(Boolean).some((v) => v.toLowerCase().includes(s)));
  }, [rows, q]);

  const allSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.id));
  const someSelected = filtered.some((r) => selected.has(r.id));

  useEffect(() => {
    if (headerCheck.current) headerCheck.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);

  function toggleOne(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  // Sélectionne (ou désélectionne) toutes les lignes actuellement affichées
  function toggleAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) filtered.forEach((r) => next.delete(r.id));
      else filtered.forEach((r) => next.add(r.id));
      return next;
    });
  }

  function exportCsv() {
    const source = selected.size > 0 ? (rows || []).filter((r) => selected.has(r.id)) : filtered;
    const head = ["Date", "Nom", "Prénom", "Email", "Téléphone", "Organisation", "Fonction", "Profil", "Formations"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = source.map((r) => [
      r.createdAt, r.nom, r.prenom, r.email, r.telephone, r.organisation, r.fonction,
      PROFILS[r.profil] || r.profil, r.formations.join(" | "),
    ].map(esc).join(","));
    const blob = new Blob(["\uFEFF" + [head.map(esc).join(","), ...lines].join("\n")],
      { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `inscriptions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function onSend(e) {
    e.preventDefault();
    setSendError("");
    if (!window.confirm(`Envoyer cet email à ${selected.size} personne(s) ?`)) return;
    setSending(true);
    try {
      const res = await envoyerEmail(token, { ids: [...selected], sujet, message });
      setNotice(res.message);
      setComposeOpen(false);
      setSujet("");
      setMessage("");
      setSelected(new Set());
    } catch (err) {
      if (err.status === 401) logout();
      else setSendError(err.message);
    } finally {
      setSending(false);
    }
  }

  function openDelete() {
    setDelToken("");
    setDelError("");
    setDeleteOpen(true);
  }

  function closeDelete() {
    if (deleting) return;
    setDeleteOpen(false);
    setDelToken("");
    setDelError("");
  }

  async function onDelete(e) {
    e.preventDefault();
    setDelError("");
    setDeleting(true);
    try {
      // Le jeton tapé dans la fenêtre est celui qui est vérifié, pas celui de la session
      const res = await supprimerInscriptions(delToken.trim(), [...selected]);
      setNotice(`${res.supprimes} inscription(s) supprimée(s).`);
      setDeleteOpen(false);
      setDelToken("");
      setSelected(new Set());
      await load(token);
    } catch (err) {
      setDelError(err.status === 401 ? "Jeton incorrect : suppression refusée." : err.message);
    } finally {
      setDeleting(false);
    }
  }

  if (!rows) {
    return (
      <main className="card narrow">
        <Logo />
        <h1>Administration</h1>
        <form onSubmit={(e) => { e.preventDefault(); load(input.trim()); }}>
          <label>Jeton d'accès
            <input type="password" value={input} onChange={(e) => setInput(e.target.value)} autoFocus />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit">Se connecter</button>
        </form>
      </main>
    );
  }

  const aSupprimer = (rows || []).filter((r) => selected.has(r.id));

  return (
    <main className="card wide">
      <header className="bar">
        <div className="brand">
          <Logo className="logo small" />
          <h1>Inscriptions</h1>
        </div>
        <div>
          <a className="btn" href="/admin/formations">Formations</a>{" "}
          <button onClick={() => load(token)}>Actualiser</button>{" "}
          <button onClick={exportCsv}>
            {selected.size > 0 ? `Exporter la sélection (${selected.size})` : "Exporter CSV"}
          </button>{" "}
          <button className="ghost" onClick={logout}>Déconnexion</button>
        </div>
      </header>

      <section className="stats">
        <div className="stat"><b>{rows.length}</b><span>inscrits</span></div>
        {Object.entries(stats).map(([f, n]) => (
          <div className="stat" key={f}><b>{n}</b><span>{f}</span></div>
        ))}
      </section>

      {notice && (
        <p className="notice" role="status">
          {notice} <button className="link" onClick={() => setNotice("")}>Fermer</button>
        </p>
      )}

      <input className="search" placeholder="Rechercher (nom, email, organisation…)"
             value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="selbar">
        <span>
          <b>{selected.size}</b> sélectionné(s) sur {rows.length}
          {q && ` · ${filtered.length} affiché(s)`}
        </span>
        <span>
          <button disabled={filtered.length === 0} onClick={toggleAll} className="ghost">
            {allSelected ? "Tout désélectionner" : `Tout sélectionner (${filtered.length})`}
          </button>{" "}
          <button disabled={selected.size === 0}
                  onClick={() => { setSendError(""); setComposeOpen(true); }}>
            Envoyer un email
          </button>{" "}
          <button className="danger" disabled={selected.size === 0} onClick={openDelete}>
            Supprimer{selected.size > 0 ? ` (${selected.size})` : ""}
          </button>
        </span>
      </div>

      {composeOpen && (
        <form className="compose" onSubmit={onSend}>
          <h2>Email à {selected.size} destinataire(s)</h2>
          <label>Objet
            <input required maxLength={200} value={sujet} onChange={(e) => setSujet(e.target.value)} />
          </label>
          <label>Message
            <textarea required rows={8} maxLength={5000} value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={"Bonjour {prenom},\n\n..."} />
          </label>
          <small className="muted">
            Texte brut. Utilisez {"{prenom}"} et {"{nom}"} pour personnaliser. Chaque personne reçoit son propre email.
          </small>
          {sendError && <p className="error" role="alert">{sendError}</p>}
          <div>
            <button type="submit" disabled={sending}>{sending ? "Envoi…" : "Envoyer"}</button>{" "}
            <button type="button" className="ghost" onClick={() => setComposeOpen(false)}>Annuler</button>
          </div>
        </form>
      )}

      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>
                <input ref={headerCheck} type="checkbox" checked={allSelected}
                       onChange={toggleAll} aria-label="Tout sélectionner" />
              </th>
              <th>Date</th><th>Nom</th><th>Email</th><th>Téléphone</th>
              <th>Organisation</th><th>Profil</th><th>Formations</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className={selected.has(r.id) ? "sel" : ""}>
                <td>
                  <input type="checkbox" checked={selected.has(r.id)}
                         onChange={() => toggleOne(r.id)} aria-label={`Sélectionner ${r.prenom} ${r.nom}`} />
                </td>
                <td>{new Date(r.createdAt).toLocaleString("fr-FR")}</td>
                <td>{r.prenom} {r.nom}</td>
                <td>{r.email}</td>
                <td>{r.telephone}</td>
                <td>{r.organisation}</td>
                <td>{PROFILS[r.profil] || r.profil}</td>
                <td>{r.formations.join(", ")}</td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={8}>Aucun résultat.</td></tr>}
          </tbody>
        </table>
      </div>

      {deleteOpen && (
        <div className="backdrop" onClick={closeDelete}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={onDelete}
                role="dialog" aria-modal="true" aria-labelledby="del-title">
            <h2 id="del-title">Supprimer {aSupprimer.length} inscription(s) ?</h2>
            <p className="warn">Cette action est définitive : les données seront effacées de la base.</p>
            <ul className="dellist">
              {aSupprimer.slice(0, 5).map((r) => (
                <li key={r.id}>{r.prenom} {r.nom} · {r.email}</li>
              ))}
              {aSupprimer.length > 5 && <li>… et {aSupprimer.length - 5} autre(s)</li>}
            </ul>
            <label>Saisissez le jeton d'accès pour confirmer
              <input type="password" value={delToken} autoFocus autoComplete="off"
                     onChange={(e) => setDelToken(e.target.value)} />
            </label>
            {delError && <p className="error" role="alert">{delError}</p>}
            <div>
              <button type="submit" className="danger" disabled={deleting || !delToken.trim()}>
                {deleting ? "Suppression…" : "Supprimer définitivement"}
              </button>{" "}
              <button type="button" className="ghost" onClick={closeDelete} disabled={deleting}>
                Annuler
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}