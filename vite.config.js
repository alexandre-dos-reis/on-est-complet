import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({
  // Chemins relatifs : le build fonctionne aussi servi depuis un sous-dossier.
  base: "./",
  plugins: [svelte()]
});
