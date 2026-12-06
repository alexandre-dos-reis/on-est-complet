import { useApp, setApp } from "../lib/state.ts";

export function ErrorPopup() {
  const { error } = useApp();
  if (!error) return null;
  const close = () => setApp({ error: "" });

  return (
    <div class="error-popup-backdrop" onClick={close}>
      <div class="error-popup-card" onClick={e => e.stopPropagation()}>
        <div class="error-popup-title">Attention</div>
        <p style="margin:0 0 14px;font-size:0.92rem;">{error}</p>
        <button type="button" class="danger small" onClick={close}>OK</button>
      </div>
    </div>
  );
}
