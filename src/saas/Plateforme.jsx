import { useEffect, useState } from "react";
import {
  changerCommissionOrganisation, changerStatutOrganisation, deconnecter, detailOrganisation,
  formulaireOrganisation, inscriptionsOrganisation, lireParametres, listerOrganisations, listerRetraits,
  marquerPaiement, modifierParametres, session, statsPlateforme, traiterRetrait,
} from "./api";
import { Link, Redirect } from "./router";
import { CartesFinances, TableFormulaires, TableRetraits } from "./Tableaux";
import {
  STATUTS_INSCRIPTION, aujourdhui, debutMois, fmtDateHeure, fmtJour, lisible, montant,
} from "./util";
import Logo from "../Logo";

/** Espace d'administration générale de la plateforme (super-admin) : /plateforme/... */
export default function Plateforme({ path }) {
  const s = session.get();
  const [aTraiter, setATraiter] = useState(0);

  useEffect(() => {
    if (s?.role === "SUPER_ADMIN") listerRetraits("DEMANDE").then((l) => setATraiter(l.length)).catch(() => {});
  }, [path]); // eslint-disable-line

  if (!s) return <Redirect to="/app/connexion" />;
  if (s.role !== "SUPER_ADMIN") {
    return (
      <main className="card narrow">
        <Logo />
        <h1>Accès réservé</h1>
        <p className="muted">
          Cet espace est réservé à l'administrateur de la plateforme. Vous êtes connecté en tant
          qu'organisateur ({s.email}).
        </p>
        <button onClick={deconnecter}>Se connecter avec un autre compte</button>{" "}
        <a className="btn ghost" href="/app">Mon espace</a>
      </main>
    );
  }

  const mForm = path.match(/^\/plateforme\/organisations\/([^/]+)\/formulaires\/([^/]+)\/?$/);
  const mOrg = path.match(/^\/plateforme\/organisations\/([^/]+)\/?$/);
  let page;
  if (mForm) page = <InscriptionsFormulaire orgId={mForm[1]} id={mForm[2]} key={path} />;
  else if (mOrg) page = <FicheOrganisation id={mOrg[1]} key={path} onRetrait={() => setATraiter((n) => Math.max(0, n - 1))} />;
  else if (path.startsWith("/plateforme/organisations")) page = <Organisations />;
  else if (path.startsWith("/plateforme/retraits")) page = <Retraits onChange={setATraiter} />;
  else page = <VueEnsemble />;

  const on = (p, exact) => ((exact ? path === p : path.startsWith(p)) ? "on" : "");

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand"><Logo className="logo small" /><strong>Administration plateforme</strong></div>
        <nav>
          <Link to="/plateforme" className={on("/plateforme", true)}>Vue d'ensemble</Link>
          <Link to="/plateforme/organisations" className={on("/plateforme/organisations")}>Organisations</Link>
          <Link to="/plateforme/retraits" className={on("/plateforme/retraits")}>
            Retraits {aTraiter > 0 && <span className="pastille">{aTraiter}</span>}
          </Link>
        </nav>
        <div className="who">
          <span className="muted">{s.email}</span>
          <button className="ghost" onClick={deconnecter}>Déconnexion</button>
        </div>
      </header>
      {page}
    </div>
  );
}

// ====================================================================== vue d'ensemble

function VueEnsemble() {
  const [params, setParams] = useState(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => { lireParametres().then(setParams).catch((e) => setErreur(e.message)); }, []);
  return (
    <>
      {erreur && <main className="card wide"><p className="error" role="alert">{erreur}</p></main>}
      <Statistiques devise={params?.devise || "XOF"} />
      {params && <Commission params={params} setParams={setParams} />}
    </>
  );
}

function Statistiques({ devise }) {
  const [du, setDu] = useState(debutMois());
  const [au, setAu] = useState(aujourdhui());
  const [stats, setStats] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    if (!du || !au) return;
    statsPlateforme(du, au).then((s) => { setStats(s); setErreur(""); }).catch((e) => setErreur(e.message));
  }, [du, au]);

  const d = stats?.devise || devise;
  return (
    <main className="card wide">
      <div className="bar">
        <h1>Statistiques</h1>
        <div className="periode">
          <label>Du <input type="date" value={du} max={au} onChange={(e) => setDu(e.target.value)} /></label>
          <label>au <input type="date" value={au} min={du} onChange={(e) => setAu(e.target.value)} /></label>
        </div>
      </div>
      {erreur && <p className="error" role="alert">{erreur}</p>}
      {stats && (
        <>
          <div className="stats">
            <div className="stat"><b>{stats.organisations}</b><span>Organisations (total)</span></div>
            <div className="stat"><b>{stats.inscriptions}</b><span>Inscriptions sur la période</span></div>
            <div className="stat"><b>{montant(stats.montant, d)}</b><span>Volume des inscriptions</span></div>
            <div className="stat accent"><b>{montant(stats.commission, d)}</b><span>Commissions</span></div>
          </div>
          {stats.parOrganisation.length > 0 ? (
            <div className="scroll">
              <table className="saas">
                <thead><tr><th>Organisation</th><th>Inscriptions</th><th>Volume</th><th>Commission</th></tr></thead>
                <tbody>
                  {stats.parOrganisation.map((l) => (
                    <tr key={l.organisationId}>
                      <td><Link to={`/plateforme/organisations/${l.organisationId}`}><b>{l.nom}</b></Link> <small className="muted">/{l.slug}</small></td>
                      <td>{l.inscriptions}</td>
                      <td>{montant(l.montant, d)}</td>
                      <td>{montant(l.commission, d)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted">Aucune inscription sur la période.</p>}
        </>
      )}
    </main>
  );
}

function Commission({ params, setParams }) {
  const [form, setForm] = useState({
    commissionFixe: String(params.commissionFixe), commissionPourcentage: String(params.commissionPourcentage),
    devise: params.devise,
  });
  const [envoi, setEnvoi] = useState(false);
  const [msg, setMsg] = useState({ ok: "", ko: "" });
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setMsg({ ok: "", ko: "" }); };

  async function enregistrer(e) {
    e.preventDefault();
    setEnvoi(true);
    try {
      setParams(await modifierParametres({
        commissionFixe: Number(form.commissionFixe || 0),
        commissionPourcentage: Number(form.commissionPourcentage || 0),
        devise: form.devise,
      }));
      setMsg({ ok: "Commission mise à jour. Elle s'applique aux nouvelles inscriptions.", ko: "" });
    } catch (err) {
      setMsg({ ok: "", ko: err.message });
    } finally {
      setEnvoi(false);
    }
  }

  const exemple = 10000;
  const com = Number(form.commissionFixe || 0) + (exemple * Number(form.commissionPourcentage || 0)) / 100;

  return (
    <main className="card wide">
      <h1>Commission par défaut</h1>
      <p className="muted">Prélevée sur chaque inscription. Une organisation peut avoir une commission personnalisée (depuis sa fiche).</p>
      <form onSubmit={enregistrer}>
        <div className="grid trois">
          <label>Montant fixe par inscription
            <input type="number" min="0" step="any" value={form.commissionFixe} onChange={set("commissionFixe")} />
          </label>
          <label>Pourcentage du prix (%)
            <input type="number" min="0" max="100" step="any" value={form.commissionPourcentage} onChange={set("commissionPourcentage")} />
          </label>
          <label>Devise
            <input required maxLength={10} value={form.devise} onChange={set("devise")} />
          </label>
        </div>
        <p className="muted small">
          Exemple : pour une inscription à {montant(exemple, form.devise)}, la commission est de <b>{montant(com, form.devise)}</b>.
          Une inscription gratuite rapporte le montant fixe.
        </p>
        {msg.ok && <p className="notice" role="status">{msg.ok}</p>}
        {msg.ko && <p className="error" role="alert">{msg.ko}</p>}
        <button type="submit" disabled={envoi}>{envoi ? "Enregistrement…" : "Enregistrer"}</button>
      </form>
    </main>
  );
}

// ====================================================================== organisations

function Organisations() {
  const [orgs, setOrgs] = useState(null);
  const [q, setQ] = useState("");
  const [erreur, setErreur] = useState("");
  useEffect(() => { listerOrganisations().then(setOrgs).catch((e) => setErreur(e.message)); }, []);

  const filtre = q.trim().toLowerCase();
  const visibles = (orgs || []).filter(({ organisation: o }) =>
    !filtre || [o.nom, o.slug, o.emailContact].some((v) => v?.toLowerCase().includes(filtre)));

  return (
    <main className="card wide">
      <div className="bar">
        <h1>Organisations {orgs && <span className="muted">({orgs.length})</span>}</h1>
        <input className="recherche" placeholder="Rechercher (nom, identifiant, email)…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {erreur && <p className="error" role="alert">{erreur}</p>}
      {orgs && (
        <div className="scroll">
          <table className="saas cliquable">
            <thead>
              <tr><th>Organisation</th><th>Créée le</th><th>Statut</th><th>Formulaires</th><th>Inscriptions</th>
                <th>Montant</th><th>Solde à reverser</th></tr>
            </thead>
            <tbody>
              {visibles.map(({ organisation: o, ...r }) => (
                <tr key={o.id} className={o.statut === "ACTIVE" ? "" : "inactive"}>
                  <td>
                    <Link to={`/plateforme/organisations/${o.id}`}><b>{o.nom}</b></Link><br />
                    <small className="muted">/f/{o.slug} · {o.emailContact}</small>
                  </td>
                  <td>{fmtJour(o.createdAt)}</td>
                  <td><span className={`badge ${o.statut === "ACTIVE" ? "on" : "off"}`}>{o.statut === "ACTIVE" ? "Active" : "Suspendue"}</span></td>
                  <td>{r.formulaires}</td>
                  <td>{r.inscriptions}</td>
                  <td>{montant(r.montantInscriptions)}</td>
                  <td>
                    {montant(r.disponible)}
                    {Number(r.enCours) > 0 && <><br /><small className="alerte">{montant(r.enCours)} demandé</small></>}
                  </td>
                </tr>
              ))}
              {visibles.length === 0 && <tr><td colSpan={7} className="muted">Aucune organisation.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {!orgs && !erreur && <p className="muted">Chargement…</p>}
    </main>
  );
}

function FicheOrganisation({ id, onRetrait }) {
  const [d, setD] = useState(null);
  const [params, setParams] = useState(null);
  const [erreur, setErreur] = useState("");
  const [notice, setNotice] = useState("");

  const charger = () => detailOrganisation(id).then(setD).catch((e) => setErreur(e.message));
  useEffect(() => {
    charger();
    lireParametres().then(setParams).catch(() => {});
  }, [id]); // eslint-disable-line

  if (!d) return <main className="card wide"><p className={erreur ? "error" : "muted"}>{erreur || "Chargement…"}</p></main>;
  const o = d.organisation;

  async function basculerStatut() {
    const suspendre = o.statut === "ACTIVE";
    if (!window.confirm(suspendre
      ? `Suspendre « ${o.nom} » ? Ses formulaires ne seront plus accessibles au public et les retraits seront bloqués.`
      : `Réactiver « ${o.nom} » ?`)) return;
    try {
      await changerStatutOrganisation(o.id, suspendre ? "SUSPENDUE" : "ACTIVE");
      setNotice(suspendre ? "Organisation suspendue." : "Organisation réactivée.");
      charger();
    } catch (e) { setErreur(e.message); }
  }

  return (
    <>
      <main className="card wide">
        <Link to="/plateforme/organisations" className="muted">← Organisations</Link>
        <div className="bar fiche-tete">
          <div className="brand">
            {o.logoUrl ? <img src={o.logoUrl} alt="" className="logo small" /> : <span className="logo-vide" style={{ background: o.couleur }}>{o.nom.slice(0, 2)}</span>}
            <div>
              <h1>{o.nom} <span className={`badge ${o.statut === "ACTIVE" ? "on" : "off"}`}>{o.statut === "ACTIVE" ? "Active" : "Suspendue"}</span></h1>
              <p className="muted small">/f/{o.slug} · {o.emailContact || "pas d'email de contact"} · créée le {fmtJour(o.createdAt)}</p>
            </div>
          </div>
          <button className={o.statut === "ACTIVE" ? "danger" : ""} onClick={basculerStatut}>
            {o.statut === "ACTIVE" ? "Suspendre" : "Réactiver"}
          </button>
        </div>
        {notice && <p className="notice" role="status">{notice}</p>}
        {erreur && <p className="error" role="alert">{erreur}</p>}

        <CartesFinances f={d.finances} />
        <CommissionOrganisation o={o} params={params} onOk={() => { setNotice("Commission mise à jour."); charger(); }} onErreur={setErreur} />
      </main>

      <main className="card wide">
        <h2 className="section">Formulaires ({d.formulaires.length})</h2>
        {d.formulaires.length === 0 ? <p className="muted">Aucun formulaire.</p> : (
          <TableFormulaires
            formulaires={d.formulaires} orgSlug={o.slug}
            titre={(f) => <Link to={`/plateforme/organisations/${o.id}/formulaires/${f.id}`}><b>{f.titre}</b></Link>}
            actions={(f) => (
              <>
                <Link to={`/plateforme/organisations/${o.id}/formulaires/${f.id}`} className="btn ghost">Inscriptions</Link>{" "}
                {f.statut !== "BROUILLON" && <a href={f.urlPublique} target="_blank" rel="noreferrer" className="btn ghost">Voir</a>}
              </>
            )} />
        )}
      </main>

      <main className="card wide">
        <h2 className="section">Retraits</h2>
        <TableRetraits retraits={d.retraits}
                       actions={(r) => r.statut === "DEMANDE" && (
                         <ActionsRetrait r={r} onOk={(msg) => { setNotice(msg); onRetrait(); charger(); }} onErreur={setErreur} />
                       )} />
      </main>

      <main className="card wide">
        <h2 className="section">Comptes administrateurs</h2>
        <div className="scroll">
          <table className="saas">
            <thead><tr><th>Nom</th><th>Email</th><th>Créé le</th><th>Statut</th></tr></thead>
            <tbody>
              {d.comptes.map((c) => (
                <tr key={c.id}>
                  <td>{c.nom}</td><td><a href={`mailto:${c.email}`}>{c.email}</a></td>
                  <td>{fmtJour(c.createdAt)}</td>
                  <td><span className={`badge ${c.actif ? "on" : "off"}`}>{c.actif ? "Actif" : "Désactivé"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}

function CommissionOrganisation({ o, params, onOk, onErreur }) {
  const [edition, setEdition] = useState(false);
  const [fixe, setFixe] = useState(o.commissionFixe ?? "");
  const [pct, setPct] = useState(o.commissionPourcentage ?? "");
  const perso = o.commissionFixe != null || o.commissionPourcentage != null;
  const effFixe = o.commissionFixe ?? params?.commissionFixe;
  const effPct = o.commissionPourcentage ?? params?.commissionPourcentage;

  async function enregistrer(valeurs) {
    try {
      await changerCommissionOrganisation(o.id, valeurs);
      setEdition(false);
      onOk();
    } catch (e) { onErreur(e.message); }
  }

  return (
    <div className="compose commission-org">
      <h2>Commission</h2>
      {edition ? (
        <div className="inline-edit">
          <label>Fixe <input type="number" min="0" step="any" placeholder={String(params?.commissionFixe ?? "")}
                             value={fixe} onChange={(e) => setFixe(e.target.value)} /></label>
          <label>% <input type="number" min="0" max="100" step="any" placeholder={String(params?.commissionPourcentage ?? "")}
                          value={pct} onChange={(e) => setPct(e.target.value)} /></label>
          <button className="mini" onClick={() => enregistrer({
            commissionFixe: fixe === "" ? null : Number(fixe), commissionPourcentage: pct === "" ? null : Number(pct),
          })}>Enregistrer</button>
          <button className="ghost mini" onClick={() => setEdition(false)}>Annuler</button>
          <small className="muted">Champ vide = valeur par défaut.</small>
        </div>
      ) : (
        <p>
          {montant(effFixe, params?.devise)} + {effPct} % par inscription{" "}
          <small className="muted">{perso ? "(personnalisée)" : "(par défaut)"}</small>{" "}
          <button className="ghost mini" onClick={() => setEdition(true)}>Modifier</button>
          {perso && <button className="ghost mini" onClick={() => enregistrer({ commissionFixe: null, commissionPourcentage: null })}>Revenir au défaut</button>}
        </p>
      )}
      <small className="muted">S'applique aux nouvelles inscriptions ; les commissions déjà calculées ne changent pas.</small>
    </div>
  );
}

/** Inscriptions d'un formulaire vues par la plateforme, avec enregistrement manuel des paiements. */
function InscriptionsFormulaire({ orgId, id }) {
  const [f, setF] = useState(null);
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { formulaireOrganisation(orgId, id).then(setF).catch((e) => setErreur(e.message)); }, [orgId, id]);
  useEffect(() => {
    inscriptionsOrganisation(orgId, id, page).then(setData).catch((e) => setErreur(e.message));
  }, [orgId, id, page]);

  async function paiement(s, payee) {
    let reference = null;
    if (payee) {
      reference = window.prompt(`Paiement de ${montant(s.montant, s.devise)} reçu.\nRéférence de la transaction (facultatif) :`, "");
      if (reference === null) return;
    } else if (!window.confirm("Annuler l'enregistrement de ce paiement ?")) return;
    try {
      const maj = await marquerPaiement(s.id, payee, reference);
      setData((d) => ({ ...d, content: d.content.map((x) => (x.id === s.id ? maj : x)) }));
      setNotice(payee ? "Paiement enregistré : le solde de l'organisation est crédité." : "Paiement annulé.");
      setErreur("");
    } catch (e) { setErreur(e.message); }
  }

  const colonnes = (f?.champs || []).filter((c) => c.type !== "CASE_A_COCHER").slice(0, 3);
  const payant = Number(f?.prix) > 0;

  return (
    <main className="card wide">
      <Link to={`/plateforme/organisations/${orgId}`} className="muted">← Fiche de l'organisation</Link>
      <h1>{f?.titre || "Formulaire"} {data && <span className="muted">({data.totalElements})</span>}</h1>
      {f && (
        <div className="stats">
          <div className="stat"><b>{f.inscriptions}</b><span>Inscriptions</span></div>
          <div className="stat"><b>{payant ? montant(f.prix, f.devise) : "Gratuit"}</b><span>Prix</span></div>
          {payant && <div className="stat"><b>{montant(f.montant, f.devise)}</b><span>Montant</span></div>}
          {payant && <div className="stat"><b>{montant(f.montantPaye, f.devise)}</b><span>Encaissé ({f.payees})</span></div>}
          <div className="stat"><b>{montant(f.commission, f.devise)}</b><span>Commission</span></div>
        </div>
      )}
      {payant && (
        <p className="muted small">
          En attendant le paiement en ligne, enregistrez ici les paiements reçus : le montant (moins la commission)
          est ajouté au solde de l'organisation.
        </p>
      )}
      {notice && <p className="notice" role="status">{notice}</p>}
      {erreur && <p className="error" role="alert">{erreur}</p>}
      {data && data.totalElements === 0 && <p className="muted vide">Aucune inscription.</p>}
      {data && data.totalElements > 0 && (
        <div className="scroll">
          <table className="saas">
            <thead>
              <tr>
                <th>Date</th>
                {colonnes.map((c) => <th key={c.cle}>{c.libelle}</th>)}
                <th>Statut</th>
                {payant && <th>Montant</th>}
                {payant && <th>Paiement</th>}
              </tr>
            </thead>
            <tbody>
              {data.content.map((s) => (
                <tr key={s.id} className={s.statut === "ANNULEE" ? "inactive" : ""}>
                  <td>{fmtDateHeure(s.createdAt)}</td>
                  {colonnes.map((c) => <td key={c.cle}>{lisible(s.donnees[c.cle])}</td>)}
                  <td>{STATUTS_INSCRIPTION[s.statut]}</td>
                  {payant && <td>{montant(s.montant, s.devise)}</td>}
                  {payant && (
                    <td className="actions">
                      {s.payeLe ? (
                        <>
                          <span className="badge publie">Payée</span>{" "}
                          <small className="muted">{fmtJour(s.payeLe)}{s.referencePaiement ? ` · ${s.referencePaiement}` : ""}</small>{" "}
                          <button className="link" onClick={() => paiement(s, false)}>annuler</button>
                        </>
                      ) : s.statut !== "ANNULEE" && (
                        <button className="mini" onClick={() => paiement(s, true)}>Marquer payée</button>
                      )}
                    </td>
                  )}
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
    </main>
  );
}

// ====================================================================== retraits

function Retraits({ onChange }) {
  const [enAttente, setEnAttente] = useState(null);
  const [historique, setHistorique] = useState(null);
  const [erreur, setErreur] = useState("");
  const [notice, setNotice] = useState("");

  const charger = () =>
    Promise.all([listerRetraits("DEMANDE"), listerRetraits()])
      .then(([a, h]) => { setEnAttente(a); setHistorique(h.filter((r) => r.statut !== "DEMANDE")); onChange(a.length); })
      .catch((e) => setErreur(e.message));
  useEffect(() => { charger(); }, []); // eslint-disable-line

  return (
    <>
      <main className="card wide">
        <h1>Retraits à traiter {enAttente && <span className="muted">({enAttente.length})</span>}</h1>
        <p className="muted small">
          Envoyez les fonds au bénéficiaire, puis marquez la demande payée avec la référence de la transaction.
        </p>
        {notice && <p className="notice" role="status">{notice}</p>}
        {erreur && <p className="error" role="alert">{erreur}</p>}
        {enAttente && (
          <TableRetraits retraits={enAttente} organisation
                         actions={(r) => <ActionsRetrait r={r} onOk={(m) => { setNotice(m); charger(); }} onErreur={setErreur} />} />
        )}
      </main>
      <main className="card wide">
        <h2 className="section">Historique</h2>
        {historique && <TableRetraits retraits={historique} organisation />}
      </main>
    </>
  );
}

function ActionsRetrait({ r, onOk, onErreur }) {
  async function payer() {
    const reference = window.prompt(
      `Confirmer l'envoi de ${montant(r.montant, r.devise)} à ${r.titulaire} (${r.numero}).\nRéférence de la transaction :`, "");
    if (reference === null) return;
    try {
      await traiterRetrait(r.id, { statut: "PAYE", reference });
      onOk(`Retrait de ${montant(r.montant, r.devise)} marqué payé.`);
    } catch (e) { onErreur(e.message); }
  }
  async function refuser() {
    const motif = window.prompt("Motif du refus (visible par l'organisation) :", "");
    if (motif === null) return;
    try {
      await traiterRetrait(r.id, { statut: "REFUSE", motif });
      onOk("Demande refusée : la somme est rendue au solde de l'organisation.");
    } catch (e) { onErreur(e.message); }
  }
  return (
    <>
      <button className="mini" onClick={payer}>Marquer payé</button>
      <button className="ghost mini" onClick={refuser}>Refuser</button>
    </>
  );
}
