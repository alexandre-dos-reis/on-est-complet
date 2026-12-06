import { For, Show, createSignal } from "solid-js";
import { app, setApp, saveProfile, addHouseholdMember, deleteHouseholdMember } from "../lib/state.ts";
import { MEMBER_LABELS } from "../lib/format.ts";
import type { MemberType } from "../lib/types.ts";

export function Household() {
  const [memberName, setMemberName] = createSignal("");
  const [memberType, setMemberType] = createSignal<MemberType>("adult");

  async function add() {
    if (await addHouseholdMember(memberName().trim(), memberType())) setMemberName("");
  }

  return (
    <section class="card tint-turquoise">
      <h2>Mon foyer</h2>
      <div class="row" style="margin-bottom:14px;">
        <div class="col">
          <label for="account-name">Nom du compte / foyer (ex. Clo & Mika)</label>
          <input
            id="account-name"
            type="text"
            placeholder="Clo & Mika"
            value={app.accountName}
            onInput={e => { const v = e.currentTarget.value; setApp(s => { s.accountName = v; }); }}
          />
        </div>
        <div class="col" style="align-self:flex-end;">
          <button onClick={() => saveProfile(app.accountName.trim())}>Enregistrer le nom</button>
        </div>
      </div>

      <h3>Ajouter une personne à mon foyer</h3>
      <div class="row">
        <div class="col">
          <label for="member-name">Prénom</label>
          <input
            id="member-name"
            type="text"
            placeholder="Prénom"
            value={memberName()}
            onInput={e => setMemberName(e.currentTarget.value)}
          />
        </div>
        <div class="col">
          <label for="member-type">Catégorie</label>
          <select id="member-type" value={memberType()} onChange={e => setMemberType(e.currentTarget.value as MemberType)}>
            <option value="adult">Adulte</option>
            <option value="child">Enfant</option>
            <option value="baby">Bébé</option>
          </select>
        </div>
        <div class="col" style="align-self:flex-end;">
          <button onClick={add}>Ajouter</button>
        </div>
      </div>

      <div style="margin-top:16px;">
        <For each={app.members} fallback={<p style="color:var(--text-muted);">Aucune personne enregistrée pour l'instant.</p>}>
          {m => (
            <div class="stay-item house-a" style="display:flex;justify-content:space-between;align-items:center;">
              <div>
                <strong>{m.first_name}</strong>
                <span class="badge account">{MEMBER_LABELS[m.member_type] || m.member_type}</span>
              </div>
              <button class="danger small" onClick={() => deleteHouseholdMember(m.id)}>Supprimer</button>
            </div>
          )}
        </For>
      </div>
    </section>
  );
}
