const $ = selector => document.querySelector(selector);

const menu = $('.menu');
const links = $('#links');
function showMenu(open) {
  links.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
}
menu.onclick = () => showMenu(!links.classList.contains('open'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && links.classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});

// Sample data from internal/demo. The simulation makes no API requests.
const requests = [
  { id: 147, title: 'Fix rate limiter edge case on burst traffic', author: 'alexchen' },
  { id: 145, title: 'Add pagination to /users endpoint', author: 'mwong' },
  { id: 142, title: 'Refactor auth middleware for JWT rotation', author: 'jgarcia' },
  { id: 149, title: 'Add metrics endpoint', blocked: 'Draft' },
  { id: 144, title: 'Update deployment scripts', blocked: 'Pipeline running' },
];
const rows = $('#rows');
const run = $('#run');
const summary = $('#summary');
const eligible = requests.filter(mr => !mr.blocked);
let active, timer;

function setup() {
  clearTimeout(timer);
  rows.replaceChildren();
  $('#shortcuts').hidden = false;
  summary.classList.remove('success');
  run.onclick = start;
  run.textContent = 'Run queue ↵';
  for (const mr of requests) {
    const row = document.createElement('button');
    row.className = 'row';
    row.innerHTML = `
      <svg class="box" aria-hidden="true"><use href="#check"/></svg>
      <span class="iid">!${mr.id}</span>
      <span>${mr.title}</span>
      <small>${mr.blocked || '@' + mr.author}</small>`;
    if (mr.blocked) {
      row.disabled = true;
      row.querySelector('svg').remove();
      row.prepend('–');
    } else {
      row.setAttribute('aria-pressed', 'true');
      row.onfocus = () => select(row);
      row.onclick = () => {
        row.setAttribute('aria-pressed', row.getAttribute('aria-pressed') !== 'true');
        select(row);
      };
    }
    rows.append(row);
  }
  select(rows.firstElementChild);
}

function selected() {
  return [...rows.querySelectorAll('[aria-pressed=true]')];
}

function select(row) {
  active?.classList.remove('active');
  active = row;
  active.classList.add('active');
  $('#up').disabled = !row.previousElementSibling;
  $('#down').disabled = !row.nextElementSibling || row.nextElementSibling.disabled;
  const count = selected().length;
  summary.textContent = `${count} of ${eligible.length} selected`;
  $('#all').innerHTML = count === eligible.length ? '<kbd>A</kbd> None' : '<kbd>a</kbd> All';
  run.disabled = !count;
}

function move(direction) {
  const other = direction < 0 ? active.previousElementSibling : active.nextElementSibling;
  if (!other || other.disabled) return;
  if (direction < 0) other.before(active);
  else other.after(active);
  select(active);
  active.focus({ preventScroll: true });
}

$('#up').onclick = () => move(-1);
$('#down').onclick = () => move(1);
$('#toggle').onclick = () => active.click();
$('#all').onclick = () => selectAll(selected().length !== eligible.length);
function selectAll(value) {
  for (const row of rows.querySelectorAll('[aria-pressed]')) {
    row.setAttribute('aria-pressed', value);
  }
  select(active);
}

rows.onkeydown = event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  switch (event.key) {
    case 'Enter': run.click(); break;
    case 'a':
    case 'A': selectAll(event.key === 'a'); break;
    case 'ArrowUp':
    case 'ArrowDown': {
      const up = event.key === 'ArrowUp';
      if (event.shiftKey) move(up ? -1 : 1);
      else (up ? active.previousElementSibling : active.nextElementSibling)?.focus();
      break;
    }
    default: return;
  }
  event.preventDefault();
};

function start() {
  const queue = selected();
  active.classList.remove('active');
  for (const row of rows.children) {
    row.disabled = true;
    if (queue.includes(row)) row.querySelector('small').textContent = 'Queued';
    else if (row.hasAttribute('aria-pressed')) row.querySelector('small').textContent = 'Not selected';
  }
  $('#shortcuts').hidden = true;
  run.textContent = 'Stop demo';
  run.onclick = reset;
  run.focus({ preventScroll: true });

  function advance(index, phase) {
    if (index === queue.length) {
      summary.textContent = 'Main pipeline running…';
      timer = setTimeout(() => {
        summary.textContent = `${queue.length} merged · Main pipeline passed`;
        summary.classList.add('success');
        run.textContent = 'Try again ↵';
      }, 1200);
      return;
    }
    summary.textContent = `Merging ${index + 1} of ${queue.length}`;
    const status = queue[index].querySelector('small');
    status.textContent = ['Rebasing onto main', 'Merging', 'Merged ✓'][phase];
    status.className = phase === 2 ? 'success' : 'running';
    timer = setTimeout(() => {
      if (phase === 2) advance(index + 1, 0);
      else advance(index, phase + 1);
    }, phase === 2 ? 200 : 850);
  }
  advance(0, 0);
}

function reset() {
  setup();
  active.focus({ preventScroll: true });
}
$('#reset').onclick = reset;
$('#demo').onkeydown = event => {
  if (event.key === 'Escape' && $('#shortcuts').hidden) reset();
};
setup();
$('#queue').hidden = false;
for (const link of document.querySelectorAll('a[href="#demo"]')) {
  link.onclick = () => requestAnimationFrame(() => {
    ($('#shortcuts').hidden ? run : active).focus({ preventScroll: true });
  });
}

const methods = document.querySelectorAll('[data-method]');
const feedback = $('#feedback');
const copy = $('#copy-command');
let noticeTimer;
function clearNotice() {
  clearTimeout(noticeTimer);
  feedback.textContent = '';
  copy.querySelector('use').setAttribute('href', '#copy');
}
for (const button of methods) {
  button.onclick = () => {
    clearNotice();
    for (const method of methods) {
      method.setAttribute('aria-pressed', method === button);
      document.getElementById(method.dataset.method).hidden = method !== button;
    }
  };
}
methods[0].click();
copy.onclick = async () => {
  clearNotice();
  const command = $('.installer pre:not([hidden])');
  try {
    await navigator.clipboard.writeText(command.textContent);
    copy.querySelector('use').setAttribute('href', '#check');
    feedback.textContent = 'Copied to clipboard';
  } catch {
    window.getSelection().selectAllChildren(command);
    feedback.textContent = 'Command selected. Use your device’s Copy action.';
  }
  noticeTimer = setTimeout(clearNotice, 2500);
};
