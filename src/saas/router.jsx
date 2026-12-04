import { useEffect, useSyncExternalStore } from "react";

/** Routeur minimal basé sur l'History API (pas de dépendance). */
export function navigate(to, { replace = false } = {}) {
  window.history[replace ? "replaceState" : "pushState"]({}, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
}

const abonner = (cb) => {
  window.addEventListener("popstate", cb);
  return () => window.removeEventListener("popstate", cb);
};

/**
 * Chemin courant. useSyncExternalStore relit l'URL après l'abonnement : une redirection
 * faite par un composant enfant (dont les effets passent avant ceux du parent) n'est pas perdue.
 */
export function usePath() {
  return useSyncExternalStore(abonner, () => window.location.pathname);
}

export function Link({ to, onClick, ...props }) {
  return (
    <a
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
      {...props}
    />
  );
}

/** Redirection déclarative (après le rendu, pour ne pas modifier l'historique pendant le rendu). */
export function Redirect({ to }) {
  useEffect(() => { navigate(to, { replace: true }); }, [to]);
  return null;
}
