import { test } from './lib/test.mjs';

// Put the documented examples in a form after load, including controls associated by form="…".
const wrap = (page, ...selectors) => page.get((selectors) => {
  const form = document.createElement('form');
  form.id = 'reset-test';
  document.body.append(form);
  for (const selector of selectors) form.append(document.querySelector(selector));
  window.changes = [];
  for (const event of ['change', 'dd:change', 'dd:select', 'dd-combobox']) {
    form.addEventListener(event, () => window.changes.push(event));
  }
}, selectors);
const reset = (page, cancel = false) => page.get(async (cancel) => {
  const form = document.getElementById('reset-test');
  if (cancel) form.addEventListener('reset', (e) => e.preventDefault(), { once: true });
  window.changes = [];
  form.reset();
  await new Promise((resolve) => setTimeout(resolve));
  return window.changes;
}, cancel);

test('custom selects restore the icon, placeholder, multiple selections and submitted values', async ({ open, assert }) => {
  const page = await open('components/select');
  await wrap(page, '[data-dd-select]:has(#se-value)', '[data-dd-select]:has(#sp-value)', '[data-dd-select]:has(#sm-value)');
  const state = () => page.get(() => {
    const form = document.getElementById('reset-test');
    return {
      labels: [...form.querySelectorAll('[data-dd-select-value]')].map((o) => [o.textContent.trim(), o.className, o.querySelector('use')?.getAttribute('href')]),
      selected: [...form.querySelectorAll('[aria-selected="true"]')].map((o) => o.dataset.value),
      notify: new FormData(form).get('notify'),
    };
  });
  const original = await state();
  for (const id of ['se', 'sp', 'sm']) {
    await page.focus(`#reset-test button:has(#${id}-value)`);
    await page.press('End', 'Enter');
  }
  const edited = await state();
  assert.equal(edited.notify, 'deploy-failed,rollback,spend');
  assert.deepEqual(await reset(page, true), []);
  assert.deepEqual(await state(), edited);
  assert.deepEqual(await reset(page), []);
  assert.deepEqual(await state(), original);
  assert.equal(await page.count('#reset-test [aria-expanded="true"]'), 0);
});

test('combobox reset restores the choice, removed chips and hidden value without committing again', async ({ open, assert }) => {
  const page = await open('components/combobox', { theme: 'dusk' });
  await page.click('h1');
  await wrap(page, '[data-dd-combobox]:has(#cbx-1)', '[data-dd-combobox]:has(#cbm-2)');
  const state = () => page.get(() => {
    const form = document.getElementById('reset-test');
    return {
      text: form.querySelector('#cbx-1').value,
      selected: [...form.querySelectorAll('[aria-selected="true"]')].map((o) => o.dataset.value),
      chips: [...form.querySelectorAll('.dd-combobox__chip')].map((o) => o.dataset.value),
      labels: new FormData(form).get('labels'),
    };
  });
  const original = await state();
  await page.focus('#cbx-1');
  await page.press('Escape');
  await page.focus('#cbm-2');
  await page.press('Backspace');
  await page.type('new-tag');
  await page.press('Enter');
  const edited = await state();
  assert.equal(edited.labels, 'infra,new-tag');
  assert.equal(edited.text, '');
  await reset(page, true);
  assert.deepEqual(await state(), edited);
  assert.deepEqual(await reset(page), []);
  assert.deepEqual(await state(), original);
  assert.equal(await page.attr('#cbm-2', 'aria-expanded'), 'false');
  assert.equal(await page.attr('#cbm-2', 'aria-activedescendant'), null);
  await page.press('Backspace');
  assert.equal((await state()).labels, 'infra');
  await reset(page);
  assert.deepEqual(await state(), original);
});

test('slider fills, ticks, outputs and bubbles follow the reset thumbs', async ({ open, assert }) => {
  const page = await open('components/slider');
  await wrap(page, '.dd-slider:has(#sl-2a)');
  await page.get(() => document.getElementById('sl-1').setAttribute('form', 'reset-test'));
  const state = () => page.get(() => ['sl-1', 'sl-2a', 'sl-2b'].map((id) => {
    const el = document.getElementById(id);
    const slider = el.closest('.dd-slider');
    return [el.value, slider.style.cssText, document.querySelector(`output[for="${id}"]`).textContent,
      slider.querySelector(`[data-for="${id}"]`)?.textContent, [...slider.querySelectorAll('.is-active')].map((t) => t.dataset.value)];
  }));
  const original = await state();
  for (const id of ['sl-1', 'sl-2a', 'sl-2b']) {
    await page.focus('#' + id);
    await page.press('ArrowRight');
  }
  assert.notDeepEqual(await state(), original);
  assert.deepEqual(await reset(page), []);
  assert.deepEqual(await state(), original);
});

test('reset recomputes select-all and restores only this form’s mixed checkboxes', async ({ open, assert }) => {
  const page = await open('components/checkbox');
  await wrap(page, '.dd-checkbox-group:has([data-dd-check-all="purge"])');
  const mixed = '.ex-stage input[data-dd-indeterminate]';
  await page.click(mixed);
  await page.click('[data-dd-check-all="purge"]');
  const state = () => page.get((sel) => [document.querySelector('[data-dd-check-all="purge"]').indeterminate, document.querySelector(sel).indeterminate], mixed);
  assert.deepEqual(await state(), [false, false]);
  assert.deepEqual(await reset(page), []);
  assert.deepEqual(await state(), [true, false]);
  await page.get((sel) => document.querySelector(sel).setAttribute('form', 'reset-test'), mixed);
  await reset(page, true);
  assert.deepEqual(await state(), [true, false]);
  await reset(page);
  assert.deepEqual(await state(), [true, true]);
});
