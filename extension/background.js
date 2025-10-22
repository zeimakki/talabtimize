importScripts('config.js', 'supabase.js');

let supabase;

function initSupabase() {
  if (!supabase) {
    supabase = new SupabaseClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
  }
  return supabase;
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('Talabat Price Comparison extension installed');
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'captureProduct') {
    handleCaptureProduct(request.data)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (request.action === 'getCapturedProducts') {
    chrome.storage.local.get(['capturedProducts'], (result) => {
      sendResponse({ products: result.capturedProducts || [] });
    });
    return true;
  }

  if (request.action === 'clearCapturedProducts') {
    chrome.storage.local.set({ capturedProducts: [] }, () => {
      chrome.runtime.sendMessage({ action: 'captureUpdate', count: 0 }).catch(() => {});
      sendResponse({ success: true });
    });
    return true;
  }
});

async function handleCaptureProduct(productData) {
  try {
    const sb = initSupabase();
    await sb.getSession();

    const store = await getOrCreateStore(productData);

    if (!store) {
      return { success: false, error: 'Could not get store' };
    }

    const listItem = await findMatchingListItem(productData);

    if (!listItem) {
      return { success: false, error: 'Could not find matching list item' };
    }

    const query = await sb.from('prices');
    const { data, error } = await query.insert({
      item_id: listItem.id,
      store_id: store.id,
      price: productData.price,
      unit: productData.unit || 'pieces',
      quantity: productData.quantity || 1,
      product_name: productData.name,
      product_url: productData.url,
      image_url: productData.imageUrl
    });

    if (error) {
      console.error('Error saving price:', error);
      return { success: false, error: error.message };
    } else {
      chrome.storage.local.get(['capturedProducts'], (result) => {
        const captured = result.capturedProducts || [];
        captured.push(productData);
        chrome.storage.local.set({ capturedProducts: captured }, () => {
          chrome.runtime.sendMessage({ action: 'captureUpdate', count: captured.length }).catch(() => {});
        });
      });
      return { success: true, data };
    }
  } catch (error) {
    console.error('Error capturing product:', error);
    return { success: false, error: error.message };
  }
}

async function getOrCreateStore(productData) {
  try {
    const sb = initSupabase();
    const session = await sb.getSession();
    if (!session || !session.user) return null;

    const storeName = productData.storeName || 'Unknown Store';
    const storeUrl = productData.url || '';

    const query = await sb.from('stores');
    const { data: existingStores } = await query
      .select('*')
      .eq('user_id', session.user.id)
      .eq('store_url', storeUrl)
      .execute();

    if (existingStores && existingStores.length > 0) {
      return existingStores[0];
    }

    const insertQuery = await sb.from('stores');
    const { data: newStore } = await insertQuery.insert({
      user_id: session.user.id,
      store_name: storeName,
      store_url: storeUrl,
      delivery_time: 'Unknown'
    });

    return newStore && newStore.length > 0 ? newStore[0] : null;
  } catch (error) {
    console.error('Error getting/creating store:', error);
    return null;
  }
}

async function findMatchingListItem(productData) {
  try {
    if (!productData.listId) return null;

    const sb = initSupabase();
    const query = await sb.from('shopping_list_items');
    const { data: items } = await query
      .select('*')
      .eq('shopping_list_id', productData.listId)
      .execute();

    if (!items || items.length === 0) return null;

    const normalizedProductName = productData.name.toLowerCase();

    const matchingItem = items.find(item => {
      const normalizedItemName = item.product_name.toLowerCase();
      return normalizedProductName.includes(normalizedItemName) ||
             normalizedItemName.includes(normalizedProductName);
    });

    return matchingItem || null;
  } catch (error) {
    console.error('Error finding matching list item:', error);
    return null;
  }
}
