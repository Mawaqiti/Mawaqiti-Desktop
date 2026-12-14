<script lang="ts" module>
  export interface Place {
    name: string;
    country?: string;
    country_code?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
  }
</script>

<script lang="ts">
  import { LoaderCircle, MapPin, Search } from "@lucide/svelte";
  import { DICT, i18n } from "#lib/i18n.svelte.js";

  let {
    onpick,
    oncancel,
    autofocus = false,
    large = false,
  }: { onpick: (p: Place) => void; oncancel?: () => void; autofocus?: boolean; large?: boolean } = $props();

  const t = $derived(DICT[i18n.lang]);
  let input: HTMLInputElement;
  let query = $state("");
  let results = $state<Place[]>([]);
  let active = $state(0);
  let status = $state<"idle" | "loading" | "empty" | "error">("idle");
  let timer: ReturnType<typeof setTimeout>;
  let seq = 0;

  $effect(() => {
    if (autofocus) input.focus();
  });

  function search() {
    clearTimeout(timer);
    const q = query.trim();
    if (q.length < 2) {
      results = [];
      status = "idle";
      return;
    }
    status = "loading";
    timer = setTimeout(async () => {
      const id = ++seq;
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=${i18n.lang}&name=${encodeURIComponent(q)}`);
        const list: Place[] = (await r.json()).results ?? [];
        if (id !== seq) return; // a newer search is in flight
        results = list;
        active = 0;
        status = list.length ? "idle" : "empty";
      } catch {
        if (id === seq) status = "error";
      }
    }, 250);
  }

  function choose(p: Place) {
    query = "";
    results = [];
    status = "idle";
    onpick(p);
  }

  function onkeydown(e: KeyboardEvent) {
    const n = results.length;
    if (e.key === "ArrowDown" && n) active = (active + 1) % n;
    else if (e.key === "ArrowUp" && n) active = (active - 1 + n) % n;
    else if (e.key === "Enter" && n) choose(results[active]);
    else if (e.key === "Escape") {
      e.stopPropagation(); // don't also leave the Settings page
      if (n || query) {
        query = "";
        results = [];
        status = "idle";
      } else oncancel?.();
    } else return;
    e.preventDefault();
  }

  const open = $derived(results.length > 0 || status === "empty" || status === "error");
</script>

<div class="relative">
  <Search class="pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted {large ? 'start-5 size-5' : 'start-3.5 size-4'}" />
  <input
    bind:this={input}
    bind:value={query}
    oninput={search}
    {onkeydown}
    role="combobox"
    aria-label={t.searchCity}
    aria-expanded={open}
    aria-controls="city-results"
    aria-autocomplete="list"
    aria-activedescendant={results.length ? `city-${active}` : undefined}
    autocomplete="off"
    spellcheck="false"
    placeholder={t.searchCity}
    class="glass w-full text-fg outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/60
      {large ? 'rounded-2xl py-4 ps-13 pe-12 text-lg' : 'rounded-xl py-2.5 ps-10 pe-10 text-[14px]'}"
  />
  {#if status === "loading"}
    <LoaderCircle class="absolute top-1/2 -translate-y-1/2 animate-spin text-muted {large ? 'end-5 size-5' : 'end-3.5 size-4'}" />
  {/if}

  {#if open}
    <div
      class="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl bg-panel p-1.5 shadow-[inset_0_0_0_1px_var(--edge),0_24px_60px_-20px_rgb(0_0_0/0.6)] backdrop-blur-2xl animate-pop"
    >
      {#if results.length}
        <ul id="city-results" role="listbox" aria-label={t.cities}>
          {#each results as r, i}
            <!-- svelte-ignore a11y_click_events_have_key_events (keyboard handled on the input) -->
            <li
              id="city-{i}"
              role="option"
              aria-selected={i === active}
              onclick={() => choose(r)}
              onmouseenter={() => (active = i)}
              class="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 {i === active ? 'bg-accent/12' : ''}"
            >
              <MapPin class="size-4 shrink-0 {i === active ? 'text-accent' : 'text-muted'}" />
              <span class="min-w-0">
                <span class="block truncate font-medium">{r.name}</span>
                <span class="block truncate text-xs text-muted">{[r.admin1, r.country].filter(Boolean).join(", ")}</span>
              </span>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="px-3 py-2.5 text-sm text-muted">
          {status === "empty" ? t.noCity : t.searchFailed}
        </p>
      {/if}
    </div>
  {/if}
</div>
