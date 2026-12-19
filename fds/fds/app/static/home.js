(() => {
    const $ = id => document.getElementById(id);
    const CART_KEY = 'campusbites_live_cart_v2';

    let catalog = {
        categories: [],
        restaurants: [],
        menu_items: [],
        reviews: [],
        addresses: [],
        summary: { restaurant_count: 0, cuisine_count: 0, available_dish_count: 0 },
    };

    let selectedCategory = 'All';
    let searchQuery = '';
    let showAllDishes = false;
    let cart = {}; // { [menu_item_id]: quantity }
    let noticeTimer = null;

    function getCsrfToken() {
        return document.querySelector('[name="csrfmiddlewaretoken"]')?.value || '';
    }

    function escapeHTML(val) {
        const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return String(val ?? '').replace(/[&<>"']/g, ch => map[ch]);
    }

    function money(n) {
        return new Intl.NumberFormat('tr-TR', {
            style: 'currency',
            currency: 'TRY',
            minimumFractionDigits: 2,
        }).format(Number(n || 0));
    }

    function showToast(text) {
        const el = $('cart-notice');
        if (!el) return;
        el.textContent = text;
        el.hidden = false;
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => {
            el.hidden = true;
        }, 2400);
    }

    function photoMarkup(imageUrl, fallbackEmoji, altText) {
        const safeAlt = escapeHTML(altText);
        const emoji = escapeHTML(fallbackEmoji || '🍽️');
        if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
            return `<div class="food-photo"><span aria-hidden="true">${emoji}</span><img src="${escapeHTML(imageUrl)}" alt="${safeAlt}" loading="lazy"></div>`;
        }
        return `<div class="food-photo"><span aria-hidden="true">${emoji}</span></div>`;
    }

    document.addEventListener(
        'error',
        e => {
            if (e.target.matches?.('.food-photo img')) {
                e.target.remove();
            }
        },
        true
    );

    function cuisineEmoji(cuisine) {
        const c = (cuisine || '').toLowerCase();
        if (c.includes('ital')) return '🍕';
        if (c.includes('turk')) return '🥙';
        if (c.includes('health')) return '🥗';
        if (c.includes('amer') || c.includes('burger')) return '🍔';
        if (c.includes('japan')) return '🍣';
        if (c.includes('dessert') || c.includes('cafe')) return '🍰';
        return '🍽️';
    }

    function loadSavedCart() {
        try {
            const raw = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
            cart = {};
            for (const item of catalog.menu_items) {
                const qty = Number(raw[item.id]);
                if (item.is_available && Number.isInteger(qty) && qty > 0) {
                    cart[item.id] = Math.min(qty, 99);
                }
            }
            // Enforce single-restaurant cart consistency
            const restIds = [...new Set(Object.keys(cart).map(id => getItem(id)?.restaurant_id).filter(Boolean))];
            if (restIds.length > 1) {
                const keepRest = restIds[0];
                for (const id of Object.keys(cart)) {
                    if (getItem(id)?.restaurant_id !== keepRest) delete cart[id];
                }
            }
        } catch {
            cart = {};
        }
    }

    function saveCart() {
        try {
            localStorage.setItem(CART_KEY, JSON.stringify(cart));
        } catch {}
    }

    function getItem(id) {
        return catalog.menu_items.find(m => String(m.id) === String(id));
    }

    function getRestaurant(id) {
        return catalog.restaurants.find(r => String(r.id) === String(id));
    }

    function renderCategories() {
        const allCount = catalog.summary.available_dish_count;
        const buttons = [
            `<button type="button" class="category-card ${selectedCategory === 'All' ? 'selected' : ''}" data-category="All">
                <span>🍽️</span>
                <strong>All</strong>
                <small class="catalog-muted">${allCount} items</small>
            </button>`,
            ...catalog.categories.map(
                c => `
                <button type="button" class="category-card ${selectedCategory === c.name ? 'selected' : ''}" data-category="${escapeHTML(c.name)}">
                    <span>${escapeHTML(c.icon)}</span>
                    <strong>${escapeHTML(c.name)}</strong>
                    <small class="catalog-muted">${c.item_count} items</small>
                </button>`
            ),
        ];
        $('category-grid').innerHTML = buttons.join('');
    }

    function restaurantCardHTML(r) {
        return `
            <article class="catalog-card">
                ${photoMarkup(r.image_url, cuisineEmoji(r.cuisine_type), r.name)}
                <div class="catalog-info">
                    <span class="hero-label">${escapeHTML(r.cuisine_type)} CUISINE</span>
                    <h3>${escapeHTML(r.name)}</h3>
                    <p>${escapeHTML(r.description)}</p>
                    <div class="food-meta">
                        <span>★ ${Number(r.rating).toFixed(2)} (${r.review_count})</span>
                        <span>◷ ~${r.delivery_eta_mins} min</span>
                        <span>🛵 ${money(r.delivery_fee)}</span>
                        <span>${r.dish_count} dishes</span>
                    </div>
                    <a class="catalog-button" href="#restaurant/${r.id}">Explore menu →</a>
                </div>
            </article>
        `;
    }

    function mealCardHTML(m) {
        const qtyInCart = cart[m.id] || 0;
        const btnLabel = !m.is_available
            ? 'Sold Out'
            : qtyInCart > 0
              ? `+ Add (${qtyInCart} in cart)`
              : '+ Add';
        return `
            <article class="catalog-card ${!m.is_available ? 'sold-out-card' : ''}">
                ${photoMarkup(m.image_url, m.category_icon, m.title)}
                <div class="catalog-info">
                    <div class="dish-top-meta">
                        <a class="catalog-muted" href="#restaurant/${m.restaurant_id}">${escapeHTML(m.restaurant_name)}</a>
                        <span class="cat-tag">${escapeHTML(m.category_icon)} ${escapeHTML(m.category)}</span>
                    </div>
                    <h3>${escapeHTML(m.title)}</h3>
                    <p>${escapeHTML(m.description)}</p>
                    <div class="food-meta">
                        <span>🔥 ${m.calories} kcal</span>
                        <span>⏱ ${m.prep_time_mins}m prep</span>
                    </div>
                    <div class="price-row">
                        <strong>${money(m.price)}</strong>
                        <button class="catalog-button" type="button" data-add="${m.id}" ${!m.is_available ? 'disabled' : ''}>
                            ${escapeHTML(btnLabel)}
                        </button>
                    </div>
                </div>
            </article>
        `;
    }

    function renderRestaurants() {
        $('catalog-summary').textContent = `${catalog.summary.cuisine_count} cuisines · ${catalog.summary.restaurant_count} active restaurants · ${catalog.summary.available_dish_count} available dishes`;
        $('restaurant-grid').innerHTML =
            catalog.restaurants.map(restaurantCardHTML).join('') ||
            '<p class="catalog-muted">No active restaurants found in the database.</p>';
    }

    function renderMealsSection() {
        const q = searchQuery.toLowerCase();
        const availableMeals = catalog.menu_items.filter(m => m.is_available);

        const isFiltering = selectedCategory !== 'All' || q.length > 0 || showAllDishes;
        let shown = [];

        if (isFiltering) {
            shown = availableMeals.filter(m => {
                const catOk = selectedCategory === 'All' || m.category === selectedCategory;
                const haystack = `${m.title} ${m.description} ${m.restaurant_name} ${m.cuisine_type} ${m.category}`.toLowerCase();
                return catOk && haystack.includes(q);
            });
            $('recommendation-title').textContent =
                selectedCategory !== 'All'
                    ? `${selectedCategory} (${shown.length})`
                    : q
                      ? `Search results for "${searchQuery}" (${shown.length})`
                      : `All Available Campus Dishes (${shown.length})`;
        } else {
            shown = availableMeals.filter(m => m.is_featured);
            if (!shown.length) shown = availableMeals.slice(0, 6);
            $('recommendation-title').textContent = 'Featured campus dishes';
        }

        $('recommendation-grid').innerHTML =
            shown.map(mealCardHTML).join('') ||
            '<p class="catalog-muted">No matching dishes found in the database. Try resetting filters.</p>';
    }

    function renderRestaurantDetail() {
        const hash = location.hash || '';
        const restId = hash.startsWith('#restaurant/') ? hash.slice(12) : '';
        const r = getRestaurant(restId);

        $('home-view').hidden = !!r;
        $('restaurant-view').hidden = !r;

        if (!r) return;

        const restMeals = catalog.menu_items.filter(m => String(m.restaurant_id) === String(r.id));
        const restReviews = catalog.reviews.filter(rev => String(rev.restaurant_id) === String(r.id));

        const reviewsHTML = restReviews.length
            ? `<div class="reviews-grid">
                ${restReviews
                    .map(
                        rev => `
                    <article class="review-card">
                        <div class="review-header">
                            <strong>${escapeHTML(rev.customer_name)}</strong>
                            <span class="stars">${'★'.repeat(rev.rating)}${'☆'.repeat(5 - rev.rating)}</span>
                        </div>
                        <p>${escapeHTML(rev.comment || 'Rated without written comment.')}</p>
                        <small class="catalog-muted">${escapeHTML(rev.created_at)}</small>
                    </article>`
                    )
                    .join('')}
               </div>`
            : '<p class="catalog-muted">No customer reviews yet for this restaurant.</p>';

        $('restaurant-view').innerHTML = `
            <a class="outline-action" href="#home">← Back to all restaurants</a>

            <div class="menu-banner">
                <div class="catalog-info">
                    <span class="hero-label">${escapeHTML(r.cuisine_type)} CUISINE</span>
                    <h1>${escapeHTML(r.name)}</h1>
                    <p>${escapeHTML(r.description)}</p>
                    <p class="catalog-muted">📍 ${escapeHTML(r.address)} ${r.phone ? ' · 📞 ' + escapeHTML(r.phone) : ''}</p>
                    <div class="food-meta">
                        <span>★ ${Number(r.rating).toFixed(2)} rating</span>
                        <span>◷ ~${r.delivery_eta_mins} min delivery</span>
                        <span>🛵 ${money(r.delivery_fee)} delivery fee</span>
                        <span>Min order: ${money(r.min_order_amount)}</span>
                    </div>
                </div>
                ${photoMarkup(r.image_url, cuisineEmoji(r.cuisine_type), r.name)}
            </div>

            <div class="section-heading">
                <h2>Full Menu (${restMeals.length} items)</h2>
                <span class="catalog-muted">Live prices &amp; availability from Supabase</span>
            </div>
            <div class="meal-grid">
                ${restMeals.map(mealCardHTML).join('') || '<p class="catalog-muted">No menu items registered yet.</p>'}
            </div>

            <div class="catalog-section">
                <div class="section-heading">
                    <h2>Verified Customer Reviews (${restReviews.length})</h2>
                </div>
                ${reviewsHTML}
            </div>
        `;
    }

    function populateAddressSelect(selectedId = null) {
        const sel = $('checkout-address');
        if (!catalog.addresses.length) {
            sel.innerHTML = '<option value="">— No saved address yet (click + New) —</option>';
            $('inline-address-box').hidden = false;
            return;
        }
        sel.innerHTML = catalog.addresses
            .map(a => {
                const isSel = selectedId ? String(a.id) === String(selectedId) : a.is_default;
                return `<option value="${a.id}" ${isSel ? 'selected' : ''}>${escapeHTML(a.title)} — ${escapeHTML(a.street_address)}, ${escapeHTML(a.city)}</option>`;
            })
            .join('');
    }

    function getCartRestaurant() {
        for (const id of Object.keys(cart)) {
            if (cart[id] > 0) {
                const item = getItem(id);
                if (item) return getRestaurant(item.restaurant_id);
            }
        }
        return null;
    }

    function updateCartUI() {
        let subtotal = 0;
        let totalCount = 0;
        const rows = [];
        const rest = getCartRestaurant();

        for (const id of Object.keys(cart)) {
            const qty = cart[id] || 0;
            if (qty <= 0) {
                delete cart[id];
                continue;
            }
            const item = getItem(id);
            if (!item || !item.is_available) {
                delete cart[id];
                continue;
            }
            subtotal += item.price * qty;
            totalCount += qty;
            rows.push(`
                <div class="cart-row">
                    <div>
                        <strong>${escapeHTML(item.title)}</strong><br>
                        <span class="catalog-muted">${money(item.price)} × ${qty} = ${money(item.price * qty)}</span>
                    </div>
                    <div class="cart-controls">
                        <button type="button" data-minus="${item.id}" aria-label="Decrease ${escapeHTML(item.title)}">−</button>
                        <span>${qty}</span>
                        <button type="button" data-add="${item.id}" aria-label="Increase ${escapeHTML(item.title)}">+</button>
                    </div>
                </div>
            `);
        }

        $('cart-count').textContent = totalCount;
        saveCart();

        if (!rows.length || !rest) {
            $('cart-restaurant-label').textContent = 'YOUR CART';
            $('cart-items').innerHTML = '<p class="catalog-muted">Your cart is empty. Browse a restaurant and add fresh dishes!</p>';
            $('checkout-panel').hidden = true;
            renderMealsSection();
            if (!$('restaurant-view').hidden) renderRestaurantDetail();
            return;
        }

        const fee = Number(rest.delivery_fee || 0);
        const total = subtotal + fee;
        $('cart-restaurant-label').textContent = `ORDERING FROM ${rest.name.toUpperCase()}`;
        $('cart-items').innerHTML = rows.join('');
        $('checkout-panel').hidden = false;
        $('cart-subtotal').textContent = money(subtotal);
        $('cart-delivery-fee').textContent = money(fee);
        $('cart-total').textContent = money(total);

        const belowMin = subtotal < Number(rest.min_order_amount || 0);
        const minWarn = $('cart-min-warning');
        minWarn.hidden = !belowMin;
        if (belowMin) {
            minWarn.textContent = `Minimum order for ${rest.name} is ${money(rest.min_order_amount)} (add ${money(rest.min_order_amount - subtotal)} more).`;
        }
        $('place-order-btn').disabled = belowMin;

        renderMealsSection();
        if (!$('restaurant-view').hidden) renderRestaurantDetail();
    }

    function adjustCart(itemId, delta) {
        const item = getItem(itemId);
        if (!item || !item.is_available) return;

        const currentRest = getCartRestaurant();
        if (delta > 0 && currentRest && String(currentRest.id) !== String(item.restaurant_id)) {
            const ok = confirm(
                `Your cart currently contains items from "${currentRest.name}". Clear cart and start a new order from "${item.restaurant_name}"?`
            );
            if (!ok) return;
            cart = {};
        }

        const nextQty = Math.min(99, Math.max(0, (cart[item.id] || 0) + delta));
        if (nextQty === 0) delete cart[item.id];
        else cart[item.id] = nextQty;

        updateCartUI();
        if (delta > 0 && !$('cart-dialog').open) {
            showToast(`Added "${item.title}" to cart`);
        }
    }

    async function saveInlineAddress() {
        const title = $('new-addr-title').value.trim() || 'Campus Address';
        const city = $('new-addr-city').value.trim() || 'Nicosia';
        const street = $('new-addr-street').value.trim();
        const errEl = $('checkout-error');
        errEl.hidden = true;

        if (!street) {
            errEl.textContent = 'Please enter a street/building/dorm address.';
            errEl.hidden = false;
            return;
        }

        const res = await fetch('/api/customer/addresses/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCsrfToken(),
            },
            body: JSON.stringify({ title, street_address: street, city, is_default: true }),
        });
        const data = await res.json();
        if (!res.ok) {
            errEl.textContent = data.error || 'Failed to save address.';
            errEl.hidden = false;
            return;
        }
        catalog.addresses.unshift(data.address);
        populateAddressSelect(data.address.id);
        $('new-addr-street').value = '';
        $('inline-address-box').hidden = true;
        showToast('Delivery address saved!');
    }

    async function submitCheckout(e) {
        e.preventDefault();
        const errEl = $('checkout-error');
        errEl.hidden = true;

        const rest = getCartRestaurant();
        if (!rest) return;

        const addressId = $('checkout-address').value;
        if (!addressId) {
            errEl.textContent = 'Please add and select a delivery address first.';
            errEl.hidden = false;
            $('inline-address-box').hidden = false;
            return;
        }

        const items = Object.entries(cart)
            .filter(([, q]) => q > 0)
            .map(([menu_item_id, quantity]) => ({ menu_item_id: Number(menu_item_id), quantity: Number(quantity) }));

        const btn = $('place-order-btn');
        btn.disabled = true;
        btn.textContent = 'Placing order...';

        try {
            const res = await fetch('/api/customer/orders/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCsrfToken(),
                },
                body: JSON.stringify({
                    restaurant_id: rest.id,
                    address_id: Number(addressId),
                    payment_method: $('checkout-payment').value,
                    special_instructions: $('checkout-notes').value.trim(),
                    items,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Could not place order.');
            }

            cart = {};
            saveCart();
            $('checkout-notes').value = '';
            $('cart-dialog').close();
            showToast(data.message || 'Order placed!');
            window.location.href = '/orders/';
        } catch (err) {
            errEl.textContent = err.message;
            errEl.hidden = false;
        } finally {
            btn.disabled = false;
            btn.textContent = 'Place Order Now →';
        }
    }

    async function init() {
        try {
            const res = await fetch('/api/catalog/', { headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error('Failed to load catalog from database.');
            catalog = await res.json();
            loadSavedCart();
            renderCategories();
            renderRestaurants();
            populateAddressSelect();
            updateCartUI();
            renderRestaurantDetail();
        } catch (err) {
            $('restaurant-grid').innerHTML = `<p class="error">${escapeHTML(err.message)}</p>`;
        }
    }

    document.addEventListener('click', e => {
        const catBtn = e.target.closest('.category-card[data-category]');
        if (catBtn) {
            selectedCategory = catBtn.dataset.category;
            searchQuery = '';
            $('search-input').value = '';
            showAllDishes = selectedCategory !== 'All';
            renderCategories();
            renderMealsSection();
            $('recommendations').scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }

        const cartBtn = e.target.closest('[data-add],[data-minus]');
        if (cartBtn) {
            const id = cartBtn.dataset.add || cartBtn.dataset.minus;
            adjustCart(id, cartBtn.dataset.add ? 1 : -1);
        }
    });

    $('food-search').addEventListener('submit', e => {
        e.preventDefault();
        searchQuery = $('search-input').value.trim();
        selectedCategory = 'All';
        showAllDishes = true;
        renderCategories();
        renderMealsSection();
        $('recommendations').scrollIntoView({ behavior: 'smooth' });
    });

    $('reset-filter').addEventListener('click', () => {
        selectedCategory = 'All';
        searchQuery = '';
        $('search-input').value = '';
        showAllDishes = !showAllDishes;
        $('reset-filter').textContent = showAllDishes ? 'Show featured only' : 'Show all dishes';
        renderCategories();
        renderMealsSection();
    });

    $('open-cart').addEventListener('click', () => {
        populateAddressSelect($('checkout-address').value);
        $('cart-dialog').showModal();
    });
    $('close-cart').addEventListener('click', () => $('cart-dialog').close());
    $('clear-cart-btn').addEventListener('click', () => {
        cart = {};
        updateCartUI();
    });
    $('toggle-inline-address').addEventListener('click', () => {
        $('inline-address-box').hidden = !$('inline-address-box').hidden;
    });
    $('save-inline-address').addEventListener('click', saveInlineAddress);
    $('checkout-form').addEventListener('submit', submitCheckout);

    window.addEventListener('hashchange', () => {
        renderRestaurantDetail();
        window.scrollTo(0, 0);
    });

    init();
})();
