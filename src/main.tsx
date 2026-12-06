import { render } from "@solidjs/web";
import "./app.css";
import { App } from "./App.tsx";
import { sb } from "./lib/supabase.ts";
import { initApp, setApp } from "./lib/state.ts";

// Abonnement unique, hors composants : l'app vit autant que la page.
sb.auth.onAuthStateChange((_event, session) => {
  if (session?.user) initApp(session.user);
  else setApp(s => { s.user = null; });
});

render(() => <App />, document.getElementById("app")!);
