<script>
  import { onMount } from 'svelte';
  import { createYieldCurve } from '../lib/yieldCurve.js';

  let { view = 'perspective' } = $props();

  let host;
  let curve = $state(null);
  let failed = $state(false);

  onMount(() => {
    let disposed = false;
    let local;
    const onResize = () => local && local.resize();

    fetch('/2005-2015.json')
      .then((r) => r.json())
      .then((data) => {
        if (disposed) return;
        try {
          local = createYieldCurve(host, data);
          curve = local;
          window.addEventListener('resize', onResize);
          local.setView(view);
        } catch (err) {
          // WebGL context creation can throw (unsupported / lost context).
          console.error(err);
          failed = true;
        }
      });

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      if (local) local.dispose();
    };
  });

  // Story steps and camera pills both flow through the `view` prop.
  $effect(() => {
    if (curve) curve.setView(view);
  });
</script>

<div id="container" bind:this={host}></div>
{#if failed}
  <p class="webgl-fallback">WebGL is required to view this chart.</p>
{/if}

<style>
  #container { position: fixed; inset: 0; z-index: 0; }
  .webgl-fallback {
    position: fixed; inset: 0; z-index: 1;
    display: flex; align-items: center; justify-content: center;
    margin: 0;
    font-family: var(--sans);
    font-size: .9rem; color: var(--ink-2);
  }
</style>
