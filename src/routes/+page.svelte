<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
  import { ArrowLeft, MapPin, Maximize2, Minimize2, Minus, Settings2, X } from "@lucide/svelte";
  import { onMount } from "svelte";
  import { LABELS, PRAYERS, alertSchedule, fmt, loadSettings, nextPrayer, recommendedMethod, saveSettings, timesFor, type Settings } from "$lib/prayer";
  import { ICONS, enter, spotlight } from "$lib/ui";
  import Rolling from "$lib/Rolling.svelte";
  import SettingsPage from "$lib/SettingsPage.svelte";
  import CitySearch, { type Place } from "$lib/CitySearch.svelte";
  import { fly } from "svelte/transition";

  const COMPACT = [400, 640] as const;
  const EXPANDED = [1040, 660] as const;

  let settings = $state<Settings | null>(loadSettings());
  let view = $state<"home" | "settings">("home");
  let now = $state(new Date());
  let width = $state(EXPANDED[0]);
  const wide = $derived(width >= 768); // matches Tailwind's `md:`

  // `day` only changes at midnight, so everything derived from it recomputes once a day.
  const day = $derived(now.toDateString());
  const times = $derived(settings ? timesFor(settings, new Date(day)) : null);
  const next = $derived(settings ? nextPrayer(settings, now) : null);
  const left = $derived(next ? next.at.getTime() - now.getTime() : 0);
  const gregorian = $derived(new Date(day).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }));
  const hijri = $derived(
    new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(new Date(day)),
  );

  // Timeline spans Fajr→Isha.
  const pct = (d: Date) =>
    times ? Math.min(100, Math.max(0, ((+d - +times.fajr) / (+times.isha - +times.fajr)) * 100)) : 0;

  // Hand the next two days of alerts to Rust; refreshed daily and on settings change.
  $effect(() => {
    void day;
    if (settings) invoke("set_schedule", { alerts: alertSchedule(settings, new Date()) });
  });

  onMount(() => {
    const id = setInterval(() => (now = new Date()), 1000);
    return () => clearInterval(id);
  });

  const hms = (ms: number) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
  };
  const inWords = (ms: number) => {
    const m = Math.ceil(ms / 60_000);
    return m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)}h ${m % 60}m`;
  };

  const win = getCurrentWindow();
  async function toggleSize() {
    await win.unmaximize();
    const [w, h] = wide ? COMPACT : EXPANDED;
    await win.setSize(new LogicalSize(w, h));
  }

  function save(s: Settings) {
    settings = s;
    saveSettings(s);
  }

  // First run: one city pick sets everything up, with the method recommended for its country.
  function start(p: Place) {
    save({
      city: [p.name, p.country].filter(Boolean).join(", "),
      lat: p.latitude,
      lng: p.longitude,
      country: p.country_code,
      method: recommendedMethod(p.country_code),
      madhab: "shafi",
    });
  }

  const tb = "grid size-8 place-items-center rounded-lg text-muted transition hover:bg-surface hover:text-fg focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:outline-none";
</script>

<svelte:window bind:innerWidth={width} onkeydown={(e) => e.key === "Escape" && view === "settings" && (view = "home")} />

<div class="flex h-screen flex-col overflow-hidden">
  <!-- Custom title bar: the whole strip drags the window; icons let clicks through to it. -->
  <header data-tauri-drag-region class="flex h-11 shrink-0 items-center gap-1.5 pr-1.5 pl-2">
    {#if view === "settings"}
      <button class={tb} onclick={() => (view = "home")} aria-label="Back" title="Back (Esc)"><ArrowLeft class="size-4" /></button>
    {:else}
      <span class="pointer-events-none grid size-8 place-items-center">
        <svg class="size-4 text-accent" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M14.5 3.2A9 9 0 1 0 20.8 15 7.2 7.2 0 0 1 14.5 3.2z" />
        </svg>
      </span>
    {/if}
    <span class="pointer-events-none text-[13px] font-semibold tracking-wide">Mawaqiti</span>
    <div class="ml-auto flex items-center gap-1">
      <button class={tb} onclick={toggleSize} aria-label={wide ? "Compact view" : "Expanded view"} title={wide ? "Compact view" : "Expanded view"}>
        {#if wide}<Minimize2 class="size-4" />{:else}<Maximize2 class="size-4" />{/if}
      </button>
      {#if settings && view === "home"}
        <button class={tb} onclick={() => (view = "settings")} aria-label="Settings" title="Settings"><Settings2 class="size-4" /></button>
      {/if}
      <button class={tb} onclick={() => win.minimize()} aria-label="Minimize" title="Minimize"><Minus class="size-4" /></button>
      <button class="{tb} hover:bg-red-500/90 hover:text-white" onclick={() => win.close()} aria-label="Close to tray" title="Close to tray">
        <X class="size-4" />
      </button>
    </div>
  </header>

  {#if settings && view === "settings"}
    <SettingsPage {settings} onchange={save} />
  {:else if settings && times && next}
    {@const NextIcon = ICONS[next.prayer]}
    <main in:fly={enter} class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3 md:grid md:grid-cols-[1.2fr_1fr] md:gap-5 md:overflow-visible md:px-5 md:pb-5">
      <!-- Hero -->
      <section class="glass relative flex shrink-0 flex-col overflow-hidden rounded-3xl p-5 md:p-9">
        <div aria-hidden="true" class="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full bg-accent/20 blur-3xl"></div>
        <NextIcon aria-hidden="true" class="pointer-events-none absolute -right-6 -bottom-6 size-44 text-accent/[0.07] md:size-72" strokeWidth={1} />

        <div class="relative flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted">
          <button
            onclick={() => (view = "settings")}
            class="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-fg transition hover:brightness-110"
            title="Change location"
          >
            <MapPin class="size-3.5 text-accent" />{settings.city}
          </button>
          <span>{gregorian}</span>
          <span class="text-accent/80">{hijri}</span>
        </div>

        <div class="relative mt-6 md:mt-auto md:pt-10">
          <p class="text-xs font-semibold tracking-[0.22em] text-accent uppercase">Next prayer</p>
          <h1 class="mt-1 font-display text-5xl font-semibold tracking-tight md:text-7xl">{LABELS[next.prayer]}</h1>
          <p class="mt-2 text-muted">
            at <span class="font-medium text-fg">{fmt(next.at)}</span>{#if next.at.toDateString() !== day}&nbsp;· tomorrow{/if}
          </p>
          <div class="mt-5 font-display text-[3.25rem] font-semibold tracking-tight tabular-nums md:mt-7 md:text-[6rem]">
            <Rolling value={hms(left)} />
          </div>
        </div>

        {#if wide}
          <!-- Day timeline -->
          <div class="relative mt-10 h-12" aria-hidden="true">
            <div class="absolute inset-x-0 top-[5px] h-[3px] rounded-full bg-surface"></div>
            <div
              class="absolute top-[5px] left-0 h-[3px] rounded-full bg-accent shadow-[0_0_12px_var(--accent)]"
              style:width="{pct(now)}%"
            ></div>
            {#each PRAYERS.filter((p) => p !== "sunrise") as p}
              {@const done = times[p] <= now}
              <div class="absolute top-0 flex -translate-x-1/2 flex-col items-center" style:left="{pct(times[p])}%">
                <span class="size-[13px] rounded-full ring-[3px] ring-[var(--tint)] {done ? 'bg-accent' : 'bg-muted/40'}"></span>
                <span class="mt-2 text-[11px] font-medium {p === next.prayer ? 'text-accent' : 'text-muted'}">{LABELS[p]}</span>
              </div>
            {/each}
          </div>
        {/if}
      </section>

      <!-- Prayer list -->
      <ul class="grid shrink-0 content-start gap-2 md:min-h-0 md:gap-2.5 md:overflow-y-auto">
        {#each PRAYERS as p}
          {@const Icon = ICONS[p]}
          {@const isNext = p === next.prayer}
          {@const passed = !isNext && times[p] < now}
          <li
            use:spotlight
            class="glass spot relative flex items-center gap-4 rounded-2xl px-4 py-3 transition md:py-[18px]
              {isNext ? 'shadow-[0_0_0_1px_color-mix(in_srgb,var(--accent)_45%,transparent),0_12px_40px_-14px_var(--accent)]' : ''}"
          >
            <span class="grid size-10 shrink-0 place-items-center rounded-xl {isNext ? 'bg-accent text-on-accent' : 'bg-surface text-muted'}">
              <Icon class="size-5" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block font-semibold {passed || p === 'sunrise' ? 'text-muted' : ''}">{LABELS[p]}</span>
              <span class="block text-xs {isNext ? 'text-accent' : 'text-muted'}">
                {#if isNext}{inWords(left)}{:else if p === "sunrise"}End of Fajr{:else if passed}Passed{:else}Upcoming{/if}
              </span>
            </span>
            <time class="font-display text-xl font-semibold tabular-nums md:text-2xl {passed || p === 'sunrise' ? 'text-muted' : ''}">
              {fmt(times[p])}
            </time>
          </li>
        {/each}
      </ul>
    </main>
  {:else}
    <main in:fly={enter} class="relative grid flex-1 place-items-center overflow-hidden p-6">
      <div aria-hidden="true" class="pointer-events-none absolute top-0 left-1/2 size-[30rem] -translate-x-1/2 rounded-full bg-accent/15 blur-3xl"></div>
      <div class="relative w-full max-w-lg text-center">
        <span class="glass mx-auto grid size-16 place-items-center rounded-2xl text-accent shadow-[0_12px_40px_-12px_var(--accent)]">
          <svg class="size-8" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.5 3.2A9 9 0 1 0 20.8 15 7.2 7.2 0 0 1 14.5 3.2z" /></svg>
        </span>
        <h1 class="mt-7 font-display text-4xl font-semibold tracking-tight md:text-5xl">Where do you pray?</h1>
        <p class="mt-3 text-muted">Pick your city and you're set. Times are calculated right on your PC.</p>
        <div class="mt-9 text-left"><CitySearch large autofocus onpick={start} /></div>
        <p class="mt-5 text-xs text-muted">The calculation method is picked for your country. You can change it in Settings.</p>
      </div>
    </main>
  {/if}
</div>
