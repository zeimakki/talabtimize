let captureMode = false;
let capturePanel = null;
let overlay = null;
let capturedCount = 0;
let capturedProducts = new Set();
let observer = null;
let currentList = null;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startCapture') {
    currentList = request.list;
    startCaptureMode();
    sendResponse({ success: true });
  } else if (request.action === 'stopCapture') {
    stopCaptureMode();
    sendResponse({ success: true });
  }
  return true;
});

function startCaptureMode() {
  if (captureMode) return;

  captureMode = true;
  capturedCount = 0;
  capturedProducts.clear();

  createCapturePanel();

  scanForProducts();

  observer = new MutationObserver(() => {
    if (captureMode) {
      scanForProducts();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  window.addEventListener('scroll', debounce(scanForProducts, 500));
}

function stopCaptureMode() {
  if (!captureMode) return;

  captureMode = false;

  if (capturePanel) {
    capturePanel.remove();
    capturePanel = null;
  }

  if (observer) {
    observer.disconnect();
    observer = null;
  }

  removeProductHighlights();
  window.removeEventListener('scroll', scanForProducts);
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

function createCapturePanel() {
  capturePanel = document.createElement('div');
  capturePanel.className = 'talabat-capture-panel';
  capturePanel.innerHTML = `
    <h3>Capture Mode Active</h3>
    <p>Scroll through products - I'll automatically capture matching items!</p>
    <div class="talabat-capture-status">
      Products captured: <strong id="capture-count">0</strong>
    </div>
    <button class="talabat-capture-btn" id="stop-capture-btn">Stop & Save</button>
  `;

  document.body.appendChild(capturePanel);

  capturePanel.querySelector('#stop-capture-btn').addEventListener('click', () => {
    stopCaptureMode();
    if (capturedCount > 0) {
      showToast(`Captured ${capturedCount} products! Check the extension popup.`);
    }
  });
}

function scanForProducts() {
  if (!captureMode || !currentList) return;

  const productSelectors = [
    '[data-testid*="product"]',
    '[class*="product"]',
    '[class*="item-card"]',
    '[class*="ProductCard"]',
    'article',
    '[role="article"]'
  ];

  productSelectors.forEach(selector => {
    try {
      const elements = document.querySelectorAll(selector);
      elements.forEach(el => {
        if (isLikelyProduct(el) && isInViewport(el)) {
          const productId = getProductId(el);

          if (!capturedProducts.has(productId)) {
            const productData = extractProductData(el);

            if (productData && matchesListItems(productData.name)) {
              capturedProducts.add(productId);
              captureProduct(productData, el);
            }
          }
        }
      });
    } catch (e) {
      console.log('Error scanning products:', e);
    }
  });
}

function isInViewport(element) {
  const rect = element.getBoundingClientRect();
  return (
    rect.top >= 0 &&
    rect.left >= 0 &&
    rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
    rect.right <= (window.innerWidth || document.documentElement.clientWidth)
  );
}

function getProductId(element) {
  const productData = extractProductData(element);
  if (!productData) return Math.random().toString();
  return `${productData.name}-${productData.price}-${productData.storeName}`;
}

function matchesListItems(productName) {
  if (!currentList || !currentList.items) return false;

  const normalizedProductName = productName.toLowerCase();

  return currentList.items.some(item => {
    const normalizedItemName = item.name.toLowerCase();
    return normalizedProductName.includes(normalizedItemName) ||
           normalizedItemName.includes(normalizedProductName);
  });
}

function captureProduct(productData, element) {
  chrome.runtime.sendMessage({
    action: 'captureProduct',
    data: {
      ...productData,
      listId: currentList.id
    }
  }, (response) => {
    if (response && response.success) {
      capturedCount++;
      updateCaptureCount();
      highlightCapturedProduct(element);
    }
  });
}

function highlightCapturedProduct(element) {
  const badge = document.createElement('div');
  badge.style.cssText = `
    position: absolute;
    top: 10px;
    right: 10px;
    background: #4caf50;
    color: white;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    z-index: 1000;
    box-shadow: 0 2px 8px rgba(0,0,0,0.2);
  `;
  badge.textContent = '✓ Captured';

  element.style.position = 'relative';
  element.appendChild(badge);

  element.style.outline = '3px solid #4caf50';
  element.style.outlineOffset = '2px';
}

function removeProductHighlights() {
  document.querySelectorAll('[style*="outline"]').forEach(el => {
    el.style.outline = '';
    el.style.outlineOffset = '';
  });
}

function isLikelyProduct(element) {
  const text = element.textContent.toLowerCase();
  const hasPrice = /(\$|aed|د\.إ|sar|ر\.س|\d+\.?\d*)/.test(text);
  const hasReasonableSize = element.offsetHeight > 50 && element.offsetHeight < 1000;
  const hasImage = element.querySelector('img') !== null;

  return hasPrice && hasReasonableSize && (hasImage || element.querySelectorAll('*').length > 5);
}

function extractProductData(element) {
  try {
    const getText = (selectors) => {
      for (const selector of selectors) {
        const el = element.querySelector(selector);
        if (el && el.textContent.trim()) {
          return el.textContent.trim();
        }
      }
      return null;
    };

    const getImage = () => {
      const img = element.querySelector('img');
      return img ? img.src : null;
    };

    const priceSelectors = [
      '[class*="price"]',
      '[data-testid*="price"]',
      '[class*="cost"]',
      'span:has-text(/\\d+\\.\\d{2}/)'
    ];

    const nameSelectors = [
      '[class*="name"]',
      '[class*="title"]',
      '[data-testid*="name"]',
      'h1', 'h2', 'h3', 'h4', 'h5'
    ];

    const text = element.textContent;

    const priceMatch = text.match(/(\d+\.?\d*)\s*(aed|د\.إ|sar|ر\.س|kwd|د\.ك)/i) ||
                      text.match(/(\d+\.?\d*)/);

    const price = priceMatch ? parseFloat(priceMatch[1]) : null;

    let name = getText(nameSelectors);

    if (!name) {
      const allText = element.textContent.trim().split('\n')[0];
      name = allText.substring(0, 100);
    }

    const unitMatch = text.match(/(\d+\.?\d*)\s*(kg|g|l|ml|pieces?|pcs)/i);
    let unit = 'pieces';
    let quantity = 1;

    if (unitMatch) {
      quantity = parseFloat(unitMatch[1]);
      unit = unitMatch[2].toLowerCase();
    }

    return {
      name: name,
      price: price,
      unit: unit,
      quantity: quantity,
      imageUrl: getImage(),
      url: window.location.href,
      storeName: document.title.split('|')[0].trim(),
      html: element.outerHTML.substring(0, 500)
    };
  } catch (error) {
    console.error('Error extracting product data:', error);
    return null;
  }
}

function updateCaptureCount() {
  const countEl = document.getElementById('capture-count');
  if (countEl) {
    countEl.textContent = capturedCount;
  }
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: #4caf50;
    color: white;
    padding: 12px 24px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    z-index: 10000000;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
  `;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 2000);
}
