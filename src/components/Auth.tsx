import { useState } from "preact/hooks";
import { signIn, signUp } from "../lib/state.ts";

export function Auth() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  return (
    <section class="card tint-violet">
      <h2>Connexion ou création de compte</h2>
      <p style="color:var(--text-muted);font-size:0.9rem;margin-top:0;">
        Un seul compte par couple ou membre adulte. Votre session reste active sur cet appareil.
      </p>
      <div class="row">
        <div class="col">
          <label for="auth-email">Adresse e-mail</label>
          <input
            id="auth-email"
            type="email"
            placeholder="prenom@exemple.fr"
            value={email}
            onInput={e => setEmail(e.currentTarget.value)}
          />
        </div>
        <div class="col">
          <label for="auth-password">Mot de passe (6 caractères min.)</label>
          <div style="position:relative;">
            <input
              id="auth-password"
              // Les types de Preact 11 refusent une union « text | password » : cast volontaire.
              type={(showPassword ? "text" : "password") as "text"}
              placeholder="••••••••"
              style="padding-right:42px;"
              value={password}
              onInput={e => setPassword(e.currentTarget.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              aria-label="Afficher le mot de passe"
              title="Afficher / masquer le mot de passe"
              style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:transparent;color:var(--text-violet);padding:4px 6px;display:flex;align-items:center;box-shadow:none;"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                {showPassword ? (
                  <>
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </>
                ) : (
                  <>
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;">
        <button onClick={() => signIn(email.trim(), password)}>Se connecter</button>
        <button class="secondary" onClick={() => signUp(email.trim(), password)}>Créer un compte</button>
      </div>
    </section>
  );
}
