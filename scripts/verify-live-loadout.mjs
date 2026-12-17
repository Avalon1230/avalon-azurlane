/** Verify a released Pages build using a new, isolated browser profile. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {isProductVersion} from './product-version.mjs';

const [url, version, output = '.audit/release-state'] = process.argv.slice(2);
assert(url && isProductVersion(version), 'Pass the public site URL and expected release version');
const base = new URL(url);
const key = 'avalon.azurlane.loadouts.v1';
const existing = {'99901': {general: {0: 'fer-24140'}}};
const browser = await chromium.launch({channel: 'chrome', headless: true});
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 900}});
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(new URL('#/overview', base).href, {waitUntil: 'domcontentloaded'});
  const footer = page.locator('.build-version');
  assert.equal(await footer.innerText(), 'v' + version);
  await page.evaluate(({key, existing}) => localStorage.setItem(key, JSON.stringify(existing)), {key, existing});
  await page.goto(new URL('#/ships/40303', base).href, {waitUntil: 'domcontentloaded'});
  await page.reload({waitUntil: 'domcontentloaded'});
  const slot = page.locator('[data-loadout-slot="0"]');
  await slot.locator('[data-action="loadout-slot-info"]').click();
  await page.locator('#loadout-choice-search').fill('33120');
  await page.locator('[data-action="loadout-select"][data-equip="fer-33120"]').click();
  await page.goto(new URL('#/overview', base).href);
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.goto(new URL('#/ships/40303', base).href);
  await slot.locator('[data-action="loadout-inspect"][data-equip="fer-33120"]').waitFor();
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  assert.deepEqual(stored['99901'], existing['99901']);
  assert.equal(stored['40303'].general[0], 'fer-33120');
  await slot.locator('[data-action="loadout-slot-info"]').click();
  assert.match(await page.locator('.loadout-picker-current').innerText(), /Your saved choice/);
  assert.equal(await page.locator('[data-loadout-slot]').count(), 6);
  assert.deepEqual(errors, []);
  await mkdir(output, {recursive: true});
  await page.screenshot({path: resolve(output, 'public-saved-loadout.png')});
  const report = {url: base.href, checkedAt: new Date().toISOString(), browser: browser.version(),
    footer: await footer.textContent(), ship: '40303', savedPick: 'fer-33120', retained: existing, errors};
  await writeFile(resolve(output, 'public-loadout.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('PASS public browser', JSON.stringify(report));
} finally {
  await browser.close();
}
