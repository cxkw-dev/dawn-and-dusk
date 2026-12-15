/* Select menu — a button that opens a listbox of options.
   Markup: [data-dd-select] > button[aria-haspopup="listbox"] (.dd-select) + [role="listbox"] (.dd-listbox, hidden)
           > [role="option"][data-value] (aria-selected on the chosen one, aria-disabled to skip).
   The trigger's [data-dd-select-value] (or its .dd-input__control) shows the chosen option's label; an optional
   <input type="hidden"> inside the root receives the value. Fires bubbling "dd:select" and legacy "dd-select" events with
   detail { value, label, option, values, selected }, and "change" on the hidden input.
   Multiple: aria-multiselectable="true" on the listbox. Choosing toggles an option and keeps the list open; the
   trigger lists the chosen labels (or its placeholder when none), the hidden input gets the values joined by
   commas, and detail.values holds them all.
   Keyboard: Enter / Space / ↓ / ↑ / Home / End open; ↑ ↓ Home End move; type to jump (a letter typed again cycles
   through the options that start with it; typing on the closed trigger opens it there); Enter / Space choose
   (toggle in a multiple list); Esc closes. */
(() => {
  let uid = 0;
  const parts = (root) => ({
    btn: root.querySelector('[aria-haspopup="listbox"]'),
    list: root.querySelector('[role="listbox"]'),
  });
  const options = (list) => [...list.querySelectorAll('[role="option"]:not([aria-disabled="true"]):not([hidden])')];
  // Open menus: by class, or rendered open in the markup (list not hidden).
  const openRoots = () => [...document.querySelectorAll('[data-dd-select]')].filter((r) => r.classList.contains('is-open') || r.querySelector('[role="listbox"]:not([hidden])'));
  const labelOf = (opt) => (opt.dataset.label || opt.querySelector('.dd-listbox__label')?.textContent || opt.textContent).trim();

  const setActive = (list, opt, scroll = true) => {
    list.querySelectorAll('[role="option"].is-active').forEach((o) => o.classList.remove('is-active'));
    if (!opt) { list.removeAttribute('aria-activedescendant'); return; }
    if (!opt.id) opt.id = `dd-option-${++uid}`;
    opt.classList.add('is-active');
    list.setAttribute('aria-activedescendant', opt.id);
    if (scroll) opt.scrollIntoView({ block: 'nearest' });
  };

  const close = (root, refocus = true) => {
    const { btn, list } = parts(root);
    if (!list || list.hidden) return;
    list.hidden = true;
    typeahead.delete(root);
    setActive(list, null);
    btn.setAttribute('aria-expanded', 'false');
    root.classList.remove('is-open');
    if (refocus) btn.focus();
  };

  const open = (root, which) => {
    const { btn, list } = parts(root);
    if (!btn || !list || btn.matches(':disabled')) return;
    openRoots().forEach((r) => r !== root && close(r, false));
    if (!list.id) list.id = `dd-listbox-${++uid}`;
    btn.setAttribute('aria-controls', list.id);
    list.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    root.classList.add('is-open');
    const opts = options(list);
    const selected = opts.find((o) => o.getAttribute('aria-selected') === 'true');
    setActive(list, which === 'last' ? opts.at(-1) : which === 'first' ? opts[0] : selected || opts[0]);
    list.focus({ preventScroll: true });
  };

  const valueOf = (opt) => opt.dataset.value ?? labelOf(opt);
  const output = (btn) => btn.querySelector('[data-dd-select-value]') || btn.querySelector('.dd-input__control');
  const selectedOptions = (list) => [...list.querySelectorAll('[role="option"][aria-selected="true"]')];
  // A hidden input's value also changes its default. Keep the original value and trigger content before the
  // first edit, including custom icons and placeholders that can't be inferred from the options.
  const defaults = new WeakMap();
  document.addEventListener('reset', (e) => {
    if (e.defaultPrevented || !(e.target instanceof HTMLFormElement)) return;
    for (const btn of e.target.elements) {
      if (!btn.matches('[aria-haspopup="listbox"]')) continue;
      const root = btn.closest('[data-dd-select]');
      if (!root) continue;
      close(root, false);
      const saved = defaults.get(root);
      if (!saved) continue;
      const { list } = parts(root);
      list.querySelectorAll('[role="option"]').forEach((o) => o.setAttribute('aria-selected', String(saved.selected.has(valueOf(o)))));
      const out = output(btn);
      if (out && saved.content) {
        out.replaceChildren(...saved.content);
        out.classList.toggle('dd-select__placeholder', saved.placeholder);
      }
      const hidden = root.querySelector('input[type="hidden"]');
      if (hidden && saved.value !== undefined) hidden.value = saved.value;
      defaults.delete(root);
    }
  });

  const choose = (root, opt) => {
    const { btn, list } = parts(root);
    if (!opt || opt.hidden || opt.getAttribute('aria-disabled') === 'true' || btn.matches(':disabled')) return;
    const out = output(btn);
    const hidden = root.querySelector('input[type="hidden"]');
    if (btn.form && !defaults.has(root)) defaults.set(root, {
      selected: new Set(selectedOptions(list).map(valueOf)), value: hidden?.value,
      content: out && [...out.childNodes], placeholder: out?.classList.contains('dd-select__placeholder'),
    });
    const multi = list.getAttribute('aria-multiselectable') === 'true';
    const selected = multi ? opt.getAttribute('aria-selected') !== 'true' : true;
    if (!multi) selectedOptions(list).forEach((o) => o.setAttribute('aria-selected', 'false'));
    opt.setAttribute('aria-selected', String(selected));
    const chosen = selectedOptions(list);
    const value = valueOf(opt);
    const label = labelOf(opt);
    const values = chosen.map(valueOf);
    if (out) {
      // Remember the placeholder the first time it is replaced, so a multiple list can go back to it.
      if (out.classList.contains('dd-select__placeholder') && !out.dataset.ddPlaceholder) out.dataset.ddPlaceholder = out.textContent.trim();
      out.textContent = '';
      if (multi) {
        out.append(chosen.map(labelOf).join(', ') || out.dataset.ddPlaceholder || '');
        out.classList.toggle('dd-select__placeholder', !chosen.length);
      } else {
        const icon = opt.querySelector('.dd-listbox__icon, .dd-listbox__swatch');
        if (icon) out.append(icon.cloneNode(true));
        out.append(label);
        out.classList.remove('dd-select__placeholder');
      }
    }
    if (hidden) { hidden.value = values.join(','); hidden.dispatchEvent(new Event('change', { bubbles: true })); }
    const detail = { value, label, option: opt, values, selected };
    root.dispatchEvent(new CustomEvent('dd-select', { bubbles: true, detail }));
    root.dispatchEvent(new CustomEvent('dd:select', { bubbles: true, detail }));
    if (multi) setActive(list, opt); else close(root);
  };

  // Typeahead: letters typed within 600ms build a prefix to jump to. The same letter again moves on to the next
  // option that starts with it, so "e e e" walks through every e-option.
  const typeahead = new WeakMap();
  const jump = (root, list, key) => {
    const t = typeahead.get(root) || { q: '', at: 0 };
    const now = Date.now();
    t.q = (now - t.at > 600 ? '' : t.q) + key.toLowerCase();
    t.at = now;
    typeahead.set(root, t);
    const opts = options(list);
    const cur = opts.indexOf(list.querySelector('[role="option"].is-active'));
    const repeat = [...t.q].every((c) => c === t.q[0]);
    const q = repeat ? t.q[0] : t.q;
    const from = repeat ? cur + 1 : Math.max(cur, 0);
    const hit = [...opts.slice(from), ...opts.slice(0, from)].find((o) => labelOf(o).toLowerCase().startsWith(q));
    if (hit) setActive(list, hit);
  };

  document.addEventListener('click', (e) => {
    const root = e.target.closest('[data-dd-select]');
    openRoots().forEach((r) => r !== root && close(r, false));
    if (!root) return;
    const { btn, list } = parts(root);
    if (e.target.closest('[aria-haspopup="listbox"]') === btn) {
      if (list.hidden) open(root); else close(root);
      return;
    }
    const opt = e.target.closest('[role="option"]');
    if (opt && list.contains(opt)) choose(root, opt);
  });

  document.addEventListener('mousemove', (e) => {
    const opt = e.target.closest?.('[data-dd-select] [role="option"]');
    if (opt && !opt.classList.contains('is-active') && opt.getAttribute('aria-disabled') !== 'true') {
      setActive(opt.closest('[role="listbox"]'), opt, false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.defaultPrevented) return;
    const root = e.target.closest?.('[data-dd-select]');
    if (!root) return;
    const { btn, list } = parts(root);
    if (e.target === btn) {
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        open(root, e.key === 'ArrowUp' || e.key === 'End' ? 'last' : e.key === 'Home' ? 'first' : undefined);
      } else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (list.hidden) open(root);
        jump(root, list, e.key);
      }
      return;
    }
    if (e.target !== list) return;
    const opts = options(list);
    const cur = opts.indexOf(list.querySelector('[role="option"].is-active'));
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActive(list, opts[Math.min(cur + 1, opts.length - 1)]); break;
      case 'ArrowUp': e.preventDefault(); setActive(list, opts[Math.max(cur - 1, 0)]); break;
      case 'Home': case 'PageUp': e.preventDefault(); setActive(list, opts[0]); break;
      case 'End': case 'PageDown': e.preventDefault(); setActive(list, opts.at(-1)); break;
      case 'Enter': case ' ': e.preventDefault(); choose(root, opts[cur]); break;
      case 'Escape': e.preventDefault(); close(root); break;
      case 'Tab': close(root, false); break;
      default: if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) jump(root, list, e.key);
    }
  });

  // Losing focus to somewhere outside the menu closes it.
  document.addEventListener('focusout', (e) => {
    const root = e.target.closest?.('[data-dd-select]');
    if (root && !parts(root).list?.hidden && e.relatedTarget && !root.contains(e.relatedTarget)) close(root, false);
  });
})();
