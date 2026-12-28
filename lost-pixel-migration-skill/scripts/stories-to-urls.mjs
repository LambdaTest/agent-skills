// Usage: node stories-to-urls.mjs <ladle|histoire> <running url> > urls.json
const [mode, input] = process.argv.slice(2);
if (!['ladle', 'histoire'].includes(mode) || !input) {
  console.error('Usage: node stories-to-urls.mjs <ladle|histoire> <running url> > urls.json');
  process.exit(1);
}
const base = input.replace(/\/$/, '');
const response = await fetch(`${base}/${mode === 'ladle' ? 'meta.json' : 'histoire.json'}`);
if (!response.ok) throw new Error(`${response.url} returned ${response.status}`);
const { stories } = await response.json();

const ladle = () =>
  Object.entries(stories)
    .filter(([, story]) => story.meta?.lostpixel?.disable !== true)
    .map(([id, story]) => {
      const wait = story.meta?.lostpixel?.waitBeforeScreenshot;
      return { name: id, url: `${base}/?story=${id}&mode=preview`, ...(wait && { waitForTimeout: wait }) };
    });

const histoire = () =>
  stories
    .filter((story) => story.id !== 'full-config')
    .flatMap((story) =>
      (story.variants ?? [story]).map((variant) => ({
        name: `${story.id}_${variant.title}`,
        url: `${base}/__sandbox.html?storyId=${story.id}&variantId=${variant.id}`,
      })),
    );

console.log(JSON.stringify(mode === 'ladle' ? ladle() : histoire(), null, 2));
