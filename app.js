const list = document.getElementById('list');
const content = document.getElementById('content');
const q = document.getElementById('q');
let notes = [];

function renderList() {
  const f = q.value.toLowerCase();
  const cur = decodeURIComponent(location.hash.slice(1));
  list.innerHTML = notes
    .filter(n => (n.title + ' ' + (n.tags || []).join(' ')).toLowerCase().includes(f))
    .map(n => `<a href="#${encodeURIComponent(n.file)}" class="${n.file === cur ? 'active' : ''}">${n.title}<br><small>${(n.tags || []).join(', ')}</small></a>`)
    .join('');
}

async function show() {
  renderList();
  const file = decodeURIComponent(location.hash.slice(1));
  if (!file) {
    content.innerHTML = '<h1>LearningSpace</h1><p>Pick a note from the list.</p>';
    return;
  }
  const r = await fetch('notes/' + file);
  content.innerHTML = r.ok ? marked.parse(await r.text()) : '<p>Note not found.</p>';
  window.scrollTo(0, 0);
}

(async () => {
  notes = await (await fetch('notes/index.json')).json();
  q.addEventListener('input', renderList);
  addEventListener('hashchange', show);
  show();
})();
