import { useEffect, useState } from "react";
import { deconnecter, listerFormulaires, mesFinances, monOrganisation, session } from "./api";
import { Link, Redirect, navigate } from "./router";
import { montant } from "./util";
import FormBuilder from "./FormBuilder";
import Inscriptions from "./Inscriptions";
import Parametres from "./Parametres";
import Paiements from "./Paiements";
import { TableFormulaires } from "./Tableaux";

/** Espace d'administration d'une organisation : /app/... */
export default function OrgApp({ path }) {
  const s = session.get();
  const [org, setOrg] = useState(s?.organisation || null);

  useEffect(() => {
    if (s?.role === "ORG_ADMIN") monOrganisation().then(setOrg).catch(() => {});
  }, []); // eslint-disable-line

  if (!s) return <Redirect to="/app/connexion" />;
  if (s.role === "SUPER_ADMIN") return <Redirect to="/plateforme" />;

  const m = path.match(/^\/app\/formulaires\/([^/]+)(\/inscriptions)?\/?$/);
  let page;
  if (path.startsWith("/app/parametres")) page = <Parametres org={org} setOrg={setOrg} />;
  else if (path.startsWith("/app/paiements")) page = <Paiements org={org} />;
  else if (m && m[2]) page = <Inscriptions id={m[1]} />;
  else if (m) page = <FormBuilder id={m[1] === "nouveau" ? null : m[1]} key={m[1]} org={org} />;
  else page = <Accueil org={org} />;

  const actif = (prefixe) => (path === prefixe || (prefixe !== "/app" && path.startsWith(prefixe)) ? "on" : "");

  return (
    <div className="shell" style={{ "--blue": org?.couleur || undefined }}>
      <header className="topbar">
        <div className="brand">
          {org?.logoUrl
            ? <img src={org.logoUrl} alt={org.nom} className="logo small" />
            : <strong className="org-nom">{org?.nom}</strong>}
        </div>
        <nav>
          <Link to="/app" className={actif("/app") || (m ? "on" : "")}>Formulaires</Link>
          <Link to="/app/paiements" className={actif("/app/paiements")}>Paiements</Link>
          <Link to="/app/parametres" className={actif("/app/parametres")}>Mon organisation</Link>
        </nav>
        <div className="who">
          <span className="muted">{s.nom}</span>
          <button className="ghost" onClick={deconnecter}>Déconnexion</button>
        </div>
      </header>
      {org?.statut === "SUSPENDUE" && (
        <p className="error banner" role="alert">
          Votre organisation est suspendue : vos formulaires ne sont plus accessibles au public.
          Contactez le support C4US.
        </p>
      )}
      {page}
    </div>
  );
}

function Accueil({ org }) {
  const [formulaires, setFormulaires] = useState(null);
  const [finances, setFinances] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    listerFormulaires().then(setFormulaires).catch((e) => setErreur(e.message));
    mesFinances().then(setFinances).catch(() => {});
  }, []);

  const d = finances?.devise;

  return (
    <main className="card wide">
      <div className="bar">
        <h1>Formulaires</h1>
        <Link to="/app/formulaires/nouveau" className="btn">+ Nouveau formulaire</Link>
      </div>

      {finances && (
        <div className="stats">
          <div className="stat"><b>{finances.inscriptions}</b><span>Inscriptions</span></div>
          <div className="stat"><b>{montant(finances.montantInscriptions, d)}</b><span>Montant des inscriptions</span></div>
          <div className="stat"><b>{montant(finances.montantPaye, d)}</b><span>Encaissé</span></div>
          <div className="stat solde">
            <b>{montant(finances.disponible, d)}</b><span>Solde disponible</span>
            <button className="retirer" disabled={Number(finances.disponible) <= 0}
                    onClick={() => navigate("/app/paiements")}>Retirer la somme</button>
          </div>
        </div>
      )}

      {erreur && <p className="error" role="alert">{erreur}</p>}
      {formulaires && formulaires.length === 0 && (
        <div className="vide">
          <p>Vous n'avez pas encore de formulaire.</p>
          <Link to="/app/formulaires/nouveau" className="btn">Créer mon premier formulaire</Link>
        </div>
      )}
      {formulaires && (
        <TableFormulaires
          formulaires={formulaires} orgSlug={org?.slug}
          titre={(f) => <Link to={`/app/formulaires/${f.id}`}><b>{f.titre}</b></Link>}
          actions={(f) => (
            <>
              <Link to={`/app/formulaires/${f.id}/inscriptions`} className="btn ghost">Inscriptions</Link>{" "}
              <Link to={`/app/formulaires/${f.id}`} className="btn ghost">Modifier</Link>
            </>
          )} />
      )}
      {!formulaires && !erreur && <p className="muted">Chargement…</p>}
    </main>
  );
}
