import InscriptionForm from "./InscriptionForm";
import Dashboard from "./Dashboard";
import FormationsAdmin from "./FormationsAdmin";

export default function App() {
  const path = window.location.pathname;
  if (path.startsWith("/admin/formations")) return <FormationsAdmin />;
  if (path.startsWith("/admin")) return <Dashboard />;
  return <InscriptionForm />;
}