<div class="credit">
  A recreation of the <a href="http://www.nytimes.com/interactive/2015/03/19/upshot/3d-yield-curve-economic-growth.html" target="_blank" rel="noopener">2015 New York Times interactive</a> by Gregor Aisch &amp; Amanda Cox. Data: U.S. Treasury, 2005&ndash;2015.
</div>

<style>
  .credit {
    position: fixed; right: 1.6rem; bottom: 1.5rem; z-index: 16;
    font-family: var(--sans);
    font-size: .63rem; letter-spacing: .02em; color: var(--ink-3);
    text-align: right; max-width: 20rem;
    animation: fade-up .9s ease .4s both;
  }
  .credit a { color: var(--link); border-bottom: 1px solid transparent; }
  .credit a:hover { border-bottom-color: var(--link); }

  @media (max-width: 720px) {
    .credit { display: none; }
  }
</style>
