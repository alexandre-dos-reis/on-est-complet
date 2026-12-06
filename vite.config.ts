import { defineConfig } from "vite";
import solid from "@solidjs/vite-plugin";

export default defineConfig({
  // Chemins relatifs : le build fonctionne aussi servi depuis un sous-dossier.
  base: "./",
  plugins: [solid()]
});
