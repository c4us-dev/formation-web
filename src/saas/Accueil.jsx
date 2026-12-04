import { session } from "./api";
import { Link, Redirect } from "./router";
import { accueilPour } from "./Connexion";
import Logo from "../Logo";

const ATOUTS = [
  ["Vos formulaires", "Champs sur mesure, logo et couleurs de votre structure."],
  ["Brochure et partage", "Une brochure et un visuel générés à la publication, prêts pour vos réseaux."],
  ["Suivi en direct", "Inscriptions, montants et export Excel, formulaire par formulaire."],
];

/** Page d'accueil du site : présente le service, ou renvoie vers son espace si déjà connecté. */
export default function Accueil() {
  const s = session.get();
  if (s) return <Redirect to={accueilPour(s)} />;
  return (
    <main className="card">
      <Logo />
      <h1>Vos inscriptions aux formations, en ligne</h1>
      <p className="muted">
        Créez vos formulaires d'inscription en quelques minutes, partagez-les et suivez vos inscrits
        depuis votre propre espace d'administration.
      </p>
      <ul className="atouts">
        {ATOUTS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
      </ul>
      <p className="actions-accueil">
        <Link to="/app/inscription" className="btn">Créer mon espace</Link>
        <Link to="/app/connexion" className="btn ghost">Se connecter</Link>
      </p>
    </main>
  );
}
