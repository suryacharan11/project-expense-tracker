// Landing behavior with optional auth and per-user storage
document.addEventListener('DOMContentLoaded', function(){
  const isAuthed = !!(window.Auth && Auth.isAuthenticated());

  // Header buttons
  const loginBtn = document.getElementById('loginBtn');
  const signupBtn = document.getElementById('signupBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const authChoice = document.getElementById('authChoice');
  const chooseNewUser = document.getElementById('chooseNewUser');
  const chooseExistingUser = document.getElementById('chooseExistingUser');

  if(loginBtn){ loginBtn.hidden = isAuthed; loginBtn.addEventListener('click', ()=> window.location.href = 'login.html'); }
  if(signupBtn){ signupBtn.hidden = isAuthed; signupBtn.addEventListener('click', ()=> window.location.href = 'signup.html'); }
  if(logoutBtn){ logoutBtn.hidden = !isAuthed; logoutBtn.addEventListener('click', ()=> { Auth.logout(); window.location.reload(); }); }

  // Show two-option chooser for guests
  if(!isAuthed && authChoice){
    authChoice.hidden = false;
  }
  if(chooseNewUser){ chooseNewUser.addEventListener('click', ()=> window.location.href = 'signup.html'); }
  if(chooseExistingUser){ chooseExistingUser.addEventListener('click', ()=> window.location.href = 'login.html'); }

  // DOM refs
  const form = document.getElementById('transactionForm');
  const nameInput = document.getElementById('transactionName');
  const amountInput = document.getElementById('transactionAmount');
  const typeSelect = document.getElementById('transactionType');
  const categorySelect = document.getElementById('transactionCategory');
  const dateInput = document.getElementById('transactionDate');
  const warningP = document.getElementById('formWarning');
  const dateBanner = document.getElementById('currentDateText');

  const balanceEl = document.getElementById('balance');
  const totalIncomeEl = document.getElementById('totalIncome');
  const totalExpenseEl = document.getElementById('totalExpense');
  const totalSavingsEl = document.getElementById('totalSavings');
  const listEl = document.getElementById('transactionList');
  const showMoreBtn = document.getElementById('showMoreBtn');
  const showLessBtn = document.getElementById('showLessBtn');
  const clearAllBtn = document.getElementById('clearAllBtn');
  const filterMonth = document.getElementById('filterMonth');
  const filterCategory = document.getElementById('filterCategory');
  const exportBtn = document.getElementById('exportCSV');
  let undoToast = document.getElementById('undoToast');
  let undoBtn = document.getElementById('undoBtn');

  function formatCurrency(value){
    return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  }

  function computeTotals(txs){
    let income = 0; let expense = 0; let savings = 0;
    for(const tx of txs){
      const val = Number(tx.amount) || 0;
      const isSavings = String(tx.category).toLowerCase() === 'savings';
      if(isSavings){
        savings += val;
        // Do NOT include savings in expenses
        if(tx.type === 'income') income += val; // in case someone logs savings as income
        continue;
      }
      if(tx.type === 'income') income += val; else expense += val;
    }
    return { income, expense, savings, balance: income - expense - savings };
  }

  // Filtering helpers
  const monthKeys = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  const categoryMap = {
    food: ['groceries','food'],
    transport: ['transport'],
    housing: ['housing','rent','mortgage'],
    utilities: ['utilities','bills'],
    entertainment: ['entertainment'],
    other: ['other','general']
  };
  function categoryMatches(selected, actual){
    if(selected === 'all') return true;
    const list = categoryMap[selected] || [selected];
    const actualLc = String(actual || '').toLowerCase();
    return list.some(x => actualLc === x);
  }
  function monthMatches(selected, dateStr){
    if(selected === 'all') return true;
    const d = new Date(dateStr);
    const m = d.getMonth(); // 0-11
    return monthKeys[m] === selected;
  }
  function applyFilters(txs){
    const m = filterMonth ? filterMonth.value : 'all';
    const c = filterCategory ? filterCategory.value : 'all';
    return txs.filter(tx => monthMatches(m, tx.date) && categoryMatches(c, tx.category));
  }

  // Storage helpers (only if logged in)
  let STORAGE_KEY = null;
  function loadTransactions(){
    if(!STORAGE_KEY) return [];
    try{ return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }catch{ return [] }
  }
  function saveTransactions(txs){
    if(!STORAGE_KEY) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(txs));
  }

  if(isAuthed){
    const user = Auth.currentUser();
    STORAGE_KEY = `et_tx_${user.id}`;
  }

  // Date banner
  if(dateBanner){
    const now = new Date();
    const weekday = now.toLocaleDateString(undefined, { weekday: 'long' });
    const month = now.toLocaleDateString(undefined, { month: 'long' });
    const day = now.getDate();
    const year = now.getFullYear();
    dateBanner.textContent = `${weekday}, ${month} ${day}, ${year}`;
  }

  let listLimit = 3;
  function renderList(txs){
    listEl.innerHTML = '';
    const toShow = txs.slice(0, listLimit);
    for(const tx of toShow){
      const li = document.createElement('li');
      const isSavings = String(tx.category).toLowerCase() === 'savings';
      li.className = `tx ${tx.type}${isSavings ? ' savings' : ''}`;
      const left = document.createElement('div');
      const nameDiv = document.createElement('div');
      nameDiv.textContent = tx.name;
      const metaDiv = document.createElement('div');
      metaDiv.className = 'meta';
      const dateObj = new Date(tx.date);
      const dateStr = dateObj.toLocaleDateString();
      const timeStr = (tx.createdAt ? new Date(tx.createdAt) : dateObj).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      metaDiv.textContent = `${tx.category} • ${dateStr} ${timeStr}`;
      left.appendChild(nameDiv);
      left.appendChild(metaDiv);
      const rightWrap = document.createElement('div');
      rightWrap.style.display = 'flex';
      rightWrap.style.gap = '8px';
      rightWrap.style.alignItems = 'center';

      const amountDiv = document.createElement('div');
      amountDiv.className = 'amount';
      const sign = isSavings ? 1 : (tx.type === 'expense' ? -1 : 1);
      amountDiv.textContent = formatCurrency(sign * Math.abs(Number(tx.amount)));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function(){
        if(!isAuthed){ window.location.href = 'login.html'; return; }
        deleteTransaction(tx.id);
      });

      rightWrap.appendChild(amountDiv);
      rightWrap.appendChild(delBtn);

      li.appendChild(left);
      li.appendChild(rightWrap);
      listEl.appendChild(li);
    }
    if(showMoreBtn){ showMoreBtn.hidden = txs.length <= listLimit; }
    if(showLessBtn){ showLessBtn.hidden = listLimit <= 3; }
  }

  function deleteTransaction(id){
    const txs = loadTransactions();
    const idx = txs.findIndex(t => t.id === id);
    if(idx === -1) return;
    const removed = txs.splice(idx,1)[0];
    saveTransactions(txs);
    render();
    showUndo(removed);
  }

  let undoTimer = null; let lastDeleted = null;
  function showUndo(tx){
    // Ensure references exist (in case DOM changed)
    if(!undoToast) undoToast = document.getElementById('undoToast');
    if(!undoBtn) undoBtn = document.getElementById('undoBtn');
    lastDeleted = tx;
    if(undoToast){ undoToast.hidden = false; }
    if(undoTimer) clearTimeout(undoTimer);
    undoTimer = setTimeout(()=>{ hideUndo(); }, 4000);
  }
  function hideUndo(){
    if(undoToast){ undoToast.hidden = true; }
    lastDeleted = null;
    if(undoTimer){ clearTimeout(undoTimer); undoTimer = null; }
  }
  function attachUndo(){
    if(!undoBtn) return;
    undoBtn.onclick = function(){
      if(!lastDeleted) { hideUndo(); return; }
      const txs = loadTransactions();
      txs.push(lastDeleted);
      // Keep stable order by createdAt
      txs.sort((a,b)=> (a.createdAt||0) - (b.createdAt||0));
      saveTransactions(txs);
      render();
      hideUndo();
    };
  }
  attachUndo();

  function render(){
    const txs = loadTransactions();
    const filtered = applyFilters(txs);
    const totals = computeTotals(filtered);
    balanceEl.textContent = formatCurrency(totals.balance);
    totalIncomeEl.textContent = formatCurrency(totals.income);
    totalExpenseEl.textContent = formatCurrency(totals.expense);
    if(totalSavingsEl){ totalSavingsEl.textContent = formatCurrency(totals.savings); }
    renderList(filtered);
  }

  // Add new transaction (gate by auth)
  if(form){
    form.addEventListener('submit', function(e){
      e.preventDefault();
      warningP.hidden = true; warningP.textContent = '';

      if(!isAuthed){
        warningP.textContent = 'Please log in to record a transaction.';
        warningP.hidden = false;
        setTimeout(()=>{ window.location.href = 'login.html'; }, 800);
        return;
      }

      const name = nameInput.value.trim();
      const amountRaw = amountInput.value;
      const amount = Number(amountRaw);
      const type = typeSelect.value;
      const category = categorySelect.value;
      const date = dateInput.value || new Date().toISOString().slice(0,10);

      if(!name || !isFinite(amount) || amount <= 0){
        warningP.textContent = 'Please enter a valid name and a positive amount.';
        warningP.hidden = false;
        return;
      }

      const txs = loadTransactions();
      const tx = {
        id: 't_'+Date.now(),
        name,
        amount: Math.round(amount * 100) / 100,
        type,
        category,
        date: new Date(date).toISOString(),
        createdAt: Date.now()
      };
      txs.push(tx);
      saveTransactions(txs);
      render();
      form.reset();
    });
  }

  // Clear all (gate by auth)
  if(clearAllBtn){
    clearAllBtn.addEventListener('click', function(){
      if(!isAuthed){ window.location.href = 'login.html'; return; }
      localStorage.removeItem(STORAGE_KEY);
      render();
    });
  }

  // Filters: re-render on change
  if(filterMonth){ filterMonth.addEventListener('change', render); }
  if(filterCategory){ filterCategory.addEventListener('change', render); }
  if(showMoreBtn){
    showMoreBtn.addEventListener('click', function(){
      listLimit += 5;
      render();
    });
  }
  if(showLessBtn){
    showLessBtn.addEventListener('click', function(){
      listLimit = 3;
      render();
    });
  }

  // Export CSV of currently filtered transactions
  if(exportBtn){
    exportBtn.addEventListener('click', function(){
      if(!isAuthed){ window.location.href = 'login.html'; return; }
      const txs = loadTransactions();
      const filtered = applyFilters(txs);
      const headers = ['id','name','amount','type','category','date','createdAt'];
      const rows = [headers.join(',')];
      for(const t of filtered){
        const r = [
          t.id,
          (t.name||'').replaceAll('"','""'),
          Number(t.amount).toFixed(2),
          t.type,
          t.category,
          new Date(t.date).toISOString(),
          t.createdAt ? new Date(t.createdAt).toISOString() : ''
        ];
        // Quote fields that may contain commas
        rows.push(r.map((v,i)=> i===1 ? `"${v}"` : String(v)).join(','));
      }
      const csv = '\ufeff' + rows.join('\n'); // BOM for Excel
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const d = new Date();
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth()+1).padStart(2,'0');
      const dd = String(d.getDate()).padStart(2,'0');
      a.href = url;
      a.download = `expenses_${yyyy}-${mm}-${dd}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  // Initial UI
  render();
});