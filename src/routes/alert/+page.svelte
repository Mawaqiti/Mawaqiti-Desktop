<script lang="ts">
  import { Effect, getCurrentWindow } from "@tauri-apps/api/window";
  import { onMount } from "svelte";
  import { X } from "@lucide/svelte";
  import type { Alert } from "#lib/prayer.js";
  import { DICT, fmt, i18n } from "#lib/i18n.svelte.js";
  import { ICONS } from "#lib/ui.js";

  // Injected by Rust; the fallback lets you preview the design at /alert in a browser.
  const a: Alert = (window as unknown as { __ALERT__?: Alert }).__ALERT__ ?? { at: Date.now() + 5 * 60_000, prayer: "asr", soon: true };
  const ms = a.soon ? 15_000 : 30_000;
  const tone = a.soon ? "var(--warn)" : "var(--accent)";
  const Icon = ICONS[a.prayer];
  const t = DICT[i18n.lang];
  const prayerAt = new Date(a.soon ? a.at + 5 * 60_000 : a.at); // "soon" alerts fire 5 min early
  const win = getCurrentWindow();
  const close = () => win.close().catch(() => {});

  // The window is created invisible. Once this content is painted, switch on the glass and shadow together
  // and fade the content in place. Sliding inside an already-visible window looks clipped.
  let ready = $state(false);
  document.documentElement.style.background = "transparent"; // no bare tint before the blur exists
  onMount(() => {
    requestAnimationFrame(async () => {
      await Promise.all([win.setEffects({ effects: [Effect.Acrylic] }), win.setShadow(true)]).catch(() => {});
      document.documentElement.style.background = "";
      ready = true;
      setTimeout(close, ms);
    });
  });
</script>

<button
  onclick={close}
  aria-label={t.dismiss}
  class="group relative flex h-screen w-screen items-center gap-3.5 overflow-hidden ps-4 pe-5 text-start text-fg transition-opacity duration-150 motion-reduce:transition-none {ready ? 'opacity-100' : 'opacity-0'}"
>
  <span
    class="grid size-11 shrink-0 place-items-center rounded-xl"
    style:color={tone}
    style:background="color-mix(in srgb, {tone} 15%, transparent)"
  >
    <Icon class="size-5" />
  </span>

  <span class="min-w-0 flex-1">
    <span class="flex items-baseline justify-between gap-3">
      <strong class="truncate font-display text-[17px] font-semibold">{t.prayers[a.prayer]}</strong>
      <span class="shrink-0 font-display text-[15px] font-semibold tabular-nums">{fmt(prayerAt)}</span>
    </span>
    <span class="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
      <span class="size-1.5 rounded-full" style:background={tone}></span>
      {a.soon ? t.inFive : t.itsTime}
    </span>
  </span>

  <X class="absolute end-2.5 top-2.5 size-3.5 text-muted opacity-0 transition group-hover:opacity-100" />

  <!-- Time left before auto-dismiss -->
  <span
    aria-hidden="true"
    class="absolute inset-x-0 bottom-0 h-[2px] origin-left opacity-70 motion-reduce:hidden rtl:origin-right"
    style:background={tone}
    style:animation={ready ? `drain ${ms}ms linear forwards` : "none"}
  ></span>
</button>
