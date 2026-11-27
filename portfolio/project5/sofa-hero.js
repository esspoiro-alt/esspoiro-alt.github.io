const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const module = await import(mobile ? './sofa-hero-mobile.js?v=10' : './sofa-hero-desktop.js?v=4');
export const heroReady = module.heroReady;
