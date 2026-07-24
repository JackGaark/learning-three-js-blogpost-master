<script>
  import { onMount } from 'svelte';
  import { createYieldCurve } from './lib/yieldCurve.js';
  import Masthead from './components/Masthead.svelte';
  import Headline from './components/Headline.svelte';
  import Credit from './components/Credit.svelte';

  let host;

  onMount(() => {
    let curve;
    fetch('/2005-2015.json')
      .then((r) => r.json())
      .then((data) => { curve = createYieldCurve(host, data); });
    return () => curve && curve.dispose();
  });
</script>

<div id="container" bind:this={host}></div>
<Masthead />
<Headline />
<Credit />

<style>
  #container { position: fixed; inset: 0; z-index: 0; }
</style>
