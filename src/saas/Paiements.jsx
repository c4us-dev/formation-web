import { useEffect, useState } from "react";
import { annulerRetrait, demanderRetrait, mesFinances, mesRetraits } from "./api";
import { CartesFinances, TableRetraits } from "./Tableaux";
import { MOYENS_RETRAIT, montant } from "./util";

/** Solde de l'organisation et demandes de retrait : /app/paiements */
export default function Paiements({ org }) {
  const [finances, setFinances] = useState(null);
  const [retraits, setRetraits] = useState(null);
  const [erreur, setErreur] = useState("");
  const [notice, setNotice] = useState("");
  const [ouvert, setOuvert] = useState(false);

  const charger = () =>
    Promise.all([mesFinances(), mesRetraits()])
      .then(([f, r]) => { setFinances(f); setRetraits(r); })
      .catch((e) => setErreur(e.message));

  useEffect(() => { charger(); }, []);

  async function annuler(r) {
    if (!window.confirm(`Annuler la demande de ${montant(r.montant, r.devise)} ?`)) return;
    try {
      await annulerRetrait(r.id);
      setNotice("Demande annulée : la somme est de nouveau disponible.");
      charger();
    } catch (e) {
      setErreur(e.message);
    }
  }

  const disponible = Number(finances?.disponible || 0);
  const suspendue = org?.statut === "SUSPENDUE";

  return (
    <main className="card wide">
      <h1>Paiements</h1>
      <p className="muted">
        Les frais d'inscription sont encaissés par C4US. Une fois l'inscription payée, son montant
        (moins les frais de service) s'ajoute à votre solde, que vous pouvez retirer à tout moment.
      </p>
      {notice && <p className="notice" role="status">{notice}</p>}
      {erreur && <p className="error" role="alert">{erreur}</p>}

      {finances && (
        <CartesFinances f={finances} action={
          <button className="retirer" disabled={disponible <= 0 || suspendue} onClick={() => { setNotice(""); setOuvert(true); }}>
            Retirer la somme
          </button>
        } />
      )}
      {finances && disponible <= 0 && (
        <p className="muted small">
          Aucune somme à retirer pour l'instant : le solde se remplit à mesure que les inscriptions payantes sont réglées.
        </p>
      )}

      <h2 className="section">Historique des retraits</h2>
      {retraits && (
        <TableRetraits retraits={retraits}
                       actions={(r) => r.statut === "DEMANDE" && <button className="ghost mini" onClick={() => annuler(r)}>Annuler</button>} />
      )}

      {ouvert && finances && (
        <ModaleRetrait finances={finances} org={org} onFermer={() => setOuvert(false)}
                       onOk={(r) => { setOuvert(false); setNotice(`Demande de retrait de ${montant(r.montant, r.devise)} envoyée. Vous serez payé après vérification par C4US.`); charger(); }} />
      )}
    </main>
  );
}

function ModaleRetrait({ finances, org, onFermer, onOk }) {
  const [form, setForm] = useState({
    montant: String(finances.disponible), moyen: "ORANGE_MONEY", numero: "", titulaire: org?.nom || "",
  });
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function envoyer(e) {
    e.preventDefault();
    setErreur("");
    setEnvoi(true);
    try {
      onOk(await demanderRetrait({ ...form, montant: Number(form.montant) }));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="backdrop" onClick={onFermer}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={envoyer} role="dialog" aria-modal="true">
        <h2 className="neutre">Retirer la somme</h2>
        <p className="muted small">Solde disponible : <b>{montant(finances.disponible, finances.devise)}</b></p>
        <label>Montant ({finances.devise}) *
          <input type="number" required min="1" max={finances.disponible} step="any" value={form.montant} onChange={set("montant")} />
        </label>
        <label>Recevoir par *
          <select value={form.moyen} onChange={set("moyen")}>
            {Object.entries(MOYENS_RETRAIT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>{form.moyen === "VIREMENT" ? "IBAN / numéro de compte *" : "Numéro de téléphone *"}
          <input required maxLength={100} value={form.numero} onChange={set("numero")} />
        </label>
        <label>Titulaire du compte *
          <input required maxLength={120} value={form.titulaire} onChange={set("titulaire")} />
        </label>
        {erreur && <p className="error" role="alert">{erreur}</p>}
        <button type="submit" disabled={envoi}>{envoi ? "Envoi…" : "Demander le retrait"}</button>{" "}
        <button type="button" className="ghost" onClick={onFermer}>Annuler</button>
      </form>
    </div>
  );
}
