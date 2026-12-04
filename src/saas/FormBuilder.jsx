import { useEffect, useRef, useState } from "react";
import {
  changerStatutFormulaire, creerFormulaire, envoyerLogoFormulaire, lireFormulaire, modifierFormulaire,
  supprimerFormulaire, supprimerLogoFormulaire,
} from "./api";
import Champ from "./Champ";
import Partage from "./Partage";
import { MODALITES } from "./visuel";
import { Link, navigate } from "./router";
import {
  AVEC_OPTIONS, STATUTS_FORMULAIRE, TYPES_CHAMP, depuisLocal, montant, problemeImage, versCle, versLocal,
} from "./util";

let compteur = 0;
const uid = () => `c${Date.now().toString(36)}${(compteur++).toString(36)}`;

/** Champ en cours d'édition : _id (clé React), _nouveau (clé encore dérivée du libellé), _options (texte brut). */
const nouveauChamp = (type = "TEXTE", libelle = "", requis = false, options = []) => ({
  _id: uid(), _nouveau: true, _options: options.join("\n"),
  cle: libelle ? versCle(libelle) : "", libelle, type, requis, placeholder: "", aide: "",
});

const MODELE = () => [
  nouveauChamp("TEXTE", "Nom", true),
  nouveauChamp("TEXTE", "Prénom", true),
  nouveauChamp("EMAIL", "Email", true),
  nouveauChamp("TELEPHONE", "Téléphone"),
  { ...nouveauChamp("CASE_A_COCHER", "J'accepte que mes données soient utilisées pour gérer mon inscription.", true), cle: "consentement" },
];

const CHAMPS_DETAILS = ["accroche", "dateDebut", "dateFin", "horaires", "modalite", "lieu",
  "publicCible", "prerequis", "programme", "intervenants"];
const detailsVides = () => Object.fromEntries(CHAMPS_DETAILS.map((k) => [k, ""]));

const VIDE = () => ({
  titre: "", slug: "", description: "", champs: MODELE(), prix: "", devise: "", capacite: "",
  ouverture: "", fermeture: "", emailUnique: true, messageConfirmation: "", details: detailsVides(),
});

const depuisServeur = (f) => ({
  titre: f.titre, slug: f.slug, description: f.description || "",
  champs: f.champs.map((c) => ({
    ...c, _id: uid(), _nouveau: false, _options: (c.options || []).join("\n"),
    placeholder: c.placeholder || "", aide: c.aide || "",
  })),
  prix: Number(f.prix) > 0 ? String(f.prix) : "", devise: f.devise || "", capacite: f.capacite ?? "",
  ouverture: versLocal(f.ouverture), fermeture: versLocal(f.fermeture),
  emailUnique: f.emailUnique, messageConfirmation: f.messageConfirmation || "",
  details: Object.fromEntries(CHAMPS_DETAILS.map((k) => [k, f.details?.[k] ?? ""])),
});

const options = (c) => c._options.split("\n").map((o) => o.trim()).filter(Boolean);

const versServeur = (f) => ({
  titre: f.titre.trim(),
  slug: f.slug.trim() || null,
  description: f.description.trim() || null,
  champs: f.champs.map((c) => ({
    cle: c.cle, libelle: c.libelle.trim(), type: c.type, requis: c.requis,
    options: AVEC_OPTIONS.includes(c.type) ? options(c) : null,
    placeholder: c.placeholder.trim() || null, aide: c.aide.trim() || null, longueurMax: c.longueurMax ?? null,
  })),
  prix: f.prix === "" ? null : Number(f.prix),
  devise: f.devise.trim() || null,
  capacite: f.capacite === "" ? null : Number(f.capacite),
  ouverture: depuisLocal(f.ouverture),
  fermeture: depuisLocal(f.fermeture),
  emailUnique: f.emailUnique,
  messageConfirmation: f.messageConfirmation.trim() || null,
  details: Object.fromEntries(CHAMPS_DETAILS.map((k) => [k, String(f.details[k] || "").trim() || null])),
});

/** Clé unique parmi les autres champs : nom, nom_2, nom_3… */
function cleUnique(base, champs, idCourant) {
  const prises = new Set(champs.filter((c) => c._id !== idCourant).map((c) => c.cle));
  let cle = base, n = 2;
  while (prises.has(cle)) cle = `${base.slice(0, 44)}_${n++}`;
  return cle;
}

export default function FormBuilder({ id, org }) {
  const [form, setForm] = useState(id ? null : VIDE());
  const [serveur, setServeur] = useState(null); // dernière version enregistrée (FormulaireDto)
  const [modifie, setModifie] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [notice, setNotice] = useState("");
  const [apercu, setApercu] = useState({});
  // Image choisie avant la première sauvegarde : envoyée juste après la création
  const [imageAttente, setImageAttente] = useState(null); // { fichier, url }
  const [partage, setPartage] = useState(false);

  useEffect(() => {
    if (!id) return;
    lireFormulaire(id)
      .then((f) => { setServeur(f); setForm(depuisServeur(f)); })
      .catch((e) => setErreur(e.message));
  }, [id]);

  // Avertit avant de quitter la page avec des modifications non enregistrées
  useEffect(() => {
    if (!modifie) return;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [modifie]);

  if (!form) return <main className="card wide"><p className="muted">{erreur || "Chargement…"}</p></main>;

  const maj = (patch) => { setForm((f) => ({ ...f, ...patch })); setModifie(true); setNotice(""); };
  const set = (k) => (e) => maj({ [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const setDetail = (k) => (e) => maj({ details: { ...form.details, [k]: e.target.value } });

  const majChamp = (cid, patch) =>
    maj({
      champs: form.champs.map((c) => {
        if (c._id !== cid) return c;
        const n = { ...c, ...patch };
        if (n._nouveau && "libelle" in patch) n.cle = cleUnique(versCle(n.libelle), form.champs, cid);
        return n;
      }),
    });

  const ajouter = (type) => {
    const c = nouveauChamp(type);
    c.cle = cleUnique("champ", form.champs, c._id);
    maj({ champs: [...form.champs, c] });
  };
  const retirer = (cid) => maj({ champs: form.champs.filter((c) => c._id !== cid) });
  const deplacer = (i, d) => {
    const champs = [...form.champs];
    [champs[i], champs[i + d]] = [champs[i + d], champs[i]];
    maj({ champs });
  };

  async function enregistrer(e) {
    e?.preventDefault();
    setErreur("");
    if (form.champs.length === 0) { setErreur("Ajoutez au moins un champ."); return null; }
    const vide = form.champs.find((c) => !c.libelle.trim());
    if (vide) { setErreur("Chaque champ doit avoir un libellé."); return null; }
    const sansOption = form.champs.find((c) => AVEC_OPTIONS.includes(c.type) && options(c).length === 0);
    if (sansOption) { setErreur(`Ajoutez au moins une option à « ${sansOption.libelle} ».`); return null; }

    setEnvoi(true);
    try {
      const payload = versServeur(form);
      let f = serveur ? await modifierFormulaire(serveur.id, payload) : await creerFormulaire(payload);
      if (!serveur && imageAttente) {
        try {
          f = await envoyerLogoFormulaire(f.id, imageAttente.fichier);
        } catch (err) {
          setErreur(`Formulaire créé, mais l'image n'a pas pu être envoyée : ${err.message}`);
        }
        URL.revokeObjectURL(imageAttente.url);
        setImageAttente(null);
      }
      setServeur(f);
      setForm(depuisServeur(f));
      setModifie(false);
      setNotice("Formulaire enregistré.");
      // Met l'URL à jour sans recharger l'éditeur (évite une course avec « Publier »)
      if (!serveur) window.history.replaceState({}, "", `/app/formulaires/${f.id}`);
      return f;
    } catch (err) {
      setErreur(err.message);
      return null;
    } finally {
      setEnvoi(false);
    }
  }

  async function statut(nouveau) {
    setErreur("");
    const f = modifie || !serveur ? await enregistrer() : serveur;
    if (!f) return;
    try {
      setServeur(await changerStatutFormulaire(f.id, nouveau));
      if (nouveau === "PUBLIE") setPartage(true); // brochure et partage dès la publication
      setNotice({ PUBLIE: "Formulaire publié : il est accessible au public.",
                  FERME: "Inscriptions fermées.", BROUILLON: "Formulaire repassé en brouillon (invisible au public)." }[nouveau]);
    } catch (err) {
      setErreur(err.message);
    }
  }

  async function supprimer() {
    if (!window.confirm(`Supprimer définitivement « ${serveur.titre} » ?`)) return;
    try {
      await supprimerFormulaire(serveur.id);
      setModifie(false);
      navigate("/app", { replace: true });
    } catch (err) {
      setErreur(err.message);
    }
  }

  const st = serveur?.statut;
  const logoAffiche = imageAttente?.url || serveur?.logoUrl || org?.logoUrl;
  const sansEmail = !form.champs.some((c) => c.type === "EMAIL");

  return (
    <main className="card wide">
      <div className="bar">
        <div>
          <Link to="/app" className="muted">← Formulaires</Link>
          <h1>{serveur ? serveur.titre : "Nouveau formulaire"}{" "}
            {st && <span className={`badge ${st.toLowerCase()}`}>{STATUTS_FORMULAIRE[st]}</span>}
          </h1>
        </div>
        <div className="actions">
          {serveur && <Link to={`/app/formulaires/${serveur.id}/inscriptions`} className="btn ghost">
            Inscriptions ({serveur.inscriptions})</Link>}{" "}
          {(!st || st === "BROUILLON") && <button className="ghost" disabled={envoi} onClick={() => statut("PUBLIE")}>Publier</button>}
          {st === "PUBLIE" && <button className="ghost" onClick={() => setPartage(true)}>Brochure &amp; partage</button>}{" "}
          {st === "PUBLIE" && <button className="ghost" onClick={() => statut("FERME")}>Fermer les inscriptions</button>}
          {st === "FERME" && <button className="ghost" onClick={() => statut("PUBLIE")}>Rouvrir</button>}{" "}
          <button onClick={enregistrer} disabled={envoi || (!modifie && !!serveur)}>
            {envoi ? "Enregistrement…" : modifie || !serveur ? "Enregistrer" : "Enregistré"}
          </button>
        </div>
      </div>

      {serveur && st !== "BROUILLON" && (
        <p className="lien-public">
          Lien public : <a href={serveur.urlPublique} target="_blank" rel="noreferrer">{serveur.urlPublique}</a>{" "}
          <button className="link" onClick={() => navigator.clipboard?.writeText(serveur.urlPublique)
            .then(() => setNotice("Lien copié."))}>Copier</button>
        </p>
      )}
      {notice && <p className="notice" role="status">{notice}</p>}
      {erreur && <p className="error" role="alert">{erreur}</p>}

      <div className="builder">
        <form className="editeur" onSubmit={enregistrer}>
          <section className="compose">
            <h2>Informations</h2>
            <label>Titre *
              <input required maxLength={200} value={form.titre} onChange={set("titre")}
                     placeholder="ex. Formation CommCare – Session de mars" />
            </label>
            <label>Description (affichée en haut du formulaire)
              <textarea rows={3} maxLength={5000} value={form.description} onChange={set("description")} />
            </label>
            <LogoFormulaire serveur={serveur} org={org} onMaj={setServeur}
                            attente={imageAttente} setAttente={setImageAttente}
                            onNotice={setNotice} onErreur={setErreur} />
            {serveur && (
              <label>Identifiant dans le lien
                <input maxLength={80} pattern="[a-z0-9](?:[a-z0-9\-]{0,78}[a-z0-9])?" value={form.slug}
                       onChange={set("slug")} title="Minuscules, chiffres et tirets." />
                <small className="aide">Attention : changer l'identifiant casse les liens déjà partagés.</small>
              </label>
            )}
          </section>

          <section className="compose">
            <h2>Détails de la formation</h2>
            <p className="muted small">Affichés sur le formulaire, la brochure et le visuel de partage. Tout est facultatif.</p>
            <label>Accroche (une phrase)
              <input maxLength={200} value={form.details.accroche} onChange={setDetail("accroche")}
                     placeholder="ex. Maîtrisez la collecte de données mobile en 3 jours" />
            </label>
            <div className="grid">
              <label>Date de début
                <input type="date" value={form.details.dateDebut} onChange={setDetail("dateDebut")} />
              </label>
              <label>Date de fin
                <input type="date" value={form.details.dateFin} min={form.details.dateDebut || undefined} onChange={setDetail("dateFin")} />
              </label>
              <label>Horaires
                <input maxLength={100} value={form.details.horaires} onChange={setDetail("horaires")} placeholder="ex. 8h30 – 16h30" />
              </label>
              <label>Format
                <select value={form.details.modalite} onChange={setDetail("modalite")}>
                  <option value="">—</option>
                  {Object.entries(MODALITES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
            </div>
            {form.details.modalite !== "EN_LIGNE" && (
              <label>Lieu
                <input maxLength={200} value={form.details.lieu} onChange={setDetail("lieu")} placeholder="ex. Ouagadougou, salle de conférence C4US" />
              </label>
            )}
            <label>Programme (une étape par ligne)
              <textarea rows={4} maxLength={3000} value={form.details.programme} onChange={setDetail("programme")}
                        placeholder={"Jour 1 : prise en main\nJour 2 : conception des formulaires\nJour 3 : déploiement et analyse"} />
            </label>
            <div className="grid">
              <label>Public concerné
                <textarea rows={2} maxLength={1000} value={form.details.publicCible} onChange={setDetail("publicCible")} />
              </label>
              <label>Prérequis
                <textarea rows={2} maxLength={1000} value={form.details.prerequis} onChange={setDetail("prerequis")} />
              </label>
            </div>
            <label>Intervenants / formateurs
              <input maxLength={1000} value={form.details.intervenants} onChange={setDetail("intervenants")} />
            </label>
          </section>

          <section className="compose">
            <h2>Champs du formulaire</h2>
            {sansEmail && (
              <p className="warn small">Sans champ « Email », les inscrits ne recevront pas d'email de confirmation.</p>
            )}
            {form.champs.map((c, i) => (
              <div key={c._id} className="champ-edit">
                <div className="grid">
                  <label>Libellé *
                    <input value={c.libelle} maxLength={200} onChange={(e) => majChamp(c._id, { libelle: e.target.value })} />
                  </label>
                  <label>Type
                    <select value={c.type} onChange={(e) => majChamp(c._id, { type: e.target.value })}>
                      {Object.entries(TYPES_CHAMP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </label>
                </div>
                {AVEC_OPTIONS.includes(c.type) && (
                  <label>Options (une par ligne)
                    <textarea rows={3} value={c._options} onChange={(e) => majChamp(c._id, { _options: e.target.value })} />
                  </label>
                )}
                {c.type !== "CASE_A_COCHER" && !AVEC_OPTIONS.includes(c.type) && (
                  <label>Texte d'exemple (optionnel)
                    <input maxLength={200} value={c.placeholder} onChange={(e) => majChamp(c._id, { placeholder: e.target.value })} />
                  </label>
                )}
                <label>Aide (optionnel)
                  <input maxLength={500} value={c.aide} onChange={(e) => majChamp(c._id, { aide: e.target.value })} />
                </label>
                <div className="champ-pied">
                  <label className="choice">
                    <input type="checkbox" checked={c.requis} onChange={(e) => majChamp(c._id, { requis: e.target.checked })} />
                    <span>Obligatoire</span>
                  </label>
                  <span>
                    <button type="button" className="ghost mini" disabled={i === 0} onClick={() => deplacer(i, -1)} title="Monter">↑</button>
                    <button type="button" className="ghost mini" disabled={i === form.champs.length - 1} onClick={() => deplacer(i, 1)} title="Descendre">↓</button>
                    <button type="button" className="ghost mini" onClick={() => retirer(c._id)} title="Supprimer le champ">Supprimer</button>
                  </span>
                </div>
              </div>
            ))}
            <div className="ajout">
              <span className="muted small">Ajouter :</span>
              {Object.entries(TYPES_CHAMP).map(([k, v]) => (
                <button key={k} type="button" className="ghost mini" onClick={() => ajouter(k)}>{v.split(" (")[0]}</button>
              ))}
            </div>
          </section>

          <section className="compose">
            <h2>Inscriptions</h2>
            <div className="grid">
              <label>Prix (vide = gratuit)
                <input type="number" min="0" step="any" value={form.prix} onChange={set("prix")} />
              </label>
              <label>Devise
                <input maxLength={10} placeholder="XOF" value={form.devise} onChange={set("devise")} />
              </label>
              <label>Nombre de places (vide = illimité)
                <input type="number" min="1" step="1" value={form.capacite} onChange={set("capacite")} />
              </label>
              <span />
              <label>Ouverture des inscriptions
                <input type="datetime-local" value={form.ouverture} onChange={set("ouverture")} />
              </label>
              <label>Clôture des inscriptions
                <input type="datetime-local" value={form.fermeture} min={form.ouverture || undefined} onChange={set("fermeture")} />
              </label>
            </div>
            <label className="choice">
              <input type="checkbox" checked={form.emailUnique} onChange={set("emailUnique")} />
              <span>Refuser une seconde inscription avec le même email</span>
            </label>
            <label>Message affiché et envoyé après l'inscription
              <textarea rows={3} maxLength={2000} value={form.messageConfirmation} onChange={set("messageConfirmation")}
                        placeholder="Votre inscription a bien été enregistrée." />
            </label>
          </section>

          {serveur && serveur.inscriptions === 0 && (
            <p><button type="button" className="danger" onClick={supprimer}>Supprimer ce formulaire</button></p>
          )}
          {st === "PUBLIE" && (
            <p><button type="button" className="link" onClick={() => statut("BROUILLON")}>Repasser en brouillon (retirer du public)</button></p>
          )}
        </form>

        <aside className="apercu">
          <p className="muted small">Aperçu</p>
          <div className="apercu-carte">
            {logoAffiche && <img src={logoAffiche} alt="" className="apercu-logo" />}
            <h2>{form.titre || "Titre du formulaire"}</h2>
            {form.description && <p className="muted details">{form.description}</p>}
            {Number(form.prix) > 0 && <p className="prix">Frais d'inscription : <b>{montant(form.prix, form.devise || "XOF")}</b></p>}
            {form.champs.map((c) => (
              <Champ key={c._id} champ={{ ...c, cle: c._id, options: options(c) }} valeur={apercu[c._id]}
                     onChange={(v) => setApercu((a) => ({ ...a, [c._id]: v }))} />
            ))}
            <button type="button" disabled>Envoyer mon inscription</button>
          </div>
        </aside>
      </div>

      {partage && serveur && org && (
        <Partage formulaire={serveur} org={org} onMaj={setServeur} onFermer={() => setPartage(false)} />
      )}
    </main>
  );
}

/**
 * Image (logo) propre au formulaire ; sans image, celle de l'organisation est utilisée.
 * Avant la première sauvegarde, l'image est gardée en attente et envoyée à la création.
 */
function LogoFormulaire({ serveur, org, attente, setAttente, onMaj, onNotice, onErreur }) {
  const input = useRef(null);
  const [envoi, setEnvoi] = useState(false);

  async function onFichier(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const probleme = problemeImage(f);
    if (probleme) { onErreur(probleme); return; }
    if (!serveur) {
      if (attente) URL.revokeObjectURL(attente.url);
      setAttente({ fichier: f, url: URL.createObjectURL(f) });
      return;
    }
    setEnvoi(true);
    try {
      onMaj(await envoyerLogoFormulaire(serveur.id, f));
      onNotice("Image du formulaire mise à jour.");
    } catch (err) {
      onErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  }

  async function retirer() {
    if (!serveur) {
      URL.revokeObjectURL(attente.url);
      setAttente(null);
      return;
    }
    try {
      onMaj(await supprimerLogoFormulaire(serveur.id));
      onNotice(org?.logoUrl ? "Image retirée : le logo de l'organisation est utilisé." : "Image retirée.");
    } catch (err) {
      onErreur(err.message);
    }
  }

  const propre = attente?.url || serveur?.logoUrl;

  return (
    <div className="logo-form">
      <span className="label">Image du formulaire (logo)</span>
      <div className="logo-zone">
        {propre
          ? <img src={propre} alt="Image du formulaire" className="logo" />
          : org?.logoUrl
            ? <span className="logo-herite"><img src={org.logoUrl} alt="" className="logo" /><small className="muted">Logo de l'organisation</small></span>
            : <span className="muted small">Aucune image</span>}
        <span>
          <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={onFichier} />
          <button type="button" className="ghost mini" disabled={envoi} onClick={() => input.current.click()}>
            {envoi ? "Envoi…" : propre ? "Changer l'image" : "Choisir une image"}
          </button>
          {propre && <button type="button" className="ghost mini" onClick={retirer}>Retirer l'image</button>}
        </span>
      </div>
      <small className="aide">
        PNG ou JPEG, 2 Mo max. Affichée en haut du formulaire et dans les emails de confirmation.
        {attente && !serveur && " Elle sera enregistrée avec le formulaire."}
      </small>
    </div>
  );
}
