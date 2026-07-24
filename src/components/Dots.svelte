<script>
  let { count, step = $bindable(0) } = $props();
</script>

<div class="dots" role="tablist" aria-label="Story steps">
  {#each Array(count) as _, i}
    <button
      type="button"
      role="tab"
      aria-label={`Step ${i + 1}`}
      aria-current={i === step ? 'true' : 'false'}
      onclick={() => (step = i)}
    ></button>
  {/each}
</div>

<style>
  .dots { display: flex; gap: .4rem; }
  .dots button {
    width: 8px; height: 8px; padding: 0; border: 0; border-radius: 50%;
    background: var(--hair); cursor: pointer; transition: background .2s, transform .2s;
  }
  .dots button[aria-current="true"] { background: var(--steel); transform: scale(1.25); }
  .dots button:focus-visible { outline: 2px solid var(--steel); outline-offset: 2px; }
</style>
