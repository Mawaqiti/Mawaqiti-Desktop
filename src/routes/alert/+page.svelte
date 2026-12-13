<script lang="ts">
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { X } from "@lucide/svelte";
  import { LABELS, type Alert } from "$lib/prayer";
  import { ICONS } from "$lib/ui";

  // Injected by Rust; the fallback lets you preview the design at /alert in a browser.
  const a: Alert = (window as unknown as { __ALERT__?: Alert }).__ALERT__ ?? { at: 0, prayer: "asr", time: "15:05", soon: true };
  const ms = a.soon ? 15_000 : 30_000;
  const tone = a.soon ? "var(--warn)" : "var(--accent)";
  const Icon = ICONS[a.prayer];
  const close = () => getCurrentWindow().close().catch(() => {});
  setTimeout(close, ms);
</script>

<button
  onclick={close}
  aria-label="Dismiss reminder"
  class="group relative flex h-screen w-screen animate-enter items-center gap-4 overflow-hidden px-5 text-left text-fg motion-reduce:animate-none"
>
  <span aria-hidden="true" class="absolute top-1/2 -left-12 size-36 -translate-y-1/2 rounded-full opacity-35 blur-2xl" style:background={tone}></span>

  <span class="glass relative grid size-13 shrink-0 place-items-center rounded-2xl" style:color={tone}>
    <Icon class="size-6" />
  </span>

  <span class="relative grid min-w-0 flex-1 gap-0.5">
    <span class="text-[11px] font-semibold tracking-[0.2em] uppercase" style:color={tone}>
      {a.soon ? "In 5 minutes" : "It's time"}
    </span>
    <strong class="font-display text-xl leading-tight font-semibold">{LABELS[a.prayer]}</strong>
    <span class="text-sm text-muted">{a.time}</span>
  </span>

  <X class="relative mb-auto mt-4 size-4 shrink-0 text-muted transition group-hover:text-fg" />

  <!-- Time left before auto-dismiss -->
  <span
    aria-hidden="true"
    class="absolute bottom-0 left-0 h-[3px] w-full origin-left motion-reduce:hidden"
    style:background={tone}
    style:animation="drain {ms}ms linear forwards"
  ></span>
</button>
