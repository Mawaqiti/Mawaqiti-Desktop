<script lang="ts">
  import "../app.css";
  import { applyAccent, loadPrefs } from "#lib/prefs.js";
  import { setLang } from "#lib/i18n.svelte.js";

  // Runs in every window (main and alert) before first paint.
  const prefs = loadPrefs();
  applyAccent(prefs.accent);
  setLang(prefs.language);

  let { children } = $props();
</script>

{@render children()}
