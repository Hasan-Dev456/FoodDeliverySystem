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
    let cart = {};
    let noticeTimer = null;

    // Crisp white-stroke vector SVG icon set (24x24 viewBox, stroke="currentColor")
    const SVG_ICONS = {
        all: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
        burgers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11h16a1 1 0 0 0 0-2C19.2 5.7 15.9 4 12 4S4.8 5.7 4 9a1 1 0 0 0 0 2z"/><path d="M3 14c1.5 1.2 3 0 4.5 1.2S10.5 14 12 15.2 15 14 16.5 15.2 19.5 14 21 14"/><path d="M4 17.5h16v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1z"/></svg>`,
        pizza: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3L3 20l9-2 9 2L12 3z"/><path d="M5.6 15.2a11 11 0 0 1 12.8 0"/><circle cx="11" cy="11" r="1"/><circle cx="14" cy="14" r="1"/></svg>`,
        pasta: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M7 12c0-2.5 2-4 5-4s5 1.5 5 4"/><path d="M9 5l1 3"/><path d="M14 4l-.5 4"/><path d="M8 20h8"/></svg>`,
        kebab: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><rect x="8" y="6" width="8" height="3.5" rx="1.5"/><rect x="7" y="11" width="10" height="3.5" rx="1.5"/><rect x="8.5" y="16" width="7" height="3" rx="1.5"/></svg>`,
        sushi: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="9" rx="7" ry="3.5"/><path d="M5 9v6c0 1.9 3.1 3.5 7 3.5s7-1.6 7-3.5V9"/><ellipse cx="12" cy="9" rx="2.5" ry="1.1"/></svg>`,
        salads: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13h16a8 8 0 0 1-16 0z"/><path d="M7 13c0-3 2.5-6 5-6s5 3 5 6"/><path d="M12 7V4"/><path d="M9 9L7 6"/><path d="M15 9l2-3"/></svg>`,
        desserts: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h16l-1.5 6h-13L4 14z"/><path d="M5 14c0-2.5 2-4 4-4 .8-1.8 2.5-2.5 4-2.5 1.8 0 3.2 1 3.7 2.6 1.5.3 2.3 1.7 2.3 3.9"/><circle cx="12" cy="5" r="1.5"/></svg>`,
        beverages: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l-1.5 12h-9L6 8z"/><path d="M5 8h14"/><path d="M12 8V4l3-1"/><path d="M8.5 13h7"/></svg>`,
        dish: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><path d="M3 7v10M21 7v10"/></svg>`,
        clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="meta-svg" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
        star: `<svg viewBox="0 0 24 24" fill="currentColor" class="meta-svg" aria-hidden="true"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5z"/></svg>`,
        truck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="meta-svg" aria-hidden="true"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="17.5" cy="17.5" r="1.5"/></svg>`,
        flame: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="meta-svg" aria-hidden="true"><path d="M12 3c2.5 3.2 5 5.6 5 9a5 5 0 1 1-10 0c0-2 .8-3.8 2-5.3.3 1.3 1.3 2.1 2.2 2.1-.3-2.1.2-4 .8-5.8z"/></svg>`,
    };

    function getCategorySVG(name) {
        const n = (name || '').toLowerCase();
        if (n === 'all') return SVG_ICONS.all;
        if (n.includes('burger')) return SVG_ICONS.burgers;
        if (n.includes('pizza')) return SVG_ICONS.pizza;
        if (n.includes('pasta')) return SVG_ICONS.pasta;
        if (n.includes('kebab') || n.includes('grill')) return SVG_ICONS.kebab;
        if (n.includes('sushi') || n.includes('ramen')) return SVG_ICONS.sushi;
        if (n.includes('salad') || n.includes('bowl')) return SVG_ICONS.salads;
        if (n.includes('dessert') || n.includes('sweet') || n.includes('cake')) return SVG_ICONS.desserts;
        if (n.includes('beverage') || n.includes('drink') || n.includes('coffee')) return SVG_ICONS.beverages;
        return SVG_ICONS.dish;
    }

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

    function photoMarkup(imageUrl, categoryName, altText) {
        const safeAlt = escapeHTML(altText);
        const svg = `<div class="photo-fallback-svg">${getCategorySVG(categoryName)}</div>`;
        if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
            return `<div class="food-photo">${svg}<img src="${escapeHTML(imageUrl)}" alt="${safeAlt}" loading="lazy"></div>`;
        }
        return `<div class="food-photo">${svg}</div>`;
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
                <span class="cat-icon-badge">${getCategorySVG('All')}</span>
                <strong>All</strong>
                <small class="catalog-muted">${allCount} items</small>
            </button>`,
            ...catalog.categories.map(
                c => `
                <button type="button" class="category-card ${selectedCategory === c.name ? 'selected' : ''}" data-category="${escapeHTML(c.name)}">
                    <span class="cat-icon-badge">${getCategorySVG(c.name)}</span>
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
                ${photoMarkup(r.image_url, r.cuisine_type, r.name)}
                <div class="catalog-info">
                    <span class="hero-label">${escapeHTML(r.cuisine_type)} CUISINE</span>
                    <h3>${escapeHTML(r.name)}</h3>
                    <p>${escapeHTML(r.description)}</p>
                    <div class="food-meta">
                        <span>${SVG_ICONS.star} ${Number(r.rating).toFixed(2)} (${r.review_count})</span>
                        <span>${SVG_ICONS.clock} ${r.delivery_eta_mins} min</span>
                        <span>${SVG_ICONS.truck} ${money(r.delivery_fee)}</span>
                        <span>${r.dish_count} dishes</span>
                    </div>
                    <a class="catalog-button" href="#restaurant/${r.id}">Explore menu &rarr;</a>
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
                ${photoMarkup(m.image_url, m.category, m.title)}
                <div class="catalog-info">
                    <div class="dish-top-meta">
                        <a class="catalog-muted" href="#restaurant/${m.restaurant_id}">${escapeHTML(m.restaurant_name)}</a>
                        <span class="cat-tag">${escapeHTML(m.category)}</span>
                    </div>
                    <h3>${escapeHTML(m.title)}</h3>
                    <p>${escapeHTML(m.description)}</p>
                    <div class="food-meta">
                        <span>${SVG_ICONS.flame} ${m.calories} kcal</span>
                        <span>${SVG_ICONS.clock} ${m.prep_time_mins}m prep</span>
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
            <a class="outline-action" href="#home">&larr; Back to all restaurants</a>

            <div class="menu-banner">
                <div class="catalog-info">
                    <span class="hero-label">${escapeHTML(r.cuisine_type)} CUISINE</span>
                    <h1>${escapeHTML(r.name)}</h1>
                    <p>${escapeHTML(r.description)}</p>
                    <p class="catalog-muted">${escapeHTML(r.address)} ${r.phone ? ' · ' + escapeHTML(r.phone) : ''}</p>
                    <div class="food-meta">
                        <span>${SVG_ICONS.star} ${Number(r.rating).toFixed(2)} rating</span>
                        <span>${SVG_ICONS.clock} ~${r.delivery_eta_mins} min delivery</span>
                        <span>${SVG_ICONS.truck} ${money(r.delivery_fee)} delivery fee</span>
                        <span>Min order: ${money(r.min_order_amount)}</span>
                    </div>
                </div>
                ${photoMarkup(r.image_url, r.cuisine_type, r.name)}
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
                        <span class="catalog-muted">${money(item.price)} &times; ${qty} = ${money(item.price * qty)}</span>
                    </div>
                    <div class="cart-controls">
                        <button type="button" data-minus="${item.id}" aria-label="Decrease ${escapeHTML(item.title)}">&minus;</button>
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
            btn.textContent = 'Place Order Now ->';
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
