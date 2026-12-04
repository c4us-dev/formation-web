import { useEffect, useState } from "react";
import { changerStatutInscription, exporterInscriptions, listerInscriptions, lireFormulaire } from "./api";
import { Link } from "./router";
import { STATUTS_INSCRIPTION, fmtDateHeure, lisible, montant } from "./util";

const TAILLE = 50;

/** Liste des inscriptions d'un formulaire, avec changement de statut et export CSV. */
export default function Inscriptions({ id }) {
  const [f, setF] = useState(null);
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");
  const [detail, setDetail] = useState(null);

  useEffect(() => { lireFormulaire(id).then(setF).catch((e) => setErreur(e.message)); }, [id]);
  useEffect(() => {
    listerInscriptions(id, page, TAILLE).then(setData).catch((e) => setErreur(e.message));
  }, [id, page]);

  async function changer(s, statut) {
    if (statut === "ANNULEE" && !window.confirm("Annuler cette inscription ? Elle libère une place et n'est plus comptée.")) return;
    try {
      const maj = await changerStatutInscription(s.id, statut);
      setData((d) => ({ ...d, content: d.content.map((x) => (x.id === s.id ? maj : x)) }));
      if (detail?.id === s.id) setDetail(maj);
    } catch (e) {
      setErreur(e.message);
    }
  }

  async function exporter() {
    try {
      const blob = await exporterInscriptions(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `inscriptions-${f?.slug || id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErreur(e.message);
    }
  }

  // Colonnes du tableau : les 4 premiers champs (hors cases à cocher), le reste est dans le détail
  const colonnes = (f?.champs || []).filter((c) => c.type !== "CASE_A_COCHER").slice(0, 4);
  const payant = Number(f?.prix) > 0;

  return (
    <main className="card wide">
      <div className="bar">
        <div>
          <Link to={`/app/formulaires/${id}`} className="muted">← {f?.titre || "Formulaire"}</Link>
          <h1>Inscriptions {data && <span className="muted">({data.totalElements})</span>}</h1>
        </div>
        <button className="ghost" onClick={exporter} disabled={!data?.totalElements}>Exporter (Excel / CSV)</button>
      </div>

      {erreur && <p className="error" role="alert">{erreur}</p>}

      {data && data.totalElements === 0 && (
        <p className="muted vide">Aucune inscription pour le moment. Partagez le lien public du formulaire pour en recevoir.</p>
      )}

      {data && data.totalElements > 0 && (
        <div className="scroll">
          <table className="saas">
            <thead>
              <tr>
                <th>Date</th>
                {colonnes.map((c) => <th key={c.cle}>{c.libelle}</th>)}
                {payant && <th>Montant</th>}
                {payant && <th>Paiement</th>}
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.content.map((s) => (
                <tr key={s.id} className={s.statut === "ANNULEE" ? "inactive" : ""}>
                  <td>{fmtDateHeure(s.createdAt)}</td>
                  {colonnes.map((c) => <td key={c.cle}>{lisible(s.donnees[c.cle])}</td>)}
                  {payant && <td>{montant(s.montant, s.devise)}</td>}
                  {payant && <td>{s.payeLe ? <span className="badge publie">Payée</span> : <span className="badge brouillon">Non payée</span>}</td>}
                  <td>
                    <select className="compact" value={s.statut} onChange={(e) => changer(s, e.target.value)}>
                      {Object.entries(STATUTS_INSCRIPTION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                  <td><button className="link" onClick={() => setDetail(s)}>Détail</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.totalPages > 1 && (
        <div className="pager">
          <button className="ghost" disabled={data.first} onClick={() => setPage((p) => p - 1)}>← Précédent</button>
          <span className="muted">Page {data.number + 1} / {data.totalPages}</span>
          <button className="ghost" disabled={data.last} onClick={() => setPage((p) => p + 1)}>Suivant →</button>
        </div>
      )}
      {!data && !erreur && <p className="muted">Chargement…</p>}

      {detail && (
        <div className="backdrop" onClick={() => setDetail(null)}>
          <div className="modal large" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h2 className="neutre">Inscription du {fmtDateHeure(detail.createdAt)}</h2>
            <dl className="detail">
              {(f?.champs || []).map((c) => (
                <div key={c.cle}><dt>{c.libelle}</dt><dd>{lisible(detail.donnees[c.cle]) || "—"}</dd></div>
              ))}
              {Object.keys(detail.donnees).filter((k) => !f?.champs.some((c) => c.cle === k)).map((k) => (
                <div key={k}><dt>{k} <small className="muted">(ancien champ)</small></dt><dd>{lisible(detail.donnees[k])}</dd></div>
              ))}
              {payant && <div><dt>Montant</dt><dd>{montant(detail.montant, detail.devise)}</dd></div>}
              {payant && <div><dt>Paiement</dt><dd>{detail.payeLe ? `Payée le ${fmtDateHeure(detail.payeLe)}${detail.referencePaiement ? ` (réf. ${detail.referencePaiement})` : ""}` : "Non payée"}</dd></div>}
              <div><dt>Statut</dt><dd>{STATUTS_INSCRIPTION[detail.statut]}</dd></div>
            </dl>
            <button className="ghost" onClick={() => setDetail(null)}>Fermer</button>
          </div>
        </div>
      )}
    </main>
  );
}
