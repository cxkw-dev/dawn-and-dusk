/* Checkbox helpers.
   - input[data-dd-indeterminate] starts in the mixed state (HTML has no attribute for it).
   - input[data-dd-check-all="key"] is a parent for every input[data-dd-check-in="key"]: checking it sets them all;
     changing a child updates the parent to checked, unchecked or mixed. */
(() => {
  const kids = (key) => [...document.querySelectorAll(`input[data-dd-check-in="${CSS.escape(key)}"]:not(:disabled)`)];
  const syncParent = (key) => {
    const parent = document.querySelector(`input[data-dd-check-all="${CSS.escape(key)}"]`);
    if (!parent) return;
    const list = kids(key);
    const on = list.filter((c) => c.checked).length;
    parent.checked = on > 0 && on === list.length;
    parent.indeterminate = on > 0 && on < list.length;
  };

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || el.type !== 'checkbox') return;
    if (el.dataset.ddCheckAll) {
      kids(el.dataset.ddCheckAll).forEach((c) => { c.checked = el.checked; });
      el.indeterminate = false;
    } else if (el.dataset.ddCheckIn) {
      syncParent(el.dataset.ddCheckIn);
    }
  });

  const restore = (controls) => {
    const groups = new Set();
    for (const el of controls) {
      if (el.type !== 'checkbox') continue;
      if (el.hasAttribute('data-dd-indeterminate')) el.indeterminate = true;
      if (el.dataset.ddCheckAll) groups.add(el.dataset.ddCheckAll);
      if (el.dataset.ddCheckIn) groups.add(el.dataset.ddCheckIn);
    }
    groups.forEach(syncParent);
  };
  // Reset restores checked without firing change. A parent can live outside the form its children belong to.
  document.addEventListener('reset', (e) => {
    if (!(e.target instanceof HTMLFormElement)) return;
    setTimeout(() => { if (!e.defaultPrevented) restore(e.target.elements); });
  });
  const init = () => restore(document.querySelectorAll('input[data-dd-indeterminate], input[data-dd-check-all]'));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
