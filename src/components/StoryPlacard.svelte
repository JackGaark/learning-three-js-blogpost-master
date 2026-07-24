<script>
  import Dots from './Dots.svelte';

  let { steps, step = $bindable(0) } = $props();
  const n = steps.length;
</script>

<aside class="placard" aria-label="Yield curve, explained">
  <h2>Yield curve 101</h2>
  <p class="step-count">Step {step + 1} of {n}</p>
  <p class="step-body">{@html steps[step].html}</p>
  <div class="placard-foot">
    <Dots count={n} bind:step />
    <div class="nav-pair">
      <button class="step-btn" type="button" disabled={step === 0} onclick={() => (step = Math.max(0, step - 1))}>Back</button>
      <button class="step-btn" type="button" disabled={step === n - 1} onclick={() => (step = Math.min(n - 1, step + 1))}>Next</button>
    </div>
  </div>
</aside>

<style>
  .placard {
    position: fixed; top: 8.6rem; right: 1.6rem; z-index: 16;
    width: 20rem; max-width: calc(100vw - 3.2rem);
    background: rgba(255, 255, 255, .94);
    border: 1px solid var(--hair);
    border-top: 3px solid var(--steel);
    padding: 1.15rem 1.3rem 1.25rem;
    box-shadow: 0 18px 40px -24px rgba(18, 18, 18, .35);
    animation: fade-up .9s ease .25s both;
  }
  .placard h2 {
    font-family: var(--serif);
    font-weight: 700; font-size: 1.16rem;
    margin: 0 0 .1rem;
  }
  .step-count {
    font-family: var(--sans);
    font-size: .62rem; letter-spacing: .14em; text-transform: uppercase;
    color: var(--ink-3);
    margin: 0 0 .7rem;
  }
  .step-body {
    font-family: var(--serif);
    font-size: .94rem; line-height: 1.5;
    color: #2a2a2a;
    margin: 0;
    min-height: 9rem;
  }
  .step-body :global(em) { font-style: italic; color: var(--steel); }

  .placard-foot {
    display: flex; align-items: center; justify-content: space-between;
    margin-top: 1.1rem; padding-top: .85rem;
    border-top: 1px solid var(--hair);
  }
  .nav-pair { display: flex; gap: .4rem; }
  .step-btn {
    font-family: var(--sans);
    font-size: .68rem; font-weight: 600; letter-spacing: .06em; text-transform: uppercase;
    padding: .4rem .8rem;
    border: 1px solid var(--ink); background: var(--paper); color: var(--ink);
    cursor: pointer; transition: background .15s, color .15s, border-color .15s;
  }
  .step-btn:hover:not(:disabled) { background: var(--ink); color: var(--paper); }
  .step-btn:disabled { border-color: var(--hair); color: var(--hair); cursor: default; }
  .step-btn:focus-visible { outline: 2px solid var(--steel); outline-offset: 2px; }

  @media (max-width: 720px) {
    .placard {
      top: auto; bottom: 0; right: 0; left: 0; width: 100%; max-width: none;
      border-left: 0; border-right: 0; border-bottom: 0;
      border-radius: 14px 14px 0 0;
    }
    .step-body { min-height: 5.5rem; font-size: .9rem; }
  }
</style>
