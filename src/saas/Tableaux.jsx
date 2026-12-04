import {
  CLASSE_RETRAIT, MOYENS_RETRAIT, STATUTS_FORMULAIRE, STATUTS_RETRAIT, fmtDateHeure, montant,
} from "./util";

/** Chiffres clés d'une organisation : volume, commission, encaissé, solde. */
export function CartesFinances({ f, action }) {
  const d = f.devise;
  return (
    <div className="stats">
      <div className="stat"><b>{f.inscriptions}</b><span>Inscriptions</span></div>
      <div className="stat"><b>{montant(f.montantInscriptions, d)}</b><span>Montant des inscriptions</span></div>
      <div className="stat"><b>{montant(f.montantPaye, d)}</b><span>Encaissé ({f.payees} payée{f.payees > 1 ? "s" : ""})</span></div>
      <div className="stat"><b>{montant(f.commissionPayee, d)}</b><span>Frais de service C4US</span></div>
      <div className="stat"><b>{montant(f.retire, d)}</b><span>Déjà reversé</span></div>
      {Number(f.enCours) > 0 && <div className="stat"><b>{montant(f.enCours, d)}</b><span>Retrait en cours</span></div>}
      <div className="stat solde">
        <b>{montant(f.disponible, d)}</b><span>Solde disponible</span>
        {action}
      </div>
    </div>
  );
}

/** Formulaires avec leurs totaux (inscriptions non annulées, depuis l'origine). */
export function TableFormulaires({ formulaires, orgSlug, titre, actions }) {
  if (formulaires.length === 0) return null;
  return (
    <div className="scroll">
      <table className="saas">
        <thead>
          <tr>
            <th>Formulaire</th><th>Statut</th><th>Prix</th><th>Inscriptions</th>
            <th>Montant</th><th>Encaissé</th><th>Frais C4US</th><th></th>
          </tr>
        </thead>
        <tbody>
          {formulaires.map((f) => {
            const payant = Number(f.prix) > 0;
            return (
              <tr key={f.id}>
                <td>
                  {titre(f)}<br />
                  <small className="muted">/f/{orgSlug}/{f.slug}</small>
                </td>
                <td><span className={`badge ${f.statut.toLowerCase()}`}>{STATUTS_FORMULAIRE[f.statut]}</span></td>
                <td>{payant ? montant(f.prix, f.devise) : "Gratuit"}</td>
                <td>{f.inscriptions}{f.capacite ? ` / ${f.capacite}` : ""}</td>
                <td>{payant ? montant(f.montant, f.devise) : "—"}</td>
                <td>{payant ? <>{montant(f.montantPaye, f.devise)} <small className="muted">({f.payees})</small></> : "—"}</td>
                <td>{montant(f.commission, f.devise)}</td>
                <td className="actions">{actions(f)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Historique des demandes de retrait. */
export function TableRetraits({ retraits, organisation = false, actions }) {
  if (retraits.length === 0) return <p className="muted">Aucune demande de retrait.</p>;
  return (
    <div className="scroll">
      <table className="saas">
        <thead>
          <tr>
            <th>Date</th>{organisation && <th>Organisation</th>}<th>Montant</th><th>Vers</th>
            <th>Statut</th><th>Détail</th>{actions && <th></th>}
          </tr>
        </thead>
        <tbody>
          {retraits.map((r) => (
            <tr key={r.id}>
              <td>{fmtDateHeure(r.createdAt)}</td>
              {organisation && <td><b>{r.organisation}</b></td>}
              <td><b>{montant(r.montant, r.devise)}</b></td>
              <td>{MOYENS_RETRAIT[r.moyen]} · {r.numero}<br /><small className="muted">{r.titulaire}</small></td>
              <td><span className={`badge ${CLASSE_RETRAIT[r.statut]}`}>{STATUTS_RETRAIT[r.statut]}</span></td>
              <td className="wrap">
                {r.statut === "PAYE" && <small>Payé le {fmtDateHeure(r.traiteLe)}{r.reference ? ` · réf. ${r.reference}` : ""}</small>}
                {r.statut === "REFUSE" && <small>Motif : {r.motif}</small>}
                {r.statut === "DEMANDE" && <small className="muted">Demandé par {r.demandePar}</small>}
              </td>
              {actions && <td className="actions">{actions(r)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
