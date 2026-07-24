<header class="masthead">
  <div class="teaser-strip">
    <a class="brand" href="#"><span class="dot"></span>The Upshot <span class="brand-sub">/ Economics</span></a>
    <nav class="teasers" aria-label="More from The Upshot">
      <a class="teaser" href="#">Why the Bond Market Is a Better Forecaster Than the Fed</a>
      <a class="teaser" href="#">A Recession Signal, Explained in Three Charts</a>
      <a class="teaser" href="#">What Short-Term Rates Say About the Year Ahead</a>
    </nav>
  </div>
</header>

<style>
  .masthead {
    position: fixed; top: 0; left: 0; right: 0; z-index: 20;
    pointer-events: none;
    animation: fade-down .8s ease both;
  }
  .teaser-strip {
    display: flex; align-items: stretch;
    border-bottom: 1px solid var(--hair);
    background: rgba(255, 255, 255, .86);
    backdrop-filter: blur(2px);
    pointer-events: auto;
  }
  .brand {
    flex: 0 0 auto;
    display: flex; align-items: center; gap: .55rem;
    padding: .5rem .9rem;
    border-right: 1px solid var(--hair);
    font-family: var(--sans);
    font-weight: 700; font-size: .72rem; letter-spacing: .08em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .brand .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--steel); }
  .teasers { display: flex; overflow: hidden; flex: 1 1 auto; }
  .teaser {
    padding: .5rem .85rem;
    border-right: 1px solid var(--hair);
    font-family: var(--sans);
    font-size: .7rem; line-height: 1.25;
    color: var(--ink-2);
    display: flex; align-items: center;
    max-width: 15rem;
    transition: color .15s, background .15s;
  }
  .teaser:hover { color: var(--ink); background: #f6f6f4; }

  @media (max-width: 720px) {
    .teaser:nth-child(n+2) { display: none; }
    .brand .brand-sub { display: none; }
  }
</style>
