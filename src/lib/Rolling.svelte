<!-- Odometer-style digits: each digit is a 0-9 strip slid into place (GPU transform only). -->
<script lang="ts">
  let { value }: { value: string } = $props();
</script>

<!-- Always left-to-right: hh:mm:ss must not flip in Arabic. -->
<span class="inline-flex leading-none" dir="ltr">
  <span class="sr-only">{value}</span>
  {#each value.split("") as ch, i (i)}
    {#if ch >= "0" && ch <= "9"}
      <span aria-hidden="true" class="inline-block h-[1em] overflow-hidden">
        <span
          class="flex flex-col transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none"
          style:transform="translateY(-{ch}em)"
        >
          {#each "0123456789" as d}<span class="h-[1em]">{d}</span>{/each}
        </span>
      </span>
    {:else}
      <span aria-hidden="true" class="opacity-40">{ch}</span>
    {/if}
  {/each}
</span>
