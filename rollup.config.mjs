import { readFileSync } from "node:fs";
import resolve from "@rollup/plugin-node-resolve";
import esbuild from "rollup-plugin-esbuild";
import terser from "@rollup/plugin-terser";

const dev = process.env.ROLLUP_WATCH;

/** Intègre les images importées dans le bundle sous forme de data URI. */
const inlineImages = () => ({
  name: "inline-images",
  load(id) {
    const ext = id.match(/\.(webp|png|svg)$/)?.[1];
    if (!ext) return null;
    const mime = ext === "svg" ? "image/svg+xml" : `image/${ext}`;
    return `export default "data:${mime};base64,${readFileSync(id).toString("base64")}";`;
  },
});

export default {
  input: "src/tone-card.ts",
  output: { file: "dist/tone-card.js", format: "es", sourcemap: !!dev },
  plugins: [
    inlineImages(),
    resolve(dev ? { exportConditions: ["development"] } : {}),
    // Transpilation seule : les types sont vérifiés par `tsc --noEmit` (TypeScript 7).
    esbuild({ target: "es2021", tsconfig: "tsconfig.json" }),
    !dev && terser({ format: { comments: false } }),
  ],
};
