import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

export default defineConfig({
  // Chemins relatifs : le build fonctionne aussi servi depuis un sous-dossier.
  base: "./",
  plugins: [preact()]
});
