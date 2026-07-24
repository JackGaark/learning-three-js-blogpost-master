<script>
  import Scene from './components/Scene.svelte';
  import Masthead from './components/Masthead.svelte';
  import Headline from './components/Headline.svelte';
  import Credit from './components/Credit.svelte';
  import CameraButtons from './components/CameraButtons.svelte';
  import StoryPlacard from './components/StoryPlacard.svelte';

  // The 4 narrative steps (copy verbatim from the original inline stepper).
  // Old camera ids map to view names: camera-3=perspective, camera-2=side, camera-1=top.
  const steps = [
    { view: 'perspective', html: `The yield curve shows how much it costs the federal government to borrow money for a given amount of time, revealing the relationship between long- and short-term interest rates. It is, inherently, <em>a forecast for what the economy holds in the future</em> — all embodied in the price of money today, tomorrow and many years from now.` },
    { view: 'side', html: `Read it from the side and the curve’s shape appears. When it slopes gently upward, lenders are paid a little extra to wait — the ordinary sign of <em>an economy expected to grow</em>. The steeper the climb, the more optimism is priced in.` },
    { view: 'top', html: `Look straight down and time runs left to right. Watch the deep trough of <em>2008 and 2009</em>, when short-term rates were cut to near zero. Where the near and far ends of the curve meet — an inverted curve — a recession has usually followed.` },
    { view: 'perspective', html: `Back in full perspective, a decade of forecasts sits in one landscape. Every ridge is a day the bond market placed its bet on the years ahead. <em>Drag to explore it yourself.</em>` },
  ];

  let view = $state('perspective');
  let step = $state(0);

  // Advancing the story drives the camera; a manual pill click writes `view`
  // directly without touching `step` (matching the original behavior).
  $effect(() => {
    view = steps[step].view;
  });
</script>

<Scene {view} />
<Masthead />
<Headline />
<StoryPlacard {steps} bind:step />
<CameraButtons bind:view />
<Credit />
