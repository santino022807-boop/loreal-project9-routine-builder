'use strict';

const ui = {
  grid: document.querySelector('#product-grid'), search: document.querySelector('#search'),
  category: document.querySelector('#category'), productCount: document.querySelector('#product-count'),
  showMore: document.querySelector('#show-more'), selected: document.querySelector('#selected-items'),
  count: document.querySelector('#selected-count'), skinType: document.querySelector('#skin-type'),
  concerns: document.querySelector('#concerns'), generate: document.querySelector('#generate'),
  generateText: document.querySelector('#generate-text'), result: document.querySelector('#routine-result'),
  routine: document.querySelector('#routine-content'), status: document.querySelector('#routine-status'),
  copy: document.querySelector('#copy-routine'), print: document.querySelector('#print-routine'),
  messages: document.querySelector('#chat-messages'), chatForm: document.querySelector('#chat-form'),
  chatInput: document.querySelector('#chat-input'), chatSend: document.querySelector('#chat-send'),
  toast: document.querySelector('#toast'), clearSelected: document.querySelector('#clear-selected'), direction: document.querySelector('#direction-toggle'), webSearch: document.querySelector('#web-search')
};

let products = [];
let selectedIds = new Set();
let showAll = false;
let busy = false;
let routineText = '';
let history = [];
let toastTimer;
const workerUrl = String(window.BEAUTY_CHAT_CONFIG?.workerUrl || '').trim().replace(/\/+$/, '');
const workerReady = /^https:\/\/[a-z0-9.-]+(?:\/.*)?$/i.test(workerUrl);

function escapeHtml(input) {
  return String(input).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'": '&#39;' })[char]);
}
function announce(text) {
  clearTimeout(toastTimer);
  ui.toast.textContent = text;
  ui.toast.hidden = false;
  toastTimer = setTimeout(() => { ui.toast.hidden = true; }, 4800);
}
function chosenProducts() { return products.filter(p => selectedIds.has(p.id)); }
function chosenConcerns() { return [...ui.concerns.querySelectorAll('input:checked')].map(x => x.value); }
function save() {
  try { localStorage.setItem('routineStudio-v1', JSON.stringify({ selected: [...selectedIds], skinType: ui.skinType.value, concerns: chosenConcerns() })); }
  catch { /* Private-browsing storage may be disabled. */ }
}
function restore() {
  try {
    const data = JSON.parse(localStorage.getItem('routineStudio-v1') || '{}');
    selectedIds = new Set((data.selected || []).filter(id => products.some(p => p.id === id)));
    if (data.skinType && [...ui.skinType.options].some(o => o.value === data.skinType)) ui.skinType.value = data.skinType;
    ui.concerns.querySelectorAll('input').forEach(input => { input.checked = (data.concerns || []).includes(input.value); });
  } catch { /* No saved preferences. */ }
}
function productCard(product) {
  const selected = selectedIds.has(product.id);
  const name = escapeHtml(product.name);
  return `<article class="product-card ${selected ? 'is-selected' : ''}">
    <button class="card-hit" type="button" data-product="${escapeHtml(product.id)}" aria-pressed="${selected}" aria-label="${selected ? 'Remove' : 'Select'} ${name}">
      <div class="product-image" data-tone="${escapeHtml(product.color)}">
        <div class="product-art ${escapeHtml(product.shape)}"><span><strong>${escapeHtml(product.brand)}</strong><small>${name}</small></span></div>
        <span class="check-circle" aria-hidden="true">✓</span>
      </div>
      <div class="product-info"><span class="product-category">${escapeHtml(product.category.toUpperCase())} / ${escapeHtml(product.brand.toUpperCase())}</span><h3>${name}</h3><p>${escapeHtml(product.description)}</p><span class="product-meta">${escapeHtml(product.skinTypes.slice(0, 2).join(' · '))} skin</span></div>
    </button>
    <div class="product-bottom"><span>${selected ? '✓ ADDED TO ROUTINE' : '+ ADD TO ROUTINE'}</span><a href="${escapeHtml(product.url)}" target="_blank" rel="noopener noreferrer" aria-label="Official product page for ${name}">Official page ↗</a></div>
    <details class="product-details"><summary>Show product description and how to use</summary><p>${escapeHtml(product.description)}</p><p><b>How to use:</b> ${escapeHtml(product.usage)}</p><p><b>Key ingredients:</b> ${escapeHtml(product.ingredients.join(', '))}</p></details>
  </article>`;
}
function renderProducts() {
  const query = ui.search.value.toLowerCase().trim();
  const category = ui.category.value;
  const matches = products.filter(p => (category === 'All' || p.category === category) &&
    [p.name, p.brand, p.description, ...p.ingredients, ...p.benefits].join(' ').toLowerCase().includes(query));
  const displayed = showAll || query || category !== 'All' ? matches : matches.slice(0, 6);
  ui.grid.innerHTML = displayed.length ? displayed.map(productCard).join('') : '<p class="no-results">No matching products. Try a different search or category.</p>';
  ui.productCount.textContent = `${matches.length} PRODUCT${matches.length === 1 ? '' : 'S'}`;
  ui.showMore.hidden = showAll || matches.length <= 6 || !!query || category !== 'All';
}
function renderSelected() {
  const chosen = chosenProducts();
  ui.count.textContent = `${chosen.length} SELECTED`;
  ui.selected.innerHTML = chosen.length ? chosen.map(p =>
    `<span class="selected-chip">${escapeHtml(p.name)} <button type="button" data-remove="${escapeHtml(p.id)}" aria-label="Remove ${escapeHtml(p.name)}">×</button></span>`
  ).join('') : '<p class="empty-copy">Your shelf is waiting. Select a product above to begin.</p>';
  ui.generate.disabled = busy || chosen.length === 0;
  ui.clearSelected.hidden = chosen.length === 0;
}
function resetOutdated() {
  if (routineText) {
    routineText = '';
    history = [];
    ui.result.hidden = true;
    renderWelcome();
    announce('Your selection changed. Generate a new routine to update your recommendations.');
  }
}
function toggleSelected(id) {
  if (!products.some(p => p.id === id)) return;
  resetOutdated();
  if (selectedIds.has(id)) selectedIds.delete(id); else selectedIds.add(id);
  renderProducts(); renderSelected(); save();
}
function renderWelcome() {
  ui.messages.innerHTML = `<div class="message assistant"><div class="message-author">ROUTINE ASSISTANT</div><div class="message-bubble">Hello! ✨ I'm your skincare guide. Select a few products and generate a routine, or ask me about the L’Oréal family products in the collection.</div></div>`;
}
function addMessage(role, text, sources = []) {
  const div = document.createElement('div');
  div.className = `message ${role}`;
  const author = document.createElement('div'); author.className = 'message-author';
  author.textContent = role === 'user' ? 'YOU' : 'ROUTINE ASSISTANT';
  const bubble = document.createElement('div'); bubble.className = 'message-bubble'; bubble.textContent = text;
  div.append(author, bubble);
  if (sources.length) {
    const links = document.createElement('div'); links.className = 'message-sources';
    for (const item of sources.slice(0, 6)) {
      if (!/^https:\/\//i.test(item.url)) continue;
      const a = document.createElement('a'); a.href = item.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = item.title || new URL(item.url).hostname; links.append(a);
    }
    if (links.children.length) div.append(links);
  }
  ui.messages.append(div);
  ui.messages.scrollTop = ui.messages.scrollHeight;
  return div;
}
function requestPayload(action) {
  // Include ONLY selected product data, not the whole catalog.
  const selectedProducts = chosenProducts().map(p => ({
    id:p.id, name:p.name, brand:p.brand, category:p.category,
    description:p.description, usage:p.usage, ingredients:p.ingredients,
    benefits:p.benefits
  }));
  return { action, selectedProducts, skinType: ui.skinType.value,
    concerns: chosenConcerns(), history: history.slice(-12),
    webSearch: action === 'chat' && ui.webSearch.checked };
}
async function fetchAssistant(action) {
  if (!workerReady) throw new Error('Cloudflare Worker URL is missing from config.js.');
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(workerUrl, { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestPayload(action)), signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Worker returned HTTP ${response.status}.`);
    if (!data.reply || typeof data.reply !== 'string') throw new Error('AI returned no response.');
    return { reply: data.reply, sources: data.sources || [], mode: 'ai' };
  } finally { clearTimeout(timeout); }
}
function formattedRoutine(text) {
  return text.split(/\r?\n/).map(raw => {
    const line = raw.trim();
    if (!line) return '';
    if (/^(?:#{1,3}\s*)?(morning|evening|am routine|pm routine|tips|important|notes|your routine|skin goals|skincare tips)/i.test(line))
      return `<h4>${escapeHtml(line.replace(/^#{1,3}\s*/, '').replace(/\*\*/g, ''))}</h4>`;
    const num = line.match(/^(\d+[.)])\s*(.+)$/);
    if (num) return `<p class="routine-line"><strong>${escapeHtml(num[1])}</strong> ${escapeHtml(num[2].replace(/\*\*/g, ''))}</p>`;
    if (/^[-*•]\s*/.test(line)) return `<p class="routine-line">• ${escapeHtml(line.replace(/^[-*•]\s*/, '').replace(/\*\*/g, ''))}</p>`;
    return `<p>${escapeHtml(line.replace(/\*\*/g, ''))}</p>`;
  }).join('');
}
async function generateRoutine() {
  if (busy || !selectedIds.size) return;
  busy = true; ui.generate.disabled = true; ui.generateText.textContent = '✦  Building your routine...';
  try {
    const answer = await fetchAssistant('routine');
    routineText = answer.reply;
    history = [{ role: 'assistant', content: `Personalized routine based on chosen products:\n${routineText}` }];
    ui.routine.innerHTML = formattedRoutine(routineText);
    ui.status.className = 'routine-mode';
    ui.status.textContent = '✦ AI-GENERATED WITH OPENAI VIA CLOUDFLARE';
    ui.result.hidden = false;
    renderWelcome();
    addMessage('assistant', routineText, answer.sources);
    ui.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) { announce(`Could not generate routine: ${error.message}`); addMessage('assistant', `Sorry, I couldn't generate your routine. ${error.message}`); }
  finally { busy = false; ui.generateText.textContent = '✦  Generate my AI routine'; renderSelected(); }
}
async function chat(question) {
  const input = question.trim();
  if (busy || !input) return;
  busy = true; ui.chatInput.disabled = true; ui.chatSend.disabled = true;
  addMessage('user', input);
  history.push({ role: 'user', content: input });
  const loading = addMessage('assistant', ui.webSearch.checked ? 'Searching current beauty information…' : 'Thinking about your routine…');
  try {
    const answer = await fetchAssistant('chat');
    loading.remove(); addMessage('assistant', answer.reply, answer.sources);
    history.push({ role: 'assistant', content: answer.reply });
    history = history.slice(-12);
  } catch (error) { loading.querySelector('.message-bubble').textContent = `Sorry, I couldn't complete that request: ${error.message}`; history.pop(); }
  finally {
    busy = false; ui.chatInput.disabled = false; ui.chatSend.disabled = false; ui.chatInput.value = ''; ui.chatInput.focus();
    ui.messages.scrollTop = ui.messages.scrollHeight;
  }
}
async function main() {
  try {
    const response = await fetch('./data/products.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    products = await response.json();
    restore();
    try { if (localStorage.getItem('routine-studio-rtl-v1') === 'true') {
      document.documentElement.dir = 'rtl'; ui.direction.setAttribute('aria-pressed', 'true'); ui.direction.textContent = 'LTR layout ↔';
    } } catch {}
    renderProducts(); renderSelected();
  } catch {
    ui.grid.innerHTML = '<p class="no-results">Product data did not load. Open this project using a local web server or its deployed website, not by double-clicking index.html.</p>';
    announce('Unable to load the product catalog.');
    return;
  }
  ui.grid.addEventListener('click', e => { const button = e.target.closest('button[data-product]'); if (button) toggleSelected(button.dataset.product); });
  ui.selected.addEventListener('click', e => { const button = e.target.closest('button[data-remove]'); if (button) toggleSelected(button.dataset.remove); });
  ui.search.addEventListener('input', renderProducts); ui.category.addEventListener('change', renderProducts);
  ui.showMore.addEventListener('click', () => { showAll = true; renderProducts(); });
  ui.clearSelected.addEventListener('click', () => { selectedIds.clear(); resetOutdated(); renderProducts(); renderSelected(); save(); announce('All selections cleared.'); });
  ui.direction.addEventListener('click', () => {
    const rtl = document.documentElement.dir !== 'rtl';
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    ui.direction.setAttribute('aria-pressed', String(rtl));
    ui.direction.textContent = rtl ? 'LTR layout ↔' : 'RTL layout ↔';
    try { localStorage.setItem('routine-studio-rtl-v1', rtl ? 'true' : 'false'); } catch {}
  });
  ui.skinType.addEventListener('change', () => { resetOutdated(); save(); });
  ui.concerns.addEventListener('change', () => { resetOutdated(); save(); });
  ui.generate.addEventListener('click', generateRoutine);
  ui.chatForm.addEventListener('submit', e => { e.preventDefault(); chat(ui.chatInput.value); });
  document.querySelectorAll('.suggestion').forEach(button => button.addEventListener('click', () => { document.querySelector('#chat').scrollIntoView({ behavior: 'smooth' }); chat(button.textContent.replace('↗', '').trim()); }));
  ui.copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(routineText); announce('Routine copied to clipboard.'); } catch { announce('Copy is unavailable in this browser. Select the text manually.'); } });
  ui.print.addEventListener('click', () => window.print());
}
main();
