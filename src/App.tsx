import { useEffect } from "preact/hooks";
import { sb } from "./lib/supabase.ts";
import { useApp, setApp, initApp, signOut, switchTab, changeHouse } from "./lib/state.ts";
import { Auth } from "./components/Auth.tsx";
import { Planning } from "./components/Planning.tsx";
import { Reservation } from "./components/Reservation.tsx";
import { MyStays } from "./components/MyStays.tsx";
import { Household } from "./components/Household.tsx";
import { DayPopover } from "./components/DayPopover.tsx";
import { StaySummaryModal } from "./components/StaySummaryModal.tsx";
import { ErrorPopup } from "./components/ErrorPopup.tsx";

const TABS = [
  ["planning", "Planning"],
  ["calendar", "Réservation"],
  ["stays", "Mes séjours"],
  ["household", "Mon foyer"]
] as const;

export function App() {
  const app = useApp();

  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) initApp(session.user);
      else setApp({ user: null });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const hidden = (...tabs: string[]) => (tabs.includes(app.tab) ? "" : "hidden");

  return (
    <>
      <header>
        <div class="brand-wrap">
          <svg class="brand-logo" viewBox="0 0 84 64" fill="none" aria-hidden="true">
            <path d="M5 42C13 33 19 20 26 20C32 20 36 30 42 29C48 28 54 15 62 16C69 17 74 31 79 42" stroke="#5b21b6" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" opacity="0.68" />
            <path d="M10 42C17 35 21 26 26 26C31 26 35 34 41 33" stroke="#6d28d9" stroke-width="1.3" stroke-linecap="round" opacity="0.45" />
            <path d="M18 48V34L29 25L40 34V48H18Z" fill="#4c1d95" fill-opacity="0.22" stroke="#6d28d9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M27 48V40H31V48" stroke="#6d28d9" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="48" cy="36.5" r="2.7" fill="#6d28d9" fill-opacity="0.85" />
            <path d="M44.5 48C44.8 43.2 46 40.5 48 40.5C50 40.5 51.2 43.2 51.5 48" stroke="#6d28d9" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="56.5" cy="38" r="2.3" fill="#5b21b6" fill-opacity="0.78" />
            <path d="M53.5 48C53.8 44 54.8 41.8 56.5 41.8C58.2 41.8 59.2 44 59.5 48" stroke="#5b21b6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M5 48.5C28 48 54 48.8 79 48.2" stroke="#6d28d9" stroke-width="1.8" stroke-linecap="round" opacity="0.55" />
          </svg>
          <h1>On est complet !</h1>
        </div>
        {app.user && (
          <div>
            <span style="margin-right:10px;font-size:0.86rem;color:var(--text-muted);">{app.user.email}</span>
            <button class="secondary small" onClick={signOut}>Déconnexion</button>
          </div>
        )}
      </header>

      <div class="container">
        {app.flash && <div class="message ok">{app.flash}</div>}

        {!app.user ? (
          <Auth />
        ) : (
          <main>
            <div class="tabs">
              {TABS.map(([id, label]) => (
                <button
                  key={id}
                  class={`tab-btn ${app.tab === id ? "active" : "secondary"}`}
                  onClick={() => switchTab(id)}
                >{label}</button>
              ))}
            </div>

            <div class={`card tint-turquoise ${hidden("planning", "calendar")}`}>
              <label for="house-select">Maison</label>
              <select id="house-select" value={app.houseId} onChange={e => changeHouse(e.currentTarget.value)}>
                {app.houses.map(house => (
                  <option key={house.id} value={house.id}>{house.name}</option>
                ))}
              </select>
            </div>

            {/* Les onglets restent montés (cachés) pour garder le formulaire en cours. */}
            <div class={hidden("planning")}><Planning /></div>
            <div class={hidden("calendar")}><Reservation /></div>
            <div class={hidden("stays")}><MyStays /></div>
            <div class={hidden("household")}><Household /></div>
          </main>
        )}
      </div>

      <DayPopover />
      <StaySummaryModal />
      <ErrorPopup />
    </>
  );
}
