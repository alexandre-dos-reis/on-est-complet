<script lang="ts">
  import { app, saveProfile, addHouseholdMember, deleteHouseholdMember } from "../lib/state.svelte.ts";
  import { MEMBER_LABELS } from "../lib/format.ts";
  import type { MemberType } from "../lib/types.ts";

  let memberName = $state("");
  let memberType: MemberType = $state("adult");

  async function add() {
    if (await addHouseholdMember(memberName.trim(), memberType)) memberName = "";
  }
</script>

<section class="card tint-turquoise">
  <h2>Mon foyer</h2>
  <div class="row" style="margin-bottom:14px;">
    <div class="col">
      <label for="account-name">Nom du compte / foyer (ex. Clo & Mika)</label>
      <input id="account-name" type="text" placeholder="Clo & Mika" bind:value={app.accountName} />
    </div>
    <div class="col" style="align-self:flex-end;">
      <button onclick={() => saveProfile(app.accountName.trim())}>Enregistrer le nom</button>
    </div>
  </div>

  <h3>Ajouter une personne à mon foyer</h3>
  <div class="row">
    <div class="col">
      <label for="member-name">Prénom</label>
      <input id="member-name" type="text" placeholder="Prénom" bind:value={memberName} />
    </div>
    <div class="col">
      <label for="member-type">Catégorie</label>
      <select id="member-type" bind:value={memberType}>
        <option value="adult">Adulte</option>
        <option value="child">Enfant</option>
        <option value="baby">Bébé</option>
      </select>
    </div>
    <div class="col" style="align-self:flex-end;">
      <button onclick={add}>Ajouter</button>
    </div>
  </div>

  <div style="margin-top:16px;">
    {#each app.members as m (m.id)}
      <div class="stay-item house-a" style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <strong>{m.first_name}</strong>
          <span class="badge account">{MEMBER_LABELS[m.member_type] || m.member_type}</span>
        </div>
        <button class="danger small" onclick={() => deleteHouseholdMember(m.id)}>Supprimer</button>
      </div>
    {:else}
      <p style="color:var(--text-muted);">Aucune personne enregistrée pour l'instant.</p>
    {/each}
  </div>
</section>
