<script lang="ts">
  import { app } from "../lib/state.svelte.ts";

  const close = () => (app.error = "");
</script>

{#if app.error}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="error-popup-backdrop" onclick={close}>
    <div class="error-popup-card" onclick={e => e.stopPropagation()}>
      <div class="error-popup-title">Attention</div>
      <p style="margin:0 0 14px;font-size:0.92rem;">{app.error}</p>
      <button type="button" class="danger small" onclick={close}>OK</button>
    </div>
  </div>
{/if}
