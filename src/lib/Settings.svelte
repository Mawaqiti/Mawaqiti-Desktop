<script lang="ts">
  import { ChevronDown, MapPin, Search } from "@lucide/svelte";
  import { METHODS, type Settings } from "$lib/prayer";

  interface Place { name: string; country?: string; admin1?: string; latitude: number; longitude: number }

  let {
    open = $bindable(false),
    settings,
    onsave,
  }: { open: boolean; settings: Settings | null; onsave: (s: Settings) => void } = $props();

  const DEFAULTS: Settings = { city: "", lat: 0, lng: 0, method: "MuslimWorldLeague", madhab: "shafi" };
  const MADHABS = [["shafi", "Standard"], ["hanafi", "Hanafi"]] as const;

  let dialog: HTMLDialogElement;
  let draft = $state<Settings>({ ...DEFAULTS });
  let query = $state("");
  let results = $state<Place[]>([]);
  let searchError = $state("");
  let timer: ReturnType<typeof setTimeout>;

  // Native <dialog>: focus trap, Esc and top layer for free.
  $effect(() => {
    if (open && !dialog.open) {
      draft = { ...(settings ?? DEFAULTS) };
      query = "";
      results = [];
      searchError = "";
      dialog.showModal();
    } else if (!open && dialog.open) dialog.close();
  });

  function search() {
    clearTimeout(timer);
    searchError = "";
    timer = setTimeout(async () => {
      if (query.trim().length < 2) return (results = []);
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=5&name=${encodeURIComponent(query.trim())}`);
        results = (await r.json()).results ?? [];
        if (!results.length) searchError = "No matching city";
      } catch {
        searchError = "Search failed. Check your connection.";
      }
    }, 300);
  }

  function pick(p: Place) {
    draft.city = [p.name, p.country].filter(Boolean).join(", ");
    draft.lat = p.latitude;
    draft.lng = p.longitude;
    results = [];
    query = "";
  }

  function save() {
    onsave({ ...draft });
    open = false;
  }

  const field = "glass w-full rounded-xl py-2.5 text-[14px] text-fg outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/60";
</script>

<dialog
  bind:this={dialog}
  onclose={() => (open = false)}
  oncancel={(e) => !settings && e.preventDefault()}
  aria-labelledby="settings-title"
  class="m-auto w-[min(460px,calc(100vw-2rem))] rounded-3xl bg-panel p-0 text-fg shadow-[inset_0_1px_0_0_var(--sheen),inset_0_0_0_1px_var(--edge),0_30px_80px_-20px_rgb(0_0_0/0.55)] backdrop-blur-2xl backdrop-saturate-150 backdrop:bg-black/15 backdrop:backdrop-blur-[2px] open:animate-pop"
>
  <div class="grid gap-6 p-6 sm:p-7">
    <header>
      <h2 id="settings-title" class="font-display text-[22px] font-semibold tracking-tight">
        {settings ? "Settings" : "Welcome to Mawaqiti"}
      </h2>
      <p class="mt-1 text-sm text-muted">Times are calculated on your device. Only the city search goes online.</p>
    </header>

    <div class="grid gap-2">
      <label for="city" class="text-xs font-medium tracking-wide text-muted uppercase">City</label>
      <div class="relative">
        <Search class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
        <input id="city" class="{field} pr-3 pl-10" bind:value={query} oninput={search} placeholder="Search for your city…" autocomplete="off" />
      </div>
      {#if results.length}
        <ul class="glass grid gap-0.5 rounded-xl p-1.5">
          {#each results as r}
            <li>
              <button
                type="button"
                onclick={() => pick(r)}
                class="grid w-full rounded-lg px-3 py-2 text-left transition hover:bg-accent/10 focus-visible:bg-accent/10 focus-visible:outline-none"
              >
                <span class="font-medium">{r.name}</span>
                <span class="text-xs text-muted">{[r.admin1, r.country].filter(Boolean).join(", ")}</span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
      {#if searchError}<p class="text-sm text-muted">{searchError}</p>{/if}
      {#if draft.city}
        <p class="inline-flex items-center gap-1.5 text-sm font-medium text-accent"><MapPin class="size-4" />{draft.city}</p>
      {/if}
    </div>

    <div class="grid gap-2">
      <label for="method" class="text-xs font-medium tracking-wide text-muted uppercase">Calculation method</label>
      <div class="relative">
        <select id="method" class="{field} appearance-none pr-10 pl-3.5" bind:value={draft.method}>
          {#each Object.entries(METHODS) as [k, v]}<option value={k}>{v}</option>{/each}
        </select>
        <ChevronDown class="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" />
      </div>
    </div>

    <div class="grid gap-2">
      <span id="asr-label" class="text-xs font-medium tracking-wide text-muted uppercase">Asr time</span>
      <div role="radiogroup" aria-labelledby="asr-label" class="glass relative grid grid-cols-2 rounded-xl p-1">
        <span
          aria-hidden="true"
          class="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-accent shadow-[0_4px_16px_-4px_var(--accent)] transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)]"
          class:translate-x-full={draft.madhab === "hanafi"}
        ></span>
        {#each MADHABS as [value, label]}
          <button
            type="button"
            role="radio"
            aria-checked={draft.madhab === value}
            onclick={() => (draft.madhab = value)}
            class="relative rounded-lg py-2 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:outline-none {draft.madhab === value ? 'text-on-accent' : 'text-muted hover:text-fg'}"
          >
            {label}
          </button>
        {/each}
      </div>
      <p class="text-xs text-muted">Standard: Shafi'i, Maliki, Hanbali. Hanafi: later Asr.</p>
    </div>

    <footer class="flex justify-end gap-2">
      {#if settings}
        <button type="button" onclick={() => (open = false)} class="rounded-xl px-5 py-2.5 text-sm font-semibold text-muted transition hover:bg-surface hover:text-fg">Cancel</button>
      {/if}
      <button
        type="button"
        disabled={!draft.city}
        onclick={save}
        class="rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-on-accent shadow-[0_8px_24px_-8px_var(--accent)] transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-panel focus-visible:outline-none disabled:opacity-40 disabled:shadow-none"
      >
        Save
      </button>
    </footer>
  </div>
</dialog>
