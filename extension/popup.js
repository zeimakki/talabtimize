let supabase;
let currentUser = null;
let currentList = null;
let allLists = [];
let allStores = [];

document.addEventListener('DOMContentLoaded', async () => {
  try {
    console.log('Extension popup loaded');

    if (typeof SupabaseClient === 'undefined') {
      console.error('SupabaseClient is not defined');
      return;
    }

    if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_ANON_KEY === 'undefined') {
      console.error('Supabase config not loaded');
      return;
    }

    supabase = new SupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('Supabase client initialized');

    const session = await supabase.getSession();
    console.log('Session:', session);

    if (session && session.user) {
      currentUser = session.user;
      showMainSection();
      await loadData();
    } else {
      showAuthSection();
    }

    setupEventListeners();
  } catch (error) {
    console.error('Error initializing popup:', error);
    document.body.innerHTML = `<div style="padding: 20px; color: red;">Error: ${error.message}</div>`;
  }
});

function setupEventListeners() {
  document.getElementById('show-signup').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('login-form').classList.add('hidden');
    document.getElementById('signup-form').classList.remove('hidden');
  });

  document.getElementById('show-login').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('signup-form').classList.add('hidden');
    document.getElementById('login-form').classList.remove('hidden');
  });

  document.getElementById('signup-btn').addEventListener('click', handleSignup);
  document.getElementById('login-btn').addEventListener('click', handleLogin);
  document.getElementById('logout-btn').addEventListener('click', handleLogout);

  document.getElementById('new-list-btn').addEventListener('click', createNewList);
  document.getElementById('back-to-lists').addEventListener('click', () => {
    document.getElementById('list-detail').classList.add('hidden');
    document.getElementById('lists-container').parentElement.classList.remove('hidden');
    currentList = null;
    document.getElementById('comparison-results').classList.add('hidden');
  });

  document.getElementById('item-preference').addEventListener('change', (e) => {
    const detailInput = document.getElementById('item-preference-detail');
    if (e.target.value === 'country_specific') {
      detailInput.classList.remove('hidden');
    } else {
      detailInput.classList.add('hidden');
    }
  });

  document.getElementById('add-item-btn').addEventListener('click', addItemToList);
  document.getElementById('start-capture-btn').addEventListener('click', startCapture);
  document.getElementById('stop-capture-btn').addEventListener('click', stopCapture);
  document.getElementById('run-comparison-btn').addEventListener('click', runComparison);

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'captureUpdate') {
      const countEl = document.getElementById('capture-count');
      if (countEl) {
        countEl.textContent = message.count || 0;
      }
    }
  });
}

async function handleSignup() {
  const email = document.getElementById('signup-email').value;
  const password = document.getElementById('signup-password').value;

  if (!email || !password) {
    showError('Please enter email and password');
    return;
  }

  showLoading(true);

  try {
    const { user, error } = await supabase.signUp(email, password);

    if (error) throw error;

    currentUser = user;
    showMainSection();
    await loadData();
  } catch (error) {
    showError(error.message);
  } finally {
    showLoading(false);
  }
}

async function handleLogin() {
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showError('Please enter email and password');
    return;
  }

  showLoading(true);

  try {
    const result = await supabase.signIn(email, password);

    if (result.error) throw result.error;

    currentUser = result.user;
    showMainSection();
    await loadData();
  } catch (error) {
    showError(error.message);
  } finally {
    showLoading(false);
  }
}

async function handleLogout() {
  await supabase.signOut();
  currentUser = null;
  showAuthSection();
}

function showAuthSection() {
  document.getElementById('auth-section').classList.remove('hidden');
  document.getElementById('main-section').classList.add('hidden');
}

function showMainSection() {
  document.getElementById('auth-section').classList.add('hidden');
  document.getElementById('main-section').classList.remove('hidden');
}

function showError(message) {
  const errorEl = document.getElementById('auth-error');
  errorEl.textContent = message;
  errorEl.classList.remove('hidden');
  setTimeout(() => errorEl.classList.add('hidden'), 5000);
}

function showLoading(show) {
  document.getElementById('loading').classList.toggle('hidden', !show);
}


async function loadData() {
  await Promise.all([
    loadShoppingLists(),
    loadStores()
  ]);
}

async function loadShoppingLists() {
  try {
    const query = await supabase.from('shopping_lists');
    const { data, error } = await query
      .select('*')
      .eq('user_id', currentUser.id)
      .order('created_at', { ascending: false })
      .execute();

    console.log('Shopping lists query result:', { data, error });

    if (error) {
      console.error('Error loading shopping lists:', error);
      return;
    }

    if (data) {
      allLists = data;
      console.log('Loaded lists:', allLists);
      renderLists();
    }
  } catch (error) {
    console.error('Exception loading shopping lists:', error);
  }
}

async function loadStores() {
  const query = await supabase.from('stores');
  const { data, error } = await query
    .select('*')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .execute();

  if (!error && data) {
    allStores = data;
  }
}

function renderLists() {
  const container = document.getElementById('lists-container');

  if (allLists.length === 0) {
    container.innerHTML = '<p style="color: #999; text-align: center; padding: 20px;">No shopping lists yet. Create one to get started!</p>';
    return;
  }

  container.innerHTML = allLists.map(list => `
    <div class="list-item" data-id="${list.id}">
      <h4>${list.name}</h4>
      <p>Created ${new Date(list.created_at).toLocaleDateString()}</p>
    </div>
  `).join('');

  container.querySelectorAll('.list-item').forEach(item => {
    item.addEventListener('click', () => openList(item.dataset.id));
  });
}

async function createNewList() {
  const name = prompt('Enter list name:');
  if (!name) return;

  showLoading(true);

  try {
    const query = await supabase.from('shopping_lists');
    const { data, error } = await query.insert({
      user_id: currentUser.id,
      name: name
    });

    if (error) throw error;

    await loadShoppingLists();
  } catch (error) {
    alert('Error creating list: ' + error.message);
  } finally {
    showLoading(false);
  }
}

async function openList(listId) {
  currentList = allLists.find(l => l.id === listId);

  if (!currentList) return;

  document.getElementById('lists-container').parentElement.classList.add('hidden');
  document.getElementById('list-detail').classList.remove('hidden');
  document.getElementById('list-name').textContent = currentList.name;

  await Promise.all([
    loadListItems(),
    loadStoresForComparison()
  ]);
}

async function loadListItems() {
  try {
    const query = await supabase.from('shopping_list_items');
    const { data, error } = await query
      .select('*')
      .eq('shopping_list_id', currentList.id)
      .order('created_at', { ascending: false })
      .execute();

    console.log('Load list items result:', { data, error, listId: currentList.id });

    if (error) {
      console.error('Error loading list items:', error);
      return;
    }

    if (data) {
      renderListItems(data);
    }
  } catch (error) {
    console.error('Exception loading list items:', error);
  }
}

function renderListItems(items) {
  const container = document.getElementById('items-container');

  if (items.length === 0) {
    container.innerHTML = '<p style="color: #999; text-align: center; padding: 20px;">No items yet. Add items above!</p>';
    return;
  }

  container.innerHTML = items.map(item => `
    <div class="item-card">
      <div class="item-info">
        <h5>${item.product_name}</h5>
        <p>${item.quantity} ${item.unit} - ${item.preference}${item.preference_detail ? ': ' + item.preference_detail : ''}</p>
      </div>
      <div class="item-actions">
        <button onclick="deleteItem('${item.id}')">Delete</button>
      </div>
    </div>
  `).join('');
}

async function addItemToList() {
  const name = document.getElementById('item-name').value;
  const quantity = document.getElementById('item-quantity').value;
  const unit = document.getElementById('item-unit').value;
  const preference = document.getElementById('item-preference').value;
  const preferenceDetail = document.getElementById('item-preference-detail').value;

  if (!name || !quantity) {
    alert('Please enter product name and quantity');
    return;
  }

  showLoading(true);

  try {
    const query = await supabase.from('shopping_list_items');
    const { data, error } = await query.insert({
      shopping_list_id: currentList.id,
      product_name: name,
      quantity: parseFloat(quantity),
      unit: unit,
      preference: preference,
      preference_detail: preference === 'country_specific' ? preferenceDetail : null
    });

    if (error) throw error;

    document.getElementById('item-name').value = '';
    document.getElementById('item-quantity').value = '';
    document.getElementById('item-preference-detail').value = '';

    await loadListItems();
  } catch (error) {
    alert('Error adding item: ' + error.message);
  } finally {
    showLoading(false);
  }
}

window.deleteItem = async function(itemId) {
  if (!confirm('Delete this item?')) return;

  showLoading(true);

  try {
    const query = await supabase.from('shopping_list_items');
    await query.eq('id', itemId).delete();
    await loadListItems();
  } catch (error) {
    alert('Error deleting item: ' + error.message);
  } finally {
    showLoading(false);
  }
};

async function startCapture() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab.url.includes('talabat.com')) {
    alert('Please navigate to a Talabat store page first!');
    return;
  }

  if (!currentList) {
    alert('Please select a shopping list first!');
    return;
  }

  const query = await supabase.from('shopping_list_items');
  const { data: items, error } = await query
    .select('*')
    .eq('shopping_list_id', currentList.id)
    .execute();

  console.log('Shopping list items query result:', { items, error, listId: currentList.id });

  if (error) {
    alert('Error loading shopping list items: ' + error.message);
    console.error('Error:', error);
    return;
  }

  if (!items || items.length === 0) {
    alert('Please add items to your shopping list first!');
    return;
  }

  const storeName = tab.title.split('|')[0].trim();

  const existingStore = allStores.find(s => s.store_url === tab.url);

  if (!existingStore) {
    const storeQuery = await supabase.from('stores');
    const { data: storeData, error: storeError } = await storeQuery.insert({
      user_id: currentUser.id,
      store_name: storeName,
      store_url: tab.url,
      delivery_time: 'Unknown'
    });

    if (!storeError) {
      await loadStores();
    }
  }

  try {
    await chrome.tabs.sendMessage(tab.id, {
      action: 'startCapture',
      list: {
        id: currentList.id,
        items: items
      }
    });

    document.getElementById('start-capture-btn').classList.add('hidden');
    document.getElementById('stop-capture-btn').classList.remove('hidden');
    document.getElementById('current-store-info').classList.remove('hidden');
    document.getElementById('store-name').textContent = storeName;
    document.getElementById('capture-count').textContent = '0';
  } catch (error) {
    console.error('Error starting capture:', error);

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });

      await chrome.tabs.sendMessage(tab.id, {
        action: 'startCapture',
        list: {
          id: currentList.id,
          items: items
        }
      });

      document.getElementById('start-capture-btn').classList.add('hidden');
      document.getElementById('stop-capture-btn').classList.remove('hidden');
      document.getElementById('current-store-info').classList.remove('hidden');
      document.getElementById('store-name').textContent = storeName;
      document.getElementById('capture-count').textContent = '0';
    } catch (injectError) {
      console.error('Error injecting content script:', injectError);
      alert('Could not start capture mode. Please refresh the Talabat page and try again.');
    }
  }
}

async function stopCapture() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'stopCapture' });
  } catch (error) {
    console.error('Error stopping capture:', error);
  }

  document.getElementById('start-capture-btn').classList.remove('hidden');
  document.getElementById('stop-capture-btn').classList.add('hidden');
  document.getElementById('current-store-info').classList.add('hidden');

  await saveCapturedProducts();
}

async function loadStoresForComparison() {
  try {
    console.log('Loading stores for comparison');
    const checklist = document.getElementById('stores-checklist');

    if (allStores.length === 0) {
      checklist.innerHTML = '<p style="color: #999; padding: 12px;">No stores captured yet. Start capturing products first.</p>';
      return;
    }

    checklist.innerHTML = allStores.map(store => `
      <div class="store-checkbox">
        <input type="checkbox" id="store-${store.id}" value="${store.id}">
        <label for="store-${store.id}">${store.store_name}</label>
      </div>
    `).join('');
  } catch (error) {
    console.error('Error loading stores for comparison:', error);
  }
}

async function saveCapturedProducts() {
  chrome.runtime.sendMessage({ action: 'getCapturedProducts' }, async (response) => {
    if (!response.products || response.products.length === 0) {
      return;
    }

    showLoading(true);

    try {
      for (const product of response.products) {
        const store = allStores.find(s => s.store_url === product.url);

        if (store) {
          const query = await supabase.from('products');
          await query.insert({
            store_id: store.id,
            product_name: product.name,
            price: product.price,
            unit: product.unit || 'pieces',
            image_url: product.imageUrl,
            product_url: product.url
          });
        }
      }

      chrome.runtime.sendMessage({ action: 'clearCapturedProducts' });

      alert('Products saved successfully!');
    } catch (error) {
      alert('Error saving products: ' + error.message);
    } finally {
      showLoading(false);
    }
  });
}


async function runComparison() {
  if (!currentList) {
    alert('Please select a shopping list');
    return;
  }

  const listId = currentList.id;

  const selectedStores = Array.from(document.querySelectorAll('#stores-checklist input:checked'))
    .map(cb => cb.value);

  if (selectedStores.length === 0) {
    alert('Please select at least one store');
    return;
  }

  if (selectedStores.length > 5) {
    alert('Please select maximum 5 stores');
    return;
  }

  showLoading(true);

  try {
    const listQuery = await supabase.from('shopping_list_items');
    const { data: items } = await listQuery
      .select('*')
      .eq('shopping_list_id', listId)
      .execute();

    const results = [];

    for (const storeId of selectedStores) {
      const store = allStores.find(s => s.id === storeId);
      const productsQuery = await supabase.from('products');
      const { data: products } = await productsQuery
        .select('*')
        .eq('store_id', storeId)
        .execute();

      let total = 0;
      const missing = [];
      const matched = [];

      for (const item of items) {
        const match = findBestMatch(item, products);

        if (match) {
          total += match.price * item.quantity;
          matched.push({ item, product: match });
        } else {
          missing.push(item.product_name);
        }
      }

      results.push({
        store,
        total,
        missing,
        matched,
        completeness: ((matched.length / items.length) * 100).toFixed(0)
      });
    }

    results.sort((a, b) => {
      if (a.completeness !== b.completeness) {
        return b.completeness - a.completeness;
      }
      return a.total - b.total;
    });

    displayComparisonResults(results);
  } catch (error) {
    alert('Error running comparison: ' + error.message);
  } finally {
    showLoading(false);
  }
}

function findBestMatch(item, products) {
  const nameWords = item.product_name.toLowerCase().split(' ');

  let bestMatch = null;
  let bestScore = 0;

  for (const product of products) {
    const productName = product.product_name.toLowerCase();
    let score = 0;

    for (const word of nameWords) {
      if (productName.includes(word)) {
        score += 1;
      }
    }

    if (item.preference === 'organic' && product.is_organic) score += 2;
    if (item.preference === 'local' && product.is_local) score += 2;
    if (item.preference === 'country_specific' &&
        product.origin_country &&
        product.origin_country.toLowerCase().includes(item.preference_detail.toLowerCase())) {
      score += 3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = product;
    } else if (score === bestScore && bestMatch) {
      if (item.preference === 'cheapest' && product.price < bestMatch.price) {
        bestMatch = product;
      }
    }
  }

  return bestScore > 0 ? bestMatch : null;
}

function displayComparisonResults(results) {
  const resultsContainer = document.getElementById('comparison-results');
  const summaryContainer = document.getElementById('results-summary');
  const detailContainer = document.getElementById('results-detail');

  resultsContainer.classList.remove('hidden');

  const best = results[0];
  summaryContainer.innerHTML = `
    <h4>Best Option: ${best.store.store_name}</h4>
    <p><strong>Total:</strong> ${best.total.toFixed(2)} AED</p>
    <p><strong>Completeness:</strong> ${best.completeness}%</p>
    ${best.missing.length > 0 ? `<p><strong>Missing:</strong> ${best.missing.join(', ')}</p>` : ''}
  `;

  detailContainer.innerHTML = results.map((result, index) => `
    <div class="result-card ${index === 0 ? 'best' : ''}">
      <h5>${index === 0 ? '🏆 ' : ''}${result.store.store_name}</h5>
      <p class="price">${result.total.toFixed(2)} AED</p>
      <p>Completeness: ${result.completeness}%</p>
      <p>Delivery: ${result.store.delivery_time}</p>
      ${result.missing.length > 0 ? `<p style="color: #e53935; font-size: 12px;">Missing: ${result.missing.join(', ')}</p>` : ''}
    </div>
  `).join('');
}
