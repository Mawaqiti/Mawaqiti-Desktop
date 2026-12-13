<script lang="ts">
  import { Check, ChevronDown, MapPin } from "@lucide/svelte";
  import { fly } from "svelte/transition";
  import { LABELS, METHODS, PRAYERS, fmt, recommendedMethod, timesFor, type Method, type Settings } from "$lib/prayer";
  import { ACCENTS, LANGUAGES, applyAccent, loadPrefs, savePrefs, type Accent } from "$lib/prefs";
  import { ICONS, enter } from "$lib/ui";
  import CitySearch, { type Place } from "$lib/CitySearch.svelte";

  // Every change applies and saves immediately; no Save button.
  let { settings, onchange }: { settings: Settings; onchange: (s: Settings) => void } = $props();

  const MADHABS = [["shafi", "Standard"], ["hanafi", "Hanafi"]] as const;

  let prefs = $state(loadPrefs());
  let changingCity = $state(false);

  const update = (patch: Partial<Settings>) => onchange({ ...settings, ...patch });
  // Only recommend when we know the country (cities saved before it was stored have none).
  const recommended = $derived(settings.country ? recommendedMethod(settings.country) : null);
  const countryName = $derived(
    settings.country ? new Intl.DisplayNames(["en"], { type: "region" }).of(settings.country.toUpperCase()) : null,
  );
  const preview = $derived(timesFor(settings, new Date()));

  function pickCity(p: Place) {
    update({
      city: [p.name, p.country].filter(Boolean).join(", "),
      lat: p.latitude,
      lng: p.longitude,
      country: p.country_code,
      method: recommendedMethod(p.country_code),
    });
    changingCity = false;
  }

  function setAccent(a: Accent) {
    prefs.accent = a;
    savePrefs(prefs);
    applyAccent(a);
  }

  const card = "glass divide-y divide-edge rounded-2xl";
  const row = "flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-4";
  const heading = "mb-3 px-1 text-xs font-semibold tracking-[0.14em] text-muted uppercase";
  const select = "glass w-full appearance-none rounded-xl py-2.5 pr-10 pl-3.5 text-[14px] text-fg outline-none focus-visible:ring-2 focus-visible:ring-accent/60";
  const focus = "focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:outline-none";
</script>

{#snippet label(title: string, hint: string, id?: string)}
  <div class="min-w-0 flex-1">
    <p class="text-[14px] font-medium" {id}>{title}</p>
    <p class="mt-0.5 text-xs text-muted">{hint}</p>
  </div>
{/snippet}

<main class="min-h-0 flex-1 overflow-y-auto" in:fly={enter}>
  <div class="mx-auto grid max-w-5xl gap-8 px-4 pt-2 pb-10 md:grid-cols-[minmax(0,1fr)_300px] md:px-8">
    <div class="min-w-0">
      <header class="mb-7">
        <h1 class="font-display text-3xl font-semibold tracking-tight">Settings</h1>
        <p class="mt-1 text-sm text-muted">Changes are saved automatically.</p>
      </header>

      <h2 class={heading}>General</h2>
      <section class={card}>
        <div class={row}>
          {@render label("Accent color", "Highlights, the countdown and reminders.", "accent-label")}
          <div role="radiogroup" aria-labelledby="accent-label" class="flex flex-wrap gap-2.5">
            {#each Object.entries(ACCENTS) as [name, [dark, light]]}
              {@const on = prefs.accent === name}
              <button
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={name}
                title={name[0].toUpperCase() + name.slice(1)}
                onclick={() => setAccent(name as Accent)}
                style="--d: {dark}; --l: {light}"
                class="grid size-8 place-items-center rounded-full bg-[var(--l)] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition hover:scale-110 dark:bg-[var(--d)] {focus}
                  {on ? 'outline-2 outline-offset-[3px] outline-fg/70' : ''}"
              >
                {#if on}<Check class="size-4 text-on-accent" strokeWidth={3} />{/if}
              </button>
            {/each}
          </div>
        </div>
        <div class={row}>
          {@render label("Language", "More languages are coming.")}
          <div class="relative w-full sm:w-56">
            <select aria-label="Language" class={select} bind:value={prefs.language} onchange={() => savePrefs(prefs)}>
              {#each Object.entries(LANGUAGES) as [k, v]}<option value={k}>{v}</option>{/each}
              <option disabled>العربية (soon)</option>
            </select>
            <ChevronDown class="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" />
          </div>
        </div>
      </section>

      <h2 class="{heading} mt-9">Prayer times</h2>
      <section class={card}>
        <div class="px-5 py-4">
          {#if changingCity}
            <p class="mb-3 text-[14px] font-medium">Change location</p>
            <div class="flex gap-2">
              <div class="flex-1"><CitySearch autofocus onpick={pickCity} oncancel={() => (changingCity = false)} /></div>
              <button type="button" onclick={() => (changingCity = false)} class="rounded-xl px-4 text-sm font-medium text-muted transition hover:bg-surface hover:text-fg {focus}">
                Cancel
              </button>
            </div>
          {:else}
            <div class="flex items-center gap-4">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent"><MapPin class="size-5" /></span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-[14px] font-medium">{settings.city}</p>
                <p class="text-xs text-muted">{settings.lat.toFixed(2)}°, {settings.lng.toFixed(2)}°</p>
              </div>
              <button
                type="button"
                onclick={() => (changingCity = true)}
                class="glass rounded-xl px-4 py-2 text-sm font-medium transition hover:brightness-110 {focus}"
              >
                Change
              </button>
            </div>
          {/if}
        </div>

        <div class={row}>
          {@render label(
            "Calculation method",
            !recommended
              ? "Use the one your local mosque follows."
              : settings.method === recommended
                ? `Recommended for ${countryName}.`
                : `${countryName} usually uses ${METHODS[recommended]}.`,
          )}
          <div class="flex w-full items-center gap-2 sm:w-auto">
            {#if recommended && settings.method !== recommended}
              <button type="button" onclick={() => update({ method: recommended })} class="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/10 {focus}">
                Use recommended
              </button>
            {/if}
            <div class="relative w-full sm:w-64">
              <select aria-label="Calculation method" class={select} value={settings.method} onchange={(e) => update({ method: e.currentTarget.value as Method })}>
                {#each Object.entries(METHODS) as [k, v]}<option value={k}>{v}{k === recommended ? " (recommended)" : ""}</option>{/each}
              </select>
              <ChevronDown class="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" />
            </div>
          </div>
        </div>

        <div class={row}>
          {@render label("Asr time", "Standard: Shafi'i, Maliki, Hanbali. Hanafi: later Asr.", "asr-label")}
          <div role="radiogroup" aria-labelledby="asr-label" class="glass relative grid w-full grid-cols-2 rounded-xl p-1 sm:w-64">
            <span
              aria-hidden="true"
              class="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-accent shadow-[0_4px_16px_-4px_var(--accent)] transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)]"
              class:translate-x-full={settings.madhab === "hanafi"}
            ></span>
            {#each MADHABS as [value, text]}
              <button
                type="button"
                role="radio"
                aria-checked={settings.madhab === value}
                onclick={() => update({ madhab: value })}
                class="relative rounded-lg py-2 text-sm font-semibold transition-colors {focus} {settings.madhab === value ? 'text-on-accent' : 'text-muted hover:text-fg'}"
              >
                {text}
              </button>
            {/each}
          </div>
        </div>
      </section>
    </div>

    <!-- Live preview: shows the effect of every change right away -->
    <aside class="md:sticky md:top-2 md:self-start md:pt-[5.5rem]">
      <h2 class={heading}>Today with these settings</h2>
      <ul class="glass grid gap-0.5 rounded-2xl p-2">
        {#each PRAYERS as p}
          {@const Icon = ICONS[p]}
          <li class="flex items-center gap-3 rounded-xl px-3 py-2.5 {p === 'sunrise' ? 'text-muted' : ''}">
            <Icon class="size-4 text-accent" />
            <span class="flex-1 text-sm font-medium">{LABELS[p]}</span>
            {#key preview[p].getTime()}
              <time class="font-display text-[15px] font-semibold tabular-nums" in:fly={{ y: -6, duration: 220 }}>{fmt(preview[p])}</time>
            {/key}
          </li>
        {/each}
      </ul>
      <p class="mt-3 px-1 text-xs text-muted">Reminders come 5 minutes before each prayer, and at the time.</p>
    </aside>
  </div>
</main>
