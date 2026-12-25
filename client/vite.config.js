import { copyFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// GitHub Pages answers addresses it does not know, such as /trace/12, with 404.html. That page is the app too.
const answerEveryAddress = { name: "answer-every-address", apply: "build", writeBundle: ({ dir }) => copyFileSync(`${dir}/index.html`, `${dir}/404.html`) };

export default defineConfig({
  base: process.env.BASE_PATH || "/", // the folder the site is served from, such as /securechain/
  plugins: [react(), answerEveryAddress],
  server: { port: 5173 },
  build: {
    assetsInlineLimit: 0, // keeps font files out of the stylesheet, so only the ones a page needs are fetched
    // Libraries change far less often than the app, so they get files of their own that browsers can keep.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: "ethers", test: /node_modules[\\/](ethers|@noble|@adraffy)/ }, { name: "react", test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ }] } } },
  },
  test: {
    environment: "jsdom",
    globalSetup: "./test/compile.js",
    setupFiles: "./test/setup.js",
    css: false,
    testTimeout: 20_000,
    env: { VITE_CHAIN_ID: "31337", VITE_RPC_URL: "", VITE_GOOGLE_MAPS_API_KEY: "" }, // the tests ignore your .env.local
  },
});
