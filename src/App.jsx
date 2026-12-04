import InscriptionForm from "./InscriptionForm";
import Dashboard from "./Dashboard";
import FormationsAdmin from "./FormationsAdmin";
import { usePath, Redirect } from "./saas/router";
import { session } from "./saas/api";
import PublicForm from "./saas/PublicForm";
import Brochure from "./saas/Brochure";
import Connexion, { accueilPour } from "./saas/Connexion";
import OrgApp from "./saas/OrgApp";
import Plateforme from "./saas/Plateforme";

export default function App() {
  const path = usePath();

  // --- SaaS ---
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

  // --- Application historique C4US (formations CommCare) ---
  if (path.startsWith("/admin/formations")) return <FormationsAdmin />;
  if (path.startsWith("/admin")) return <Dashboard />;
  return <InscriptionForm />;
}
