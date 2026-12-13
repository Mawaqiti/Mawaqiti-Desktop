<script lang="ts">
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { X } from "@lucide/svelte";
  import type { Alert } from "$lib/prayer";
  import { DICT, fmt, i18n } from "$lib/i18n.svelte";
  import { ICONS } from "$lib/ui";

  // Injected by Rust; the fallback lets you preview the design at /alert in a browser.
  const a: Alert = (window as unknown as { __ALERT__?: Alert }).__ALERT__ ?? { at: Date.now() + 5 * 60_000, prayer: "asr", soon: true };
  const ms = a.soon ? 15_000 : 30_000;
  const tone = a.soon ? "var(--warn)" : "var(--accent)";
  const Icon = ICONS[a.prayer];
  const t = DICT[i18n.lang];
  const prayerAt = new Date(a.soon ? a.at + 5 * 60_000 : a.at); // "soon" alerts fire 5 min early
  const close = () => getCurrentWindow().close().catch(() => {});
  setTimeout(close, ms);
</script>

<button
  onclick={close}
  aria-label={t.dismiss}
  class="group relative flex h-screen w-screen animate-enter items-center gap-4 overflow-hidden px-5 text-start text-fg motion-reduce:animate-none"
>
  <span aria-hidden="true" class="absolute top-1/2 -start-12 size-36 -translate-y-1/2 rounded-full opacity-35 blur-2xl" style:background={tone}></span>

  <span class="glass relative grid size-13 shrink-0 place-items-center rounded-2xl" style:color={tone}>
    <Icon class="size-6" />
  </span>

  <span class="relative grid min-w-0 flex-1 gap-0.5">
    <span class="text-[11px] font-semibold tracking-[0.2em] uppercase" style:color={tone}>
      {a.soon ? t.inFive : t.itsTime}
    </span>
    <strong class="font-display text-xl leading-tight font-semibold">{t.prayers[a.prayer]}</strong>
    <span class="text-sm text-muted">{fmt(prayerAt)}</span>
  </span>

  <X class="relative mb-auto mt-4 size-4 shrink-0 text-muted transition group-hover:text-fg" />

  <!-- Time left before auto-dismiss -->
  <span
    aria-hidden="true"
    class="absolute bottom-0 start-0 h-[3px] w-full origin-left motion-reduce:hidden rtl:origin-right"
    style:background={tone}
    style:animation="drain {ms}ms linear forwards"
  ></span>
</button>
