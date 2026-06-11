(function () {
'use strict';

// --- storage ---
const KEYS = { customers: 'invoice-customers', invoices: 'invoice-records' };
function loadRaw(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function saveCustomers(d) { localStorage.setItem(KEYS.customers, JSON.stringify(d)); }
function saveInvoices(d)  { localStorage.setItem(KEYS.invoices,   JSON.stringify(d)); }

// --- state ---
const state = { invoices: [], customers: [], selectedId: null };

// --- helpers ---
function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function fmt(n) { return '¥' + Number(n || 0).toLocaleString('ja-JP'); }
function fmtDate(s) {
  if (!s) return '—';
  const [y, m, d] = s.split('-');
  return y + '年' + m + '月' + d + '日';
}
const STATUS_LABEL = { draft: '未請求', sent: '請求済', paid: '入金済' };
const STATUS_BADGE_CLS = { draft: 'badge-draft', sent: 'badge-sent', paid: 'badge-paid' };
function statusBadge(s) {
  return '<span class="badge ' + (STATUS_BADGE_CLS[s] || 'badge-draft') + '">'
    + (STATUS_LABEL[s] || s) + '</span>';
}
function findCustomer(id) { return state.customers.find(c => c.id === id); }
function nextInvoiceNumber() {
  const nums = state.invoices.map(i => {
    const m = (i.invoiceNumber || '').match(/INV-(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  });
  return 'INV-' + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0');
}

// --- view / pane switching ---
function showView(view) {
  ['invoices', 'payments'].forEach(v => {
    document.getElementById('view-' + v).classList.toggle('hidden', v !== view);
    document.getElementById('tab-' + v).classList.toggle('active', v === view);
  });
  if (view === 'payments') renderKanban();
}
function showPane(mode) {
  ['empty', 'detail', 'form', 'customer-form'].forEach(m => {
    document.getElementById('pane-' + m).classList.toggle('hidden', m !== mode);
  });
}

// --- invoice list ---
function renderInvoiceList() {
  const q = document.getElementById('input-search').value.trim().toLowerCase();
  let list = state.invoices.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (q) {
    list = list.filter(inv => {
      const c = findCustomer(inv.customerId);
      return (inv.invoiceNumber || '').toLowerCase().includes(q)
        || (inv.subject || '').toLowerCase().includes(q)
        || ((c && c.companyName) || '').toLowerCase().includes(q);
    });
  }
  const el = document.getElementById('invoice-list');
  if (!list.length) {
    el.innerHTML = '<p class="text-sm text-gray-400 text-center mt-8">データがありません</p>';
    return;
  }
  el.innerHTML = list.map(inv => invoiceCardHtml(inv)).join('');
  el.querySelectorAll('.list-card').forEach(card => {
    card.addEventListener('click', () => selectInvoice(card.dataset.id));
  });
}
function invoiceCardHtml(inv) {
  const c = findCustomer(inv.customerId);
  const sel = inv.id === state.selectedId ? ' selected' : '';
  const accent = { draft: 'card-accent-draft', sent: 'card-accent-sent', paid: 'card-accent-paid' }[inv.status] || 'card-accent-draft';
  return '<div class="list-card ' + accent + sel + '" data-id="' + inv.id + '">'
    + '<div class="flex justify-between items-start mb-1">'
    + '<span class="text-xs text-gray-500 font-mono">' + esc(inv.invoiceNumber) + '</span>'
    + statusBadge(inv.status) + '</div>'
    + '<div class="text-sm font-medium text-gray-800 mb-1 truncate">' + esc(inv.subject) + '</div>'
    + '<div class="flex justify-between items-center">'
    + '<span class="text-xs text-gray-500">' + esc(c ? c.companyName : '—') + '</span>'
    + '<span class="text-sm font-bold" style="color:#c15f3c;">' + fmt(inv.amount) + '</span>'
    + '</div></div>';
}

// --- select & detail ---
function selectInvoice(id) {
  state.selectedId = id;
  renderInvoiceList();
  const inv = state.invoices.find(i => i.id === id);
  if (inv) renderInvoiceDetail(inv);
}
function renderInvoiceDetail(inv) {
  const c = findCustomer(inv.customerId);
  document.getElementById('pane-detail').innerHTML = buildDetailHtml(inv, c);
  document.getElementById('btn-edit-invoice').addEventListener('click', () => openInvoiceForm(inv));
  document.getElementById('btn-delete-invoice').addEventListener('click', () => deleteInvoice(inv.id));
  document.getElementById('btn-edit-customer').addEventListener('click', () => openCustomerForm(c));
  showPane('detail');
}
function buildDetailHtml(inv, c) {
  return '<div class="flex items-center justify-between mb-6">'
    + '<h2 class="text-xl font-bold text-gray-800">' + esc(inv.invoiceNumber) + '</h2>'
    + statusBadge(inv.status) + '</div>'
    + detailInvoiceInfoHtml(inv)
    + detailCustomerHtml(c)
    + (inv.notes ? '<div class="bg-white border border-gray-200 rounded-lg shadow-sm p-5 mb-4">'
      + '<div class="detail-label">備考</div>'
      + '<div class="detail-value whitespace-pre-line">' + esc(inv.notes) + '</div></div>' : '')
    + '<div class="flex gap-3">'
    + '<button id="btn-edit-invoice" class="btn-secondary">編集</button>'
    + '<button id="btn-delete-invoice" class="btn-danger">削除</button></div>';
}
function detailInvoiceInfoHtml(inv) {
  return '<div class="bg-white border border-gray-200 rounded-lg shadow-sm p-5 mb-4">'
    + '<h3 class="text-sm font-bold text-gray-700 mb-3">請求書情報</h3>'
    + '<div class="grid grid-cols-2 gap-4">'
    + '<div><div class="detail-label">件名</div><div class="detail-value">' + esc(inv.subject) + '</div></div>'
    + '<div><div class="detail-label">請求金額</div><div class="detail-value font-bold" style="color:#c15f3c;">' + fmt(inv.amount) + '</div></div>'
    + '<div><div class="detail-label">請求日</div><div class="detail-value">' + fmtDate(inv.invoiceDate) + '</div></div>'
    + '<div><div class="detail-label">支払期限</div><div class="detail-value">' + fmtDate(inv.dueDate) + '</div></div>'
    + '</div></div>';
}
function detailCustomerHtml(c) {
  const body = c
    ? '<div class="grid grid-cols-2 gap-4">'
      + '<div><div class="detail-label">会社名</div><div class="detail-value">' + esc(c.companyName) + '</div></div>'
      + '<div><div class="detail-label">担当者名</div><div class="detail-value">' + esc(c.contactName || '—') + '</div></div>'
      + '<div><div class="detail-label">メール</div><div class="detail-value">' + esc(c.email || '—') + '</div></div>'
      + '<div><div class="detail-label">電話</div><div class="detail-value">' + esc(c.phone || '—') + '</div></div>'
      + (c.address ? '<div class="col-span-2"><div class="detail-label">住所</div><div class="detail-value">' + esc(c.address) + '</div></div>' : '')
      + '</div>'
    : '<p class="text-sm text-gray-400">取引先情報なし</p>';
  return '<div class="bg-white border border-gray-200 rounded-lg shadow-sm p-5 mb-4">'
    + '<div class="flex items-center justify-between mb-3">'
    + '<h3 class="text-sm font-bold text-gray-700">取引先情報</h3>'
    + (c ? '<button id="btn-edit-customer" class="text-xs text-gray-400 hover:text-gray-700 underline">編集</button>' : '<button id="btn-edit-customer" class="hidden"></button>')
    + '</div>' + body + '</div>';
}

// --- invoice form ---
function openInvoiceForm(inv) {
  document.getElementById('pane-form').innerHTML = buildInvoiceFormHtml(inv);
  bindInvoiceFormEvents(inv);
  showPane('form');
}
function buildInvoiceFormHtml(inv) {
  const custOpts = state.customers.map(c =>
    '<option value="' + c.id + '"' + (inv && inv.customerId === c.id ? ' selected' : '') + '>'
    + esc(c.companyName) + '</option>'
  ).join('');
  const statusOpts = ['draft', 'sent', 'paid'].map(s => {
    const sel = inv ? inv.status === s : s === 'draft';
    return '<option value="' + s + '"' + (sel ? ' selected' : '') + '>' + STATUS_LABEL[s] + '</option>';
  }).join('');
  return '<h2 class="text-xl font-bold text-gray-800 mb-6">' + (inv ? '請求書を編集' : '新規請求書') + '</h2>'
    + '<div class="bg-white border border-gray-200 rounded-lg shadow-sm p-6 mb-5">'
    + '<div class="grid grid-cols-2 gap-4">'
    + '<div><label class="form-label">請求書番号 *</label><input id="input-invoice-number" class="form-input" value="' + esc(inv ? inv.invoiceNumber : nextInvoiceNumber()) + '"></div>'
    + '<div><label class="form-label">ステータス</label><select id="input-status" class="form-input">' + statusOpts + '</select></div>'
    + '<div class="col-span-2"><label class="form-label">取引先 *</label>'
    + '<div class="flex gap-2"><select id="input-customer-id" class="form-input flex-1"><option value="">選択してください</option>' + custOpts + '</select>'
    + '<button id="btn-new-customer" type="button" class="btn-secondary whitespace-nowrap" style="font-size:.75rem;padding:.4rem .75rem;">＋ 取引先登録</button></div></div>'
    + '<div class="col-span-2"><label class="form-label">件名 *</label><input id="input-subject" class="form-input" value="' + esc(inv ? inv.subject : '') + '"></div>'
    + '<div><label class="form-label">請求金額 *</label><input id="input-amount" type="number" min="1" class="form-input" value="' + (inv ? inv.amount : '') + '"></div>'
    + '<div></div>'
    + '<div><label class="form-label">請求日 *</label><input id="input-invoice-date" type="date" class="form-input" value="' + esc(inv ? inv.invoiceDate : '') + '"></div>'
    + '<div><label class="form-label">支払期限 *</label><input id="input-due-date" type="date" class="form-input" value="' + esc(inv ? inv.dueDate : '') + '"></div>'
    + '<div class="col-span-2"><label class="form-label">備考</label><textarea id="input-notes" class="form-input resize-none" rows="3">' + esc(inv ? inv.notes : '') + '</textarea></div>'
    + '</div></div>'
    + '<div class="flex gap-3">'
    + '<button id="btn-save-invoice" class="btn-primary">保存</button>'
    + '<button id="btn-cancel-invoice" class="btn-secondary">キャンセル</button></div>';
}
function bindInvoiceFormEvents(inv) {
  document.getElementById('btn-save-invoice').addEventListener('click', () => saveInvoice(inv ? inv.id : null));
  document.getElementById('btn-cancel-invoice').addEventListener('click', () => {
    if (state.selectedId) {
      const found = state.invoices.find(i => i.id === state.selectedId);
      if (found) { renderInvoiceDetail(found); return; }
    }
    showPane('empty');
  });
  document.getElementById('btn-new-customer').addEventListener('click', () => openCustomerForm(null));
}

// --- save invoice ---
function saveInvoice(editId) {
  const invoiceNumber = document.getElementById('input-invoice-number').value.trim();
  const customerId    = document.getElementById('input-customer-id').value;
  const subject       = document.getElementById('input-subject').value.trim();
  const amount        = parseInt(document.getElementById('input-amount').value, 10);
  const status        = document.getElementById('input-status').value;
  const invoiceDate   = document.getElementById('input-invoice-date').value;
  const dueDate       = document.getElementById('input-due-date').value;
  const notes         = document.getElementById('input-notes').value.trim();
  if (!invoiceNumber || !customerId || !subject || !amount || !invoiceDate || !dueDate) {
    alert('必須項目（*）をすべて入力してください'); return;
  }
  const now = new Date().toISOString();
  let savedId = editId;
  if (editId) {
    const idx = state.invoices.findIndex(i => i.id === editId);
    if (idx >= 0) state.invoices[idx] = Object.assign({}, state.invoices[idx],
      { invoiceNumber, customerId, subject, amount, status, invoiceDate, dueDate, notes, updatedAt: now });
  } else {
    const rec = { id: crypto.randomUUID(), invoiceNumber, customerId, subject, amount, status, invoiceDate, dueDate, notes, createdAt: now, updatedAt: now };
    state.invoices.push(rec);
    savedId = rec.id;
  }
  saveInvoices(state.invoices);
  state.selectedId = savedId;
  renderInvoiceList();
  const saved = state.invoices.find(i => i.id === savedId);
  if (saved) renderInvoiceDetail(saved);
}

// --- delete invoice ---
function deleteInvoice(id) {
  if (!confirm('この請求書を削除しますか？')) return;
  state.invoices = state.invoices.filter(i => i.id !== id);
  saveInvoices(state.invoices);
  state.selectedId = null;
  renderInvoiceList();
  showPane('empty');
}

// --- customer form ---
function openCustomerForm(c) {
  document.getElementById('pane-customer-form').innerHTML = buildCustomerFormHtml(c);
  bindCustomerFormEvents(c);
  showPane('customer-form');
}
function buildCustomerFormHtml(c) {
  const v = f => esc(c ? c[f] || '' : '');
  return '<h2 class="text-xl font-bold text-gray-800 mb-6">' + (c ? '取引先を編集' : '取引先を登録') + '</h2>'
    + '<div class="bg-white border border-gray-200 rounded-lg shadow-sm p-6 mb-5">'
    + '<div class="grid grid-cols-2 gap-4">'
    + '<div class="col-span-2"><label class="form-label">会社名 *</label><input id="input-company-name" class="form-input" value="' + v('companyName') + '"></div>'
    + '<div><label class="form-label">担当者名</label><input id="input-contact-name" class="form-input" value="' + v('contactName') + '"></div>'
    + '<div><label class="form-label">メール</label><input id="input-email" type="email" class="form-input" value="' + v('email') + '"></div>'
    + '<div><label class="form-label">電話</label><input id="input-phone" class="form-input" value="' + v('phone') + '"></div>'
    + '<div><label class="form-label">住所</label><input id="input-address" class="form-input" value="' + v('address') + '"></div>'
    + '<div class="col-span-2"><label class="form-label">メモ</label><textarea id="input-customer-memo" class="form-input resize-none" rows="3">' + v('memo') + '</textarea></div>'
    + '</div></div>'
    + '<div class="flex gap-3">'
    + '<button id="btn-save-customer" class="btn-primary">保存</button>'
    + '<button id="btn-cancel-customer" class="btn-secondary">キャンセル</button>'
    + (c ? '<button id="btn-delete-customer" class="btn-danger" style="margin-left:auto;">削除</button>' : '')
    + '</div>';
}
function bindCustomerFormEvents(c) {
  document.getElementById('btn-save-customer').addEventListener('click', () => saveCustomer(c ? c.id : null));
  document.getElementById('btn-cancel-customer').addEventListener('click', () => {
    if (state.selectedId) {
      const inv = state.invoices.find(i => i.id === state.selectedId);
      if (inv) { renderInvoiceDetail(inv); return; }
    }
    openInvoiceForm(null);
  });
  const delBtn = document.getElementById('btn-delete-customer');
  if (delBtn) delBtn.addEventListener('click', () => deleteCustomer(c.id));
}

// --- save customer ---
function saveCustomer(editId) {
  const companyName = document.getElementById('input-company-name').value.trim();
  if (!companyName) { alert('会社名は必須です'); return; }
  const now = new Date().toISOString();
  const fields = {
    companyName,
    contactName: document.getElementById('input-contact-name').value.trim(),
    email:       document.getElementById('input-email').value.trim(),
    phone:       document.getElementById('input-phone').value.trim(),
    address:     document.getElementById('input-address').value.trim(),
    memo:        document.getElementById('input-customer-memo').value.trim(),
  };
  let savedCustomerId = editId;
  if (editId) {
    const idx = state.customers.findIndex(c => c.id === editId);
    if (idx >= 0) Object.assign(state.customers[idx], fields);
  } else {
    const rec = Object.assign({ id: crypto.randomUUID(), createdAt: now }, fields);
    state.customers.push(rec);
    savedCustomerId = rec.id;
  }
  saveCustomers(state.customers);
  if (editId && state.selectedId) {
    const inv = state.invoices.find(i => i.id === state.selectedId);
    if (inv) { renderInvoiceDetail(inv); return; }
  }
  openInvoiceForm(null);
  setTimeout(() => {
    const sel = document.getElementById('input-customer-id');
    if (sel) sel.value = savedCustomerId;
  }, 0);
}

// --- delete customer ---
function deleteCustomer(id) {
  if (!confirm('この取引先を削除すると、関連する請求書もすべて削除されます。よろしいですか？')) return;
  state.customers = state.customers.filter(c => c.id !== id);
  state.invoices  = state.invoices.filter(i => i.customerId !== id);
  saveCustomers(state.customers);
  saveInvoices(state.invoices);
  state.selectedId = null;
  renderInvoiceList();
  showPane('empty');
}

// --- kanban ---
function renderKanban() {
  ['draft', 'sent', 'paid'].forEach(status => {
    const list = state.invoices
      .filter(i => i.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const col = document.getElementById('kanban-' + status);
    const countEl = document.getElementById('kanban-count-' + status);
    if (countEl) countEl.textContent = list.length + '件';
    col.innerHTML = list.length
      ? list.map(inv => kanbanCardHtml(inv)).join('')
      : '<p class="text-xs text-gray-400 text-center mt-6">なし</p>';
    col.querySelectorAll('.kanban-card').forEach(card => {
      bindKanbanCard(card);
    });
  });
}
function kanbanCardHtml(inv) {
  const c = findCustomer(inv.customerId);
  const accent = { draft: 'card-accent-draft', sent: 'card-accent-sent', paid: 'card-accent-paid' }[inv.status] || '';
  const prevBtn = inv.status !== 'draft'
    ? '<button class="kanban-btn text-xs text-gray-500 hover:text-gray-800 px-2 py-0.5 rounded border border-gray-200 hover:border-gray-400" data-dir="prev">←</button>' : '';
  const nextBtn = inv.status !== 'paid'
    ? '<button class="kanban-btn text-xs text-gray-500 hover:text-gray-800 px-2 py-0.5 rounded border border-gray-200 hover:border-gray-400" data-dir="next">→</button>' : '';
  return '<div class="kanban-card list-card ' + accent + '" data-id="' + inv.id + '">'
    + '<div class="text-xs font-mono text-gray-400 mb-1">' + esc(inv.invoiceNumber) + '</div>'
    + '<div class="text-sm font-medium text-gray-800 mb-0.5 truncate">' + esc(c ? c.companyName : '—') + '</div>'
    + '<div class="text-sm font-bold mb-1" style="color:#c15f3c;">' + fmt(inv.amount) + '</div>'
    + '<div class="text-xs text-gray-400 mb-2">' + esc(inv.invoiceDate || '') + '</div>'
    + '<div class="flex justify-end gap-1">' + prevBtn + nextBtn + '</div></div>';
}
function bindKanbanCard(card) {
  card.addEventListener('click', e => {
    if (e.target.classList.contains('kanban-btn')) return;
    showView('invoices');
    selectInvoice(card.dataset.id);
  });
  card.querySelectorAll('.kanban-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      moveStatus(card.dataset.id, btn.dataset.dir);
    });
  });
}
function moveStatus(id, dir) {
  const order = ['draft', 'sent', 'paid'];
  const inv = state.invoices.find(i => i.id === id);
  if (!inv) return;
  const newIdx = order.indexOf(inv.status) + (dir === 'next' ? 1 : -1);
  if (newIdx < 0 || newIdx >= order.length) return;
  inv.status = order[newIdx];
  inv.updatedAt = new Date().toISOString();
  saveInvoices(state.invoices);
  renderKanban();
}

// --- seed ---
function seedData() {
  const now = new Date().toISOString();
  const d = (y, m, dd) => y + '-' + String(m).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
  const customers = [
    { id: crypto.randomUUID(), companyName: '株式会社ネクストリンク',       contactName: '田中 誠', email: 'tanaka@nextlink.example',    phone: '03-1234-5678', address: '東京都渋谷区1-2-3',       memo: '', createdAt: now },
    { id: crypto.randomUUID(), companyName: 'フューチャーワークス合同会社', contactName: '佐藤 彩', email: 'sato@futureworks.example',    phone: '06-2345-6789', address: '大阪府大阪市中央区4-5-6', memo: '', createdAt: now },
    { id: crypto.randomUUID(), companyName: 'オレンジデザイン株式会社',     contactName: '山田 健', email: 'yamada@orangedesign.example', phone: '052-3456-7890', address: '愛知県名古屋市中区7-8-9', memo: '', createdAt: now },
  ];
  const mk = (n, cIdx, subj, amt, stat, iDate, dDate, caDate) => ({
    id: crypto.randomUUID(), customerId: customers[cIdx].id,
    invoiceNumber: 'INV-' + String(n).padStart(4, '0'),
    subject: subj, amount: amt, status: stat,
    invoiceDate: iDate, dueDate: dDate, notes: '',
    createdAt: new Date(caDate).toISOString(), updatedAt: now,
  });
  const invoices = [
    mk(1, 0, 'Webサイト制作費',       300000, 'paid',  d(2026,3,31), d(2026,4,30), '2026-03-31'),
    mk(2, 1, 'システム保守費 4月分',    80000, 'paid',  d(2026,4,30), d(2026,5,31), '2026-04-30'),
    mk(3, 2, 'ロゴデザイン制作費',     150000, 'sent',  d(2026,5,15), d(2026,6,15), '2026-05-15'),
    mk(4, 0, 'LP制作費',              200000, 'sent',  d(2026,5,31), d(2026,6,30), '2026-05-31'),
    mk(5, 1, 'システム保守費 5月分',    80000, 'draft', d(2026,6,1),  d(2026,6,30), '2026-06-01'),
  ];
  saveCustomers(customers);
  saveInvoices(invoices);
  return { customers, invoices };
}

// --- events ---
function bindEvents() {
  document.getElementById('tab-invoices').addEventListener('click', () => showView('invoices'));
  document.getElementById('tab-payments').addEventListener('click', () => showView('payments'));
  document.getElementById('input-search').addEventListener('input', renderInvoiceList);
  document.getElementById('btn-new-invoice').addEventListener('click', () => {
    state.selectedId = null;
    renderInvoiceList();
    openInvoiceForm(null);
  });
}

// --- init ---
function init() {
  const rawC = loadRaw(KEYS.customers);
  const rawI = loadRaw(KEYS.invoices);
  if (rawC === null && rawI === null) {
    const seeded = seedData();
    state.customers = seeded.customers;
    state.invoices  = seeded.invoices;
  } else {
    state.customers = rawC || [];
    state.invoices  = rawI || [];
  }
  bindEvents();
  renderInvoiceList();
  showPane('empty');
}

init();

})();
