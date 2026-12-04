import { usePath, Redirect } from "./saas/router";
import { session } from "./saas/api";
import PublicForm from "./saas/PublicForm";
import Brochure from "./saas/Brochure";
import Connexion, { accueilPour } from "./saas/Connexion";
import OrgApp from "./saas/OrgApp";
import Plateforme from "./saas/Plateforme";
import Accueil from "./saas/Accueil";

export default function App() {
  const path = usePath();

  const b = path.match(/^\/f\/([^/]+)\/([^/]+)\/brochure\/?$/);
  if (b) return <Brochure org={decodeURIComponent(b[1])} slug={decodeURIComponent(b[2])} key={path} />;
  const f = path.match(/^\/f\/([^/]+)\/([^/]+)\/?$/);
  if (f) return <PublicForm org={decodeURIComponent(f[1])} slug={decodeURIComponent(f[2])} key={path} />;
  if (path === "/app/connexion" || path === "/app/inscription") {
    const s = session.get();
    if (s) return <Redirect to={accueilPour(s)} />;
    return <Connexion mode={path.endsWith("inscription") ? "inscription" : "connexion"} key={path} />;
  }
  if (path === "/app" || path.startsWith("/app/")) return <OrgApp path={path} />;
  if (path.startsWith("/plateforme")) return <Plateforme path={path} />;
  if (path === "/") return <Accueil />;

  // Anciennes adresses (formulaire CommCare, /admin) et liens inconnus : vers l'accueil
  return <Redirect to={path.startsWith("/admin") ? "/app/connexion" : "/"} />;
}
