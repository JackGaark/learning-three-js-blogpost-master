<script>
  import Scene from './components/Scene.svelte';
  import Masthead from './components/Masthead.svelte';
  import Headline from './components/Headline.svelte';
  import Credit from './components/Credit.svelte';

  let view = $state('perspective');
</script>

<Scene {view} />
<Masthead />
<Headline />
<Credit />
