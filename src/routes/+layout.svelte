<script lang="ts">
  import "../app.css";
  import { applyAccent, loadPrefs } from "$lib/prefs";

  // Runs in every window (main and alert) before first paint.
  applyAccent(loadPrefs().accent);

  let { children } = $props();
</script>

{@render children()}
