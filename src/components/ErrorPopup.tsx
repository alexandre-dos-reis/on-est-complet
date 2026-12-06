import { Show } from "solid-js";
import { app, setApp } from "../lib/state.ts";

export function ErrorPopup() {
  const close = () => setApp(s => { s.error = ""; });

  return (
    <Show when={app.error}>
      <div class="error-popup-backdrop" onClick={close}>
        <div class="error-popup-card" onClick={e => e.stopPropagation()}>
          <div class="error-popup-title">Attention</div>
          <p style="margin:0 0 14px;font-size:0.92rem;">{app.error}</p>
          <button type="button" class="danger small" onClick={close}>OK</button>
        </div>
      </div>
    </Show>
  );
}
