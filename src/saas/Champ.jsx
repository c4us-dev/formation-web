/** Affiche un champ de formulaire dynamique. Utilisé par le formulaire public et l'aperçu de l'éditeur. */
export default function Champ({ champ, valeur, onChange, disabled }) {
  const { cle, libelle, type, requis, options = [], placeholder, aide, longueurMax } = champ;
  const id = `champ-${cle}`;
  const etoile = requis ? " *" : "";
  const aideEl = aide ? <small className="aide">{aide}</small> : null;
  const commun = {
    id, name: cle, disabled, required: requis, placeholder: placeholder || undefined,
    value: valeur ?? "", onChange: (e) => onChange(e.target.value),
  };

  if (type === "CASE_A_COCHER") {
    return (
      <label className="choice" htmlFor={id}>
        <input id={id} type="checkbox" disabled={disabled} required={requis}
               checked={valeur === true} onChange={(e) => onChange(e.target.checked)} />
        <span>{libelle}{etoile}{aideEl}</span>
      </label>
    );
  }

  if (type === "CHOIX_MULTIPLE") {
    const choisis = Array.isArray(valeur) ? valeur : [];
    const basculer = (o) =>
      onChange(choisis.includes(o) ? choisis.filter((x) => x !== o) : [...choisis, o]);
    return (
      <fieldset>
        <legend>{libelle}{etoile}</legend>
        {aideEl}
        {options.map((o) => (
          <label key={o} className="choice">
            <input type="checkbox" disabled={disabled} checked={choisis.includes(o)} onChange={() => basculer(o)} />
            <span>{o}</span>
          </label>
        ))}
      </fieldset>
    );
  }

  let input;
  switch (type) {
    case "TEXTE_LONG":
      input = <textarea rows={4} maxLength={longueurMax || 5000} {...commun} />;
      break;
    case "LISTE":
      input = (
        <select {...commun}>
          <option value="">Sélectionnez…</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case "EMAIL":
      input = <input type="email" maxLength={254} autoComplete="email" {...commun} />;
      break;
    case "TELEPHONE":
      input = <input type="tel" maxLength={20} autoComplete="tel" {...commun} />;
      break;
    case "NOMBRE":
      input = <input type="number" step="any" {...commun} />;
      break;
    case "DATE":
      input = <input type="date" {...commun} />;
      break;
    default:
      input = <input type="text" maxLength={longueurMax || 500} {...commun} />;
  }

  return (
    <label htmlFor={id}>
      {libelle}{etoile}
      {input}
      {aideEl}
    </label>
  );
}

/** Valeurs à envoyer : on retire les champs vides. */
export function nettoyer(champs, valeurs) {
  const donnees = {};
  for (const c of champs) {
    const v = valeurs[c.cle];
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) continue;
    if (c.type === "CASE_A_COCHER" && v === false) continue;
    donnees[c.cle] = typeof v === "string" ? v.trim() : v;
  }
  return donnees;
}

/** Contrôles que le navigateur ne fait pas tout seul (choix multiples obligatoires). */
export function verifier(champs, valeurs) {
  for (const c of champs) {
    if (c.requis && c.type === "CHOIX_MULTIPLE" && !(valeurs[c.cle]?.length > 0)) {
      return `Sélectionnez au moins un choix pour « ${c.libelle} ».`;
    }
  }
  return null;
}
