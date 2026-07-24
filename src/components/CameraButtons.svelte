<script>
  let { view = $bindable('perspective') } = $props();

  const opts = [
    { id: 'top', label: 'Top' },
    { id: 'side', label: 'Side' },
    { id: 'perspective', label: 'Perspective' },
  ];
</script>

<div id="top">
  <span class="view-label">View</span>
  {#each opts as o}
    <button class="buttons" class:is-active={view === o.id} onclick={() => (view = o.id)}>{o.label}</button>
  {/each}
</div>

<style>
  #top {
    position: fixed; left: 1.6rem; bottom: 1.5rem; z-index: 16;
    display: flex; align-items: center; gap: .55rem;
    animation: fade-up .9s ease .35s both;
  }
  #top .view-label {
    font-family: var(--sans);
    font-size: .62rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase;
    color: var(--ink-3); margin-right: .15rem;
  }
  .buttons {
    font-family: var(--sans);
    font-size: .7rem; font-weight: 500; letter-spacing: .02em;
    padding: .4rem .8rem;
    border: 1px solid var(--hair-strong);
    background: rgba(255, 255, 255, .9); color: var(--ink);
    cursor: pointer; user-select: none; transition: background .15s, color .15s;
  }
  .buttons:hover, .buttons.is-active { background: var(--ink); color: var(--paper); }
  .buttons:focus-visible { outline: 2px solid var(--steel); outline-offset: 2px; }

  @media (max-width: 720px) {
    #top { bottom: auto; top: 3rem; left: .6rem; gap: .35rem; }
    #top .view-label { display: none; }
    .buttons { padding: .35rem .6rem; font-size: .64rem; }
  }
</style>
