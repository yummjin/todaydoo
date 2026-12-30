const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

const listEl = document.getElementById('list');
const countEl = document.getElementById('count');
const refreshEl = document.getElementById('refresh');

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const CHECK_ICON =
  '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 6.2 5 8.6l4.5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let loading = false;

function ymd(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(base, n) {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
}

function describeDate(date) {
  if (date === 'someday') return { label: '언젠가', kind: 'someday' };
  const now = new Date();
  const today = ymd(now);
  if (date === today) return { label: '오늘', kind: 'today' };
  if (date === ymd(addDays(now, 1))) return { label: '내일', kind: '' };
  if (date === ymd(addDays(now, -1))) return { label: '어제', kind: 'past' };

  const [y, m, d] = date.split('-').map(Number);
  const day = WEEKDAYS[new Date(y, m - 1, d).getDay()];
  const year = y === now.getFullYear() ? '' : `${y}년 `;
  return { label: `${year}${m}월 ${d}일 ${day}요일`, kind: date < today ? 'past' : '' };
}

function groupByDate(todos) {
  const groups = new Map();
  for (const t of todos) {
    if (!groups.has(t.date)) groups.set(t.date, []);
    groups.get(t.date).push(t);
  }
  return [...groups.entries()].sort(([a], [b]) => {
    if (a === 'someday') return 1;
    if (b === 'someday') return -1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderRow(todo) {
  const row = el('div', 'row');
  const check = el('button', `check ${todo.priority}`);
  check.type = 'button';
  check.setAttribute('aria-label', `${todo.title} 완료`);
  check.innerHTML = CHECK_ICON;
  check.addEventListener('click', () => toggle(todo, row, check));
  row.append(check, el('span', 'title', todo.title));
  return row;
}

function render(todos) {
  listEl.replaceChildren();
  countEl.textContent = todos.length ? String(todos.length) : '';

  if (!todos.length) {
    listEl.append(el('p', 'empty', '남은 할일이 없어요'));
    return;
  }

  for (const [date, items] of groupByDate(todos)) {
    const { label, kind } = describeDate(date);
    const group = el('div', 'group');
    group.append(el('h2', `group-title ${kind}`, label));
    for (const todo of items) group.append(renderRow(todo));
    listEl.append(group);
  }
}

async function load() {
  if (loading) return;
  loading = true;
  refreshEl.classList.add('spinning');
  try {
    render(await invoke('fetch_pending'));
  } catch (e) {
    listEl.replaceChildren(el('p', 'error', String(e)));
  } finally {
    loading = false;
    refreshEl.classList.remove('spinning');
  }
}

async function toggle(todo, row, check) {
  const done = !row.classList.contains('done');
  row.classList.toggle('done', done);
  check.disabled = true;
  try {
    await invoke('set_done', { id: todo.id, done });
    const remaining = listEl.querySelectorAll('.row:not(.done)').length;
    countEl.textContent = remaining ? String(remaining) : '';
  } catch (e) {
    row.classList.toggle('done', !done);
  } finally {
    check.disabled = false;
  }
}

refreshEl.addEventListener('click', load);
document.getElementById('open').addEventListener('click', () => invoke('open_main'));
listen('tray-opened', load);
load();
