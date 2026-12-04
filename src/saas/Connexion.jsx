import { useState } from "react";
import { connexion, inscriptionOrganisation, session } from "./api";
import { Link, navigate } from "./router";
import { versSlug } from "./util";
import Logo from "../Logo";

export const accueilPour = (s) => (s?.role === "SUPER_ADMIN" ? "/plateforme" : "/app");

/** Connexion (mode « connexion ») ou création d'un espace organisateur (mode « inscription »). */
export default function Connexion({ mode }) {
  const inscription = mode === "inscription";
  const [form, setForm] = useState({ nomOrganisation: "", slug: "", nom: "", email: "", motDePasse: "" });
  const [slugTouche, setSlugTouche] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  const set = (k) => (e) => {
    const v = e.target.value;
    setForm((f) => ({
      ...f, [k]: v,
      ...(k === "nomOrganisation" && !slugTouche ? { slug: versSlug(v) } : {}),
    }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setErreur("");
    setEnvoi(true);
    try {
      const s = inscription
        ? await inscriptionOrganisation({ ...form, slug: form.slug || null })
        : await connexion({ email: form.email, motDePasse: form.motDePasse });
      session.set(s);
      navigate(accueilPour(s), { replace: true });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <main className="card narrow">
      <Logo />
      <h1>{inscription ? "Créer mon espace" : "Connexion"}</h1>
      <p className="muted">
        {inscription
          ? "Créez vos formulaires d'inscription, à vos couleurs, en quelques minutes."
          : "Accédez à votre espace d'administration."}
      </p>

      <form onSubmit={onSubmit}>
        {inscription && (
          <>
            <label>Nom de votre organisation *
              <input required maxLength={120} value={form.nomOrganisation} onChange={set("nomOrganisation")} />
            </label>
            <label>Identifiant dans les liens
              <input maxLength={60} pattern="[a-z0-9](?:[a-z0-9\-]{1,58}[a-z0-9])?" value={form.slug}
                     title="3 à 60 caractères : minuscules, chiffres et tirets."
                     onChange={(e) => { setSlugTouche(true); set("slug")(e); }} />
              <small className="aide">
                Vos formulaires seront à l'adresse {window.location.host}/f/<b>{form.slug || "…"}</b>/…
              </small>
            </label>
            <label>Votre nom *
              <input required maxLength={120} autoComplete="name" value={form.nom} onChange={set("nom")} />
            </label>
          </>
        )}
        <label>Email *
          <input required type="email" autoComplete="email" maxLength={200} value={form.email} onChange={set("email")} />
        </label>
        <label>Mot de passe *
          <input required type="password" minLength={inscription ? 8 : undefined} maxLength={100}
                 autoComplete={inscription ? "new-password" : "current-password"}
                 value={form.motDePasse} onChange={set("motDePasse")} />
          {inscription && <small className="aide">8 caractères minimum.</small>}
        </label>

        {erreur && <p className="error" role="alert">{erreur}</p>}
        <button type="submit" disabled={envoi}>
          {envoi ? "Patientez…" : inscription ? "Créer mon espace" : "Se connecter"}
        </button>
      </form>

      <p className="muted switch">
        {inscription
          ? <>Déjà un compte ? <Link to="/app/connexion">Se connecter</Link></>
          : <>Pas encore de compte ? <Link to="/app/inscription">Créer un espace</Link></>}
      </p>
    </main>
  );
}
