/* CampusBites — Full-Control Admin Command Center (100% Live Supabase PostgreSQL) */
(() => {
    const $ = id => document.getElementById(id);
    const root = document.documentElement;

    let currentTab = 'overview';
    let overviewData = { kpis: {}, charts: {}, lookups: {} };
    let tableRows = [];
    let editingState = null; // { table, id }
    let activeOrderModalId = null;
    let chartInstances = {};
    let toastTimer = null;

    const TAB_INFO = {
        overview: ['Executive Overview', 'Live Supabase KPIs, revenue trends, and order pipeline telemetry.'],
        sql_lab: ['Statistical SQL Queries, Views & PL/pgSQL Lab', 'Execute and inspect live CMPE344 statistical SQL queries, PostgreSQL views, and stored procedures/functions.'],
        restaurants: ['Restaurants Manager (public.restaurants)', 'Create, edit, toggle open/closed, override ratings, or force-delete any restaurant.'],
        categories: ['Categories Manager (public.categories)', 'Manage food categories & emoji icons (renaming cascades automatically to menu items).'],
        menu_items: ['Menu Items Manager (public.menu_items)', 'Full control over every dish, price, calorie count, featured badge, and availability.'],
        orders: ['Orders Control Center (public.orders)', 'Tamper with order statuses, payments, delivery fees, discounts, total overrides, and line items.'],
        order_items: ['Order Line Items (public.order_items)', 'Inspect and modify raw order junction records; triggers auto-sync order subtotals.'],
        deliveries: ['Courier Deliveries (public.deliveries)', 'Assign couriers, edit pickup/delivery timestamps, or complete via sp_complete_delivery.'],
        reviews: ['Customer Reviews (public.reviews)', 'Create, edit star ratings & comments, or remove reviews (triggers auto-update restaurant ratings).'],
        users: ['Users & Credentials (public.users)', 'Create accounts, change roles, suspend/activate users, or reset PBKDF2 passwords.'],
        user_groups: ['Role Groups & Permissions (public.user_groups)', 'Create custom user groups and toggle administrative, kitchen, courier, and ordering privileges.'],
        addresses: ['Delivery Addresses (public.addresses)', 'Inspect, reassign, edit, or delete user delivery locations across campus and cities.'],
    };

    function csrfToken() {
        return document.querySelector('[name="csrfmiddlewaretoken"]')?.value || '';
    }

    function esc(v) {
        const m = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return String(v ?? '').replace(/[&<>"']/g, c => m[c]);
    }

    function money(v) {
        return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(Number(v || 0));
    }

    function toast(msg, isError = false) {
        const el = $('admin-toast');
        el.textContent = msg;
        el.style.background = isError ? 'var(--danger)' : 'var(--accent)';
        el.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
    }

    async function api(url, method = 'GET', body = undefined) {
        const headers = { Accept: 'application/json' };
        if (method !== 'GET') headers['X-CSRFToken'] = csrfToken();
        if (body !== undefined) headers['Content-Type'] = 'application/json';

        const res = await fetch(url, {
            method,
            headers,
            credentials: 'same-origin',
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(data.error || `Request failed (${res.status})`);
            err.status = res.status;
            err.canForce = Boolean(data.can_force);
            throw err;
        }
        return data;
    }

    // =========================================================================
    // 1. OVERVIEW & CHARTS
    // =========================================================================

    async function loadOverview() {
        overviewData = await api('/api/admin/overview/');
        const k = overviewData.kpis;

        $('cnt-restaurants').textContent = k.total_restaurants;
        $('cnt-categories').textContent = k.total_categories;
        $('cnt-menu_items').textContent = k.total_menu_items;
        $('cnt-orders').textContent = k.total_orders;
        $('cnt-reviews').textContent = k.total_reviews;
        $('cnt-users').textContent = k.total_users;

        const cards = [
            ['Gross Order Revenue', money(k.gross_revenue), `Paid collected: ${money(k.paid_revenue)}`],
            ['Total Orders', k.total_orders, `${k.delivered_orders} delivered · ${k.cancelled_orders} cancelled`],
            ['Active Pipeline', k.active_orders, `Avg ticket: ${money(k.avg_ticket)}`],
            ['Restaurants', `${k.active_restaurants} / ${k.total_restaurants}`, 'Open / Total registered'],
            ['Menu Catalog', `${k.available_menu_items} / ${k.total_menu_items}`, `Across ${k.total_categories} categories`],
            ['Registered Users', k.total_users, `${k.total_customers} customers · ${k.total_owners} owners`],
            ['Courier Fleet', k.total_couriers, 'Active delivery couriers'],
            ['Platform Rating', `★ ${Number(k.avg_platform_rating).toFixed(2)}`, `From ${k.total_reviews} verified reviews`],
        ];

        $('kpi-grid').innerHTML = cards
            .map(
                ([label, val, sub]) => `
            <div class="kpi-card">
                <div class="kpi-label">${esc(label)}</div>
                <div class="kpi-value">${esc(val)}</div>
                <div class="kpi-sub">${esc(sub)}</div>
            </div>`
            )
            .join('');

        renderCharts();
    }

    function renderCharts() {
        if (typeof Chart === 'undefined') return;
        const styles = getComputedStyle(root);
        const textColor = styles.getPropertyValue('--text').trim();
        const borderColor = styles.getPropertyValue('--border').trim();
        const accent = styles.getPropertyValue('--accent').trim();

        const trend = overviewData.charts.daily_trend || [];
        const dishes = overviewData.charts.top_dishes || [];
        const statuses = overviewData.charts.status_breakdown || [];

        const draw = (canvasId, cfg) => {
            chartInstances[canvasId]?.destroy();
            chartInstances[canvasId] = new Chart($(canvasId), cfg);
        };

        const baseScales = {
            x: { ticks: { color: textColor }, grid: { color: borderColor } },
            y: { beginAtZero: true, ticks: { color: textColor }, grid: { color: borderColor } },
        };

        draw('chart-revenue', {
            type: 'line',
            data: {
                labels: trend.map(d => d.date),
                datasets: [{
                    label: 'Revenue (TRY)',
                    data: trend.map(d => d.revenue),
                    borderColor: accent,
                    backgroundColor: 'rgba(249, 115, 22, 0.18)',
                    fill: true,
                    tension: 0.3,
                }],
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: baseScales },
        });

        draw('chart-orders', {
            type: 'bar',
            data: {
                labels: trend.map(d => d.date),
                datasets: [{
                    label: 'Orders',
                    data: trend.map(d => d.orders),
                    backgroundColor: '#38bdf8',
                    borderRadius: 6,
                }],
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: baseScales },
        });

        draw('chart-dishes', {
            type: 'bar',
            data: {
                labels: dishes.map(d => d.title.length > 20 ? d.title.slice(0, 18) + '…' : d.title),
                datasets: [{
                    label: 'Units Sold',
                    data: dishes.map(d => d.units),
                    backgroundColor: accent,
                    borderRadius: 6,
                }],
            },
            options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } }, scales: baseScales },
        });

        draw('chart-status', {
            type: 'doughnut',
            data: {
                labels: statuses.map(s => s.status),
                datasets: [{
                    data: statuses.map(s => s.count),
                    backgroundColor: ['#22c55e', '#f97316', '#38bdf8', '#eab308', '#ef4444'],
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'right', labels: { color: textColor } } },
            },
        });
    }

    // =========================================================================
    // 2. NAVIGATION & UNIVERSAL TABLE RENDERER
    // =========================================================================

    async function switchTab(tab) {
        currentTab = tab;
        $('sidebar').classList.remove('open');

        document.querySelectorAll('.side-link').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });

        const [title, sub] = TAB_INFO[tab] || [tab, ''];
        $('page-title').textContent = title;
        $('page-subtitle').textContent = sub;

        $('view-overview').hidden = tab !== 'overview';
        $('view-sql_lab').hidden = tab !== 'sql_lab';
        $('view-table').hidden = tab === 'overview' || tab === 'sql_lab';

        try {
            if (tab === 'overview') {
                await loadOverview();
            } else if (tab === 'sql_lab') {
                if (!overviewData.lookups?.users) await loadOverview();
                await loadSqlLab();
            } else {
                if (!overviewData.lookups?.users) await loadOverview();
                configureTableFilters(tab);
                await loadTableData(tab);
            }
        } catch (err) {
            toast(err.message, true);
        }
    }

    function configureTableFilters(tab) {
        $('table-search').value = '';
        const f1 = $('table-filter-1');
        const f2 = $('table-filter-2');
        f1.hidden = true;
        f2.hidden = true;
        f1.innerHTML = '';
        f2.innerHTML = '';

        const L = overviewData.lookups;

        if (tab === 'users') {
            f1.hidden = false;
            f1.innerHTML = `<option value="">All Roles</option>` + L.user_groups.map(g => `<option value="${esc(g.code)}">${esc(g.name)} (${esc(g.code)})</option>`).join('');
        } else if (tab === 'menu_items') {
            f1.hidden = false;
            f1.innerHTML = `<option value="">All Restaurants</option>` + L.restaurants.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
            f2.hidden = false;
            f2.innerHTML = `<option value="">All Categories</option>` + L.categories.map(c => `<option value="${esc(c.name)}">${esc(c.icon)} ${esc(c.name)}</option>`).join('');
        } else if (tab === 'orders') {
            f1.hidden = false;
            f1.innerHTML = `<option value="">All Statuses</option>` + ['pending', 'preparing', 'on_the_way', 'delivered', 'cancelled'].map(s => `<option value="${s}">${s}</option>`).join('');
            f2.hidden = false;
            f2.innerHTML = `<option value="">All Restaurants</option>` + L.restaurants.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
        } else if (tab === 'deliveries') {
            f1.hidden = false;
            f1.innerHTML = `<option value="">All Delivery Statuses</option>` + ['assigned', 'picked_up', 'in_transit', 'delivered', 'failed'].map(s => `<option value="${s}">${s}</option>`).join('');
        } else if (tab === 'reviews') {
            f1.hidden = false;
            f1.innerHTML = `<option value="">All Restaurants</option>` + L.restaurants.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
        }
    }

    async function loadTableData(tab) {
        const res = await api(`/api/admin/tables/${tab}/`);
        tableRows = res.rows || [];
        renderTableRows();
    }

    function getFilteredRows() {
        const q = $('table-search').value.trim().toLowerCase();
        const v1 = $('table-filter-1').value;
        const v2 = $('table-filter-2').value;

        return tableRows.filter(row => {
            if (q && !Object.values(row).some(val => String(val ?? '').toLowerCase().includes(q))) {
                return false;
            }
            if (currentTab === 'users' && v1 && row.role !== v1) return false;
            if (currentTab === 'menu_items') {
                if (v1 && String(row.restaurant_id) !== v1) return false;
                if (v2 && row.category !== v2) return false;
            }
            if (currentTab === 'orders') {
                if (v1 && row.status !== v1) return false;
                if (v2 && String(row.restaurant_id) !== v2) return false;
            }
            if (currentTab === 'deliveries' && v1 && row.status !== v1) return false;
            if (currentTab === 'reviews' && v1 && String(row.restaurant_id) !== v1) return false;
            return true;
        });
    }

    function renderTableRows() {
        const rows = getFilteredRows();
        $('record-counter').textContent = `${rows.length} of ${tableRows.length} records`;
        const L = overviewData.lookups;

        const headersMap = {
            users: ['ID', 'User', 'Email & Phone', 'Role (Inline)', 'Status', 'Last Login', 'Actions'],
            user_groups: ['ID', 'Code', 'Group Name & Desc', 'Admin', 'Kitchen', 'Courier', 'Order', 'Members', 'Actions'],
            restaurants: ['ID', 'Restaurant', 'Owner', 'Delivery & Min', 'Rating', 'Catalog', 'Status', 'Actions'],
            categories: ['ID', 'Icon & Name', 'Description', 'Sort Order', 'Dishes', 'Status', 'Actions'],
            menu_items: ['ID', 'Dish', 'Restaurant', 'Category', 'Price', 'Kcal / Prep', 'Featured', 'Available', 'Actions'],
            addresses: ['ID', 'User', 'Label', 'Street Address & City', 'Postal', 'Default', 'Actions'],
            orders: ['ID', 'Customer & Restaurant', 'Breakdown', 'Total Payable', 'Order Status', 'Payment', 'Actions'],
            order_items: ['ID', 'Order #', 'Customer & Restaurant', 'Dish', 'Qty', 'Unit Price', 'Subtotal', 'Actions'],
            deliveries: ['ID', 'Order & Route', 'Assigned Courier', 'Status', 'ETA / Timestamps', 'Notes', 'Actions'],
            reviews: ['ID', 'Order #', 'Customer', 'Restaurant', 'Rating (Inline)', 'Comment', 'Date', 'Actions'],
        };

        const cols = headersMap[currentTab] || ['ID', 'Details', 'Actions'];
        $('table-head').innerHTML = `<tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>`;

        if (!rows.length) {
            $('table-body').innerHTML = `<tr><td colspan="${cols.length}" style="text-align:center;padding:34px;color:var(--muted);">No matching records found.</td></tr>`;
            return;
        }

        $('table-body').innerHTML = rows.map(r => renderSingleRow(currentTab, r, L)).join('');
    }

    function actionButtons(id, extra = '') {
        return `<div class="row-actions">
            ${extra}
            <button type="button" class="btn-secondary btn-sm" data-edit-id="${id}">Edit</button>
            <button type="button" class="btn-danger-outline btn-sm" data-del-id="${id}">Delete</button>
        </div>`;
    }

    function toggleBtn(id, field, val, onText = 'Active', offText = 'Inactive') {
        return `<button type="button" class="toggle-chip ${val ? 'on' : 'off'}" data-inline-toggle="${id}" data-field="${field}" data-val="${val}">
            ${val ? '● ' + onText : '○ ' + offText}
        </button>`;
    }

    function renderSingleRow(tab, r, L) {
        if (tab === 'users') {
            const roleOpts = L.user_groups
                .map(g => `<option value="${esc(g.code)}" ${g.code === r.role ? 'selected' : ''}>${esc(g.code)}</option>`)
                .join('');
            return `<tr>
                <td>#${r.id}</td>
                <td><span class="cell-main">${esc(r.full_name)}</span><span class="cell-sub">@${esc(r.username)}</span></td>
                <td><span>${esc(r.email)}</span><span class="cell-sub">${esc(r.phone || '—')}</span></td>
                <td><select class="inline-select" data-inline-select="${r.id}" data-field="role">${roleOpts}</select></td>
                <td>${toggleBtn(r.id, 'is_active', r.is_active, 'Active', 'Suspended')}</td>
                <td><span class="cell-sub">${esc(r.last_login)}</span></td>
                <td>${actionButtons(r.id)}</td>
            </tr>`;
        }

        if (tab === 'user_groups') {
            return `<tr>
                <td>#${r.id}</td>
                <td><code>${esc(r.code)}</code></td>
                <td><span class="cell-main">${esc(r.name)}</span><span class="cell-sub">${esc(r.description)}</span></td>
                <td>${toggleBtn(r.id, 'can_access_admin', r.can_access_admin, 'Yes', 'No')}</td>
                <td>${toggleBtn(r.id, 'can_manage_restaurants', r.can_manage_restaurants, 'Yes', 'No')}</td>
                <td>${toggleBtn(r.id, 'can_deliver', r.can_deliver, 'Yes', 'No')}</td>
                <td>${toggleBtn(r.id, 'can_order', r.can_order, 'Yes', 'No')}</td>
                <td>${r.member_count} users</td>
                <td>${actionButtons(r.id)}</td>
            </tr>`;
        }

        if (tab === 'restaurants') {
            const jumpBtn = `<button type="button" class="btn-secondary btn-sm" data-jump-menu="${r.id}">Menu (${r.dish_count})</button>`;
            return `<tr>
                <td>#${r.id}</td>
                <td><span class="cell-main">${esc(r.name)}</span><span class="cell-sub">${esc(r.cuisine_type)} · ${esc(r.address)}</span></td>
                <td>${esc(r.owner_name)} <small class="cell-sub">Owner #${r.owner_id}</small></td>
                <td>Fee: ${money(r.delivery_fee)}<span class="cell-sub">Min: ${money(r.min_order_amount)} · ~${r.delivery_eta_mins}m</span></td>
                <td><strong>★ ${Number(r.rating).toFixed(2)}</strong></td>
                <td>${r.dish_count} dishes<span class="cell-sub">${r.order_count} orders</span></td>
                <td>${toggleBtn(r.id, 'is_active', r.is_active, 'Open', 'Closed')}</td>
                <td>${actionButtons(r.id, jumpBtn)}</td>
            </tr>`;
        }

        if (tab === 'categories') {
            return `<tr>
                <td>#${r.id}</td>
                <td><span class="cell-main">${esc(r.icon)} ${esc(r.name)}</span></td>
                <td><span class="cell-sub">${esc(r.description)}</span></td>
                <td>#${r.sort_order}</td>
                <td>${r.dish_count} items</td>
                <td>${toggleBtn(r.id, 'is_active', r.is_active, 'Active', 'Hidden')}</td>
                <td>${actionButtons(r.id)}</td>
            </tr>`;
        }

        if (tab === 'menu_items') {
            return `<tr>
                <td>#${r.id}</td>
                <td><span class="cell-main">${esc(r.title)}</span><span class="cell-sub">${esc(r.description)}</span></td>
                <td>${esc(r.restaurant_name)}</td>
                <td>${esc(r.category)}</td>
                <td><strong>${money(r.price)}</strong></td>
                <td>${r.calories} kcal<span class="cell-sub">${r.prep_time_mins}m prep</span></td>
                <td>${toggleBtn(r.id, 'is_featured', r.is_featured, 'Featured', 'Standard')}</td>
                <td>${toggleBtn(r.id, 'is_available', r.is_available, 'Available', 'Sold Out')}</td>
                <td>${actionButtons(r.id)}</td>
            </tr>`;
        }

        if (tab === 'addresses') {
            return `<tr>
                <td>#${r.id}</td>
                <td><span class="cell-main">${esc(r.user_name)}</span><span class="cell-sub">User #${r.user_id}</span></td>
                <td><strong>${esc(r.title)}</strong></td>
                <td>${esc(r.street_address)}<span class="cell-sub">${esc(r.city)}</span></td>
                <td>${esc(r.postal_code || '—')}</td>
                <td>${toggleBtn(r.id, 'is_default', r.is_default, 'Default', 'Set Default')}</td>
                <td>${actionButtons(r.id)}</td>
            </tr>`;
        }

        if (tab === 'orders') {
            const stOpts = ['pending', 'preparing', 'on_the_way', 'delivered', 'cancelled']
                .map(s => `<option value="${s}" ${s === r.status ? 'selected' : ''}>${s}</option>`).join('');
            const payOpts = ['pending', 'paid', 'refunded']
                .map(s => `<option value="${s}" ${s === r.payment_status ? 'selected' : ''}>${s}</option>`).join('');
            const itemsBtn = `<button type="button" class="btn-primary btn-sm" data-manage-items="${r.id}">🧾 Items (${r.line_count})</button>`;
            return `<tr>
                <td>#${r.id}<span class="cell-sub">${esc(r.created_at)}</span></td>
                <td><span class="cell-main">${esc(r.customer_name)}</span><span class="cell-sub">@ ${esc(r.restaurant_name)}</span></td>
                <td>Sub: ${money(r.subtotal_amount)}<span class="cell-sub">Fee: ${money(r.delivery_fee)} · Disc: −${money(r.discount_amount)}</span></td>
                <td><strong style="color:var(--accent);font-size:15px;">${money(r.total_amount)}</strong></td>
                <td><select class="inline-select" data-inline-select="${r.id}" data-field="status">${stOpts}</select></td>
                <td>
                    <select class="inline-select" data-inline-select="${r.id}" data-field="payment_status">${payOpts}</select>
                    <span class="cell-sub">${esc(r.payment_method)}</span>
                </td>
                <td>${actionButtons(r.id, itemsBtn)}</td>
            </tr>`;
        }

        if (tab === 'order_items') {
            return `<tr>
                <td>#${r.id}</td>
                <td><strong>Order #${r.order_id}</strong></td>
                <td>${esc(r.customer_name)}<span class="cell-sub">${esc(r.restaurant_name)}</span></td>
                <td><span class="cell-main">${esc(r.dish_title)}</span></td>
                <td><strong>${r.quantity}×</strong></td>
                <td>${money(r.unit_price)}</td>
                <td><strong>${money(r.subtotal)}</strong></td>
                <td>${actionButtons(r.id)}</td>
            </tr>`;
        }

        if (tab === 'deliveries') {
            const couriers = L.users.filter(u => u.role === 'courier' || u.role === 'admin');
            const cOpts = `<option value="">— Unassigned —</option>` + couriers
                .map(c => `<option value="${c.id}" ${c.id === r.courier_id ? 'selected' : ''}>${esc(c.full_name)}</option>`).join('');
            const dOpts = ['assigned', 'picked_up', 'in_transit', 'delivered', 'failed']
                .map(s => `<option value="${s}" ${s === r.status ? 'selected' : ''}>${s}</option>`).join('');
            const compBtn = r.status !== 'delivered'
                ? `<button type="button" class="btn-primary btn-sm" data-complete-deliv="${r.order_id}" data-courier="${r.courier_id || ''}">✓ Complete</button>`
                : '';
            return `<tr>
                <td>#${r.id}</td>
                <td><span class="cell-main">Order #${r.order_id}</span><span class="cell-sub">${esc(r.restaurant_name)} → ${esc(r.customer_name)}</span></td>
                <td><select class="inline-select" data-inline-select="${r.id}" data-field="courier_id">${cOpts}</select></td>
                <td><select class="inline-select" data-inline-select="${r.id}" data-field="status">${dOpts}</select></td>
                <td>~${r.estimated_delivery_minutes}m<span class="cell-sub">${r.delivery_time ? 'Done: ' + esc(r.delivery_time) : r.pickup_time ? 'Picked: ' + esc(r.pickup_time) : 'Awaiting pickup'}</span></td>
                <td><span class="cell-sub">${esc(r.notes || '—')}</span></td>
                <td>${actionButtons(r.id, compBtn)}</td>
            </tr>`;
        }

        if (tab === 'reviews') {
            const rOpts = [5, 4, 3, 2, 1]
                .map(n => `<option value="${n}" ${n === r.rating ? 'selected' : ''}>${n} ★</option>`).join('');
            return `<tr>
                <td>#${r.id}</td>
                <td>Order #${r.order_id}</td>
                <td>${esc(r.customer_name)}</td>
                <td><span class="cell-main">${esc(r.restaurant_name)}</span></td>
                <td><select class="inline-select" data-inline-select="${r.id}" data-field="rating">${rOpts}</select></td>
                <td><span class="cell-sub" title="${esc(r.comment)}">${esc(r.comment || '—')}</span></td>
                <td><span class="cell-sub">${esc(r.created_at)}</span></td>
                <td>${actionButtons(r.id)}</td>
            </tr>`;
        }

        return '';
    }

    // =========================================================================
    // 3. UNIVERSAL MODAL FORM BUILDER (CREATE & EDIT ALL 10 ENTITIES)
    // =========================================================================

    function inputField(label, name, val = '', type = 'text', attrs = '', full = false) {
        return `<label class="${full ? 'full-span' : ''}">
            ${esc(label)}
            <input type="${type}" name="${name}" value="${esc(val)}" ${attrs}>
        </label>`;
    }

    function textareaField(label, name, val = '') {
        return `<label class="full-span">
            ${esc(label)}
            <textarea name="${name}" rows="2">${esc(val)}</textarea>
        </label>`;
    }

    function selectField(label, name, options, selectedVal, full = false) {
        const opts = options
            .map(([v, txt]) => `<option value="${esc(v)}" ${String(v) === String(selectedVal ?? '') ? 'selected' : ''}>${esc(txt)}</option>`)
            .join('');
        return `<label class="${full ? 'full-span' : ''}">
            ${esc(label)}
            <select name="${name}">${opts}</select>
        </label>`;
    }

    function checkField(label, name, checked) {
        return `<label class="modal-check">
            <input type="checkbox" name="${name}" ${checked ? 'checked' : ''}>
            ${esc(label)}
        </label>`;
    }

    function openEntityModal(table, record = null) {
        editingState = { table, id: record ? record.id : null };
        const r = record || {};
        const isNew = !record;
        const L = overviewData.lookups;

        $('modal-title').textContent = `${isNew ? 'Create New' : 'Edit'} ${table.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())} ${isNew ? '' : '#' + r.id}`;
        $('modal-error').hidden = true;

        let html = '';

        if (table === 'users') {
            html = [
                inputField('Full Name', 'full_name', r.full_name, 'text', 'required'),
                inputField('Username', 'username', r.username, 'text', 'required'),
                inputField('Email Address', 'email', r.email, 'email', 'required'),
                inputField('Phone', 'phone', r.phone, 'tel'),
                selectField('Role Group', 'role', L.user_groups.map(g => [g.code, `${g.name} (${g.code})`]), r.role || 'customer'),
                inputField(isNew ? 'Initial Password (default Test1234!)' : 'Reset Password (leave blank to keep)', 'password', '', 'text', isNew ? 'placeholder="Test1234!"' : 'placeholder="Unchanged"'),
                checkField('Account Active (can sign in)', 'is_active', isNew ? true : r.is_active),
            ].join('');
        } else if (table === 'user_groups') {
            html = [
                inputField('Role Code (e.g. supervisor)', 'code', r.code, 'text', 'required'),
                inputField('Display Name', 'name', r.name, 'text', 'required'),
                textareaField('Description', 'description', r.description),
                checkField('Can Access Admin Dashboard', 'can_access_admin', r.can_access_admin),
                checkField('Can Manage Restaurants', 'can_manage_restaurants', r.can_manage_restaurants),
                checkField('Can Deliver Orders', 'can_deliver', r.can_deliver),
                checkField('Can Place Customer Orders', 'can_order', isNew ? true : r.can_order),
            ].join('');
        } else if (table === 'restaurants') {
            html = [
                inputField('Restaurant Name', 'name', r.name, 'text', 'required'),
                inputField('Cuisine Type', 'cuisine_type', r.cuisine_type || 'Italian', 'text', 'required'),
                selectField('Owner User', 'owner_id', L.users.map(u => [u.id, u.label]), r.owner_id, true),
                inputField('Phone', 'phone', r.phone, 'tel'),
                inputField('Email', 'email', r.email, 'email'),
                inputField('Street Address', 'address', r.address, 'text', 'required', true),
                inputField('Delivery ETA (mins)', 'delivery_eta_mins', r.delivery_eta_mins ?? 22, 'number', 'min="1" required'),
                inputField('Delivery Fee (TRY)', 'delivery_fee', r.delivery_fee ?? 20, 'number', 'min="0" step="0.01" required'),
                inputField('Min Order Amount (TRY)', 'min_order_amount', r.min_order_amount ?? 120, 'number', 'min="0" step="0.01" required'),
                inputField('Rating Override (1.00–5.00)', 'rating', r.rating ?? 5.0, 'number', 'min="1" max="5" step="0.01" required'),
                inputField('Banner Image URL', 'image_url', r.image_url, 'url', '', true),
                textareaField('Description', 'description', r.description),
                checkField('Restaurant Open / Active', 'is_active', isNew ? true : r.is_active),
                checkField('Auto-promote selected user to Owner role', 'auto_promote_owner', true),
            ].join('');
        } else if (table === 'categories') {
            html = [
                inputField('Category Name', 'name', r.name, 'text', 'required'),
                inputField('Emoji Icon', 'icon', r.icon || '🍽️', 'text', 'required'),
                inputField('Display Sort Order', 'sort_order', r.sort_order ?? 1, 'number', 'required'),
                checkField('Category Active', 'is_active', isNew ? true : r.is_active),
                textareaField('Description', 'description', r.description),
            ].join('');
        } else if (table === 'menu_items') {
            html = [
                selectField('Restaurant', 'restaurant_id', L.restaurants.map(x => [x.id, x.name]), r.restaurant_id),
                selectField('Category', 'category', L.categories.map(c => [c.name, `${c.icon} ${c.name}`]), r.category),
                inputField('Dish Title', 'title', r.title, 'text', 'required', true),
                inputField('Price (TRY)', 'price', r.price ?? 200, 'number', 'min="0" step="0.01" required'),
                inputField('Calories (kcal)', 'calories', r.calories ?? 550, 'number', 'min="0" required'),
                inputField('Prep Time (mins)', 'prep_time_mins', r.prep_time_mins ?? 15, 'number', 'min="1" required'),
                inputField('Photo URL', 'image_url', r.image_url, 'url'),
                textareaField('Description', 'description', r.description),
                checkField('Available to Order', 'is_available', isNew ? true : r.is_available),
                checkField('Featured on Storefront', 'is_featured', r.is_featured),
            ].join('');
        } else if (table === 'addresses') {
            html = [
                selectField('User', 'user_id', L.users.map(u => [u.id, u.label]), r.user_id, true),
                inputField('Address Title (e.g. Dorm, Home)', 'title', r.title || 'Home', 'text', 'required'),
                inputField('City', 'city', r.city || 'Nicosia', 'text', 'required'),
                inputField('Street / Building / Room', 'street_address', r.street_address, 'text', 'required', true),
                inputField('Postal Code', 'postal_code', r.postal_code, 'text'),
                checkField('Set as User Default Address', 'is_default', r.is_default),
            ].join('');
        } else if (table === 'orders') {
            html = [
                selectField('Customer', 'customer_id', L.users.map(u => [u.id, u.label]), r.customer_id),
                selectField('Restaurant', 'restaurant_id', L.restaurants.map(x => [x.id, x.name]), r.restaurant_id),
                selectField('Delivery Address', 'address_id', L.addresses.map(a => [a.id, a.label]), r.address_id, true),
                selectField('Order Status', 'status', ['pending', 'preparing', 'on_the_way', 'delivered', 'cancelled'].map(s => [s, s]), r.status || 'pending'),
                selectField('Payment Method', 'payment_method', ['credit_card', 'campus_card', 'online_wallet', 'cash_on_delivery'].map(s => [s, s]), r.payment_method || 'credit_card'),
                selectField('Payment Status', 'payment_status', ['paid', 'pending', 'refunded'].map(s => [s, s]), r.payment_status || 'paid'),
                inputField('Subtotal Amount (TRY)', 'subtotal_amount', r.subtotal_amount ?? 0, 'number', 'min="0" step="0.01" required'),
                inputField('Delivery Fee (TRY)', 'delivery_fee', r.delivery_fee ?? 20, 'number', 'min="0" step="0.01" required'),
                inputField('Discount Amount (TRY)', 'discount_amount', r.discount_amount ?? 0, 'number', 'min="0" step="0.01" required'),
                inputField('Total Payable Override (TRY)', 'total_amount', r.total_amount ?? 20, 'number', 'min="0" step="0.01" required'),
                checkField('Recalculate Total = Subtotal + Fee − Discount', 'auto_recalculate_total', false),
                textareaField('Special Instructions', 'special_instructions', r.special_instructions),
            ].join('');
        } else if (table === 'order_items') {
            html = [
                selectField('Order', 'order_id', L.orders.map(o => [o.id, o.label]), r.order_id, true),
                selectField('Menu Item', 'menu_item_id', L.menu_items.map(m => [m.id, `${m.title} (${m.restaurant_name} — ₺${m.price})`]), r.menu_item_id, true),
                inputField('Quantity', 'quantity', r.quantity ?? 1, 'number', 'min="1" required'),
                inputField('Unit Price Snapshot / Override (TRY)', 'unit_price', r.unit_price ?? '', 'number', 'min="0" step="0.01" placeholder="Auto from dish price"'),
            ].join('');
        } else if (table === 'deliveries') {
            const courierOpts = [['', '— Unassigned —'], ...L.users.filter(u => u.role === 'courier' || u.role === 'admin').map(u => [u.id, u.label])];
            html = [
                selectField('Order', 'order_id', L.orders.map(o => [o.id, o.label]), r.order_id, true),
                selectField('Assigned Courier', 'courier_id', courierOpts, r.courier_id ?? ''),
                selectField('Delivery Status', 'status', ['assigned', 'picked_up', 'in_transit', 'delivered', 'failed'].map(s => [s, s]), r.status || 'assigned'),
                inputField('Estimated Minutes', 'estimated_delivery_minutes', r.estimated_delivery_minutes ?? 25, 'number', 'min="1" required'),
                inputField('Pickup Timestamp', 'pickup_time', r.pickup_time_input || '', 'datetime-local'),
                inputField('Delivery Timestamp', 'delivery_time', r.delivery_time_input || '', 'datetime-local'),
                textareaField('Courier / Dispatch Notes', 'notes', r.notes),
            ].join('');
        } else if (table === 'reviews') {
            html = [
                selectField('Order', 'order_id', L.orders.map(o => [o.id, o.label]), r.order_id, true),
                selectField('Customer', 'customer_id', L.users.map(u => [u.id, u.label]), r.customer_id),
                selectField('Restaurant', 'restaurant_id', L.restaurants.map(x => [x.id, x.name]), r.restaurant_id),
                selectField('Star Rating', 'rating', [[5, '5 ★ Excellent'], [4, '4 ★ Great'], [3, '3 ★ Good'], [2, '2 ★ Fair'], [1, '1 ★ Poor']], r.rating ?? 5),
                textareaField('Review Comment', 'comment', r.comment),
            ].join('');
        }

        $('modal-fields').innerHTML = html;
        $('entity-modal').showModal();
    }

    async function submitEntityModal(e) {
        e.preventDefault();
        if (!editingState) return;

        const form = $('entity-form');
        const payload = {};
        for (const el of form.elements) {
            if (!el.name) continue;
            if (el.type === 'checkbox') payload[el.name] = el.checked;
            else payload[el.name] = el.value;
        }

        const { table, id } = editingState;
        const url = id ? `/api/admin/tables/${table}/${id}/` : `/api/admin/tables/${table}/`;
        const method = id ? 'PATCH' : 'POST';

        $('modal-save').disabled = true;
        $('modal-error').hidden = true;

        try {
            const res = await api(url, method, payload);
            $('entity-modal').close();
            toast(res.message || 'Saved successfully.');
            await loadOverview();
            await loadTableData(table);
        } catch (err) {
            $('modal-error').textContent = err.message;
            $('modal-error').hidden = false;
        } finally {
            $('modal-save').disabled = false;
        }
    }

    // =========================================================================
    // 4. ORDER LINE-ITEMS & PROMO DISCOUNT TAMPER MODAL
    // =========================================================================

    async function openOrderItemsModal(orderId) {
        activeOrderModalId = orderId;
        const data = await api(`/api/admin/orders/${orderId}/items/`);
        const o = data.order;

        $('oi-modal-title').textContent = `Order #${o.id} — Line Items & Discount Control`;
        $('oi-modal-sub').textContent = `Customer: ${o.customer_name} · Restaurant: ${o.restaurant_name} · Status: ${o.status}`;
        $('oi-summary-bar').innerHTML = `
            <span>Items Subtotal: <strong>${money(o.subtotal_amount)}</strong></span>
            <span>Delivery Fee: <strong>${money(o.delivery_fee)}</strong></span>
            <span>Discount: <strong>−${money(o.discount_amount)}</strong></span>
            <span>Net Total: <strong style="color:var(--accent);font-size:16px;">${money(o.total_amount)}</strong></span>
        `;

        const dishes = overviewData.lookups.menu_items.filter(m => m.restaurant_id === o.restaurant_id);
        const allDishes = dishes.length ? dishes : overviewData.lookups.menu_items;
        $('oi-add-dish').innerHTML = allDishes
            .map(m => `<option value="${m.id}">${esc(m.title)} (${money(m.price)})</option>`)
            .join('');

        $('oi-tbody').innerHTML = data.items.map(it => `
            <tr>
                <td>#${it.id}</td>
                <td><strong>${esc(it.dish_title)}</strong></td>
                <td><input type="number" min="1" value="${it.quantity}" data-oi-qty="${it.id}" style="width:68px;padding:5px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);"></td>
                <td><input type="number" min="0" step="0.01" value="${it.unit_price}" data-oi-price="${it.id}" style="width:95px;padding:5px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);"></td>
                <td><strong>${money(it.subtotal)}</strong></td>
                <td>
                    <div class="row-actions">
                        <button type="button" class="btn-secondary btn-sm" data-save-oi="${it.id}">Save</button>
                        <button type="button" class="btn-danger-outline btn-sm" data-del-oi="${it.id}">Remove</button>
                    </div>
                </td>
            </tr>
        `).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted);">No line items on this order.</td></tr>';

        if (!$('order-items-modal').open) $('order-items-modal').showModal();
    }

    // =========================================================================
    // 5. STATISTICAL SQL QUERIES, VIEWS & PL/PGSQL LAB
    // =========================================================================

    function tableFromResult(columns, rows) {
        if (!columns?.length) return '<p class="topbar-sub">Executed cleanly (no result rows).</p>';
        return `<table class="data-table">
            <thead><tr>${columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
            <tbody>
                ${rows.map(r => `<tr>${r.map(v => `<td>${esc(v ?? '—')}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length}">0 rows returned.</td></tr>`}
            </tbody>
        </table>`;
    }

    async function loadSqlLab() {
        $('queries-container').innerHTML = '<p class="topbar-sub">Executing all 8 statistical SQL queries live on Supabase...</p>';
        const data = await api('/api/admin/sql-lab/');

        $('queries-container').innerHTML = data.queries.map(q => `
            <div class="panel">
                <div class="panel-head">
                    <div>
                        <h3>${esc(q.title)}</h3>
                        <p class="topbar-sub">Demonstrates: ${esc(q.concepts)}</p>
                    </div>
                    <span class="panel-tag">${q.rows.length} ROWS</span>
                </div>
                <details>
                    <summary style="cursor:pointer;color:var(--accent);font-weight:700;font-size:12.5px;margin-bottom:8px;">View PostgreSQL Source Query</summary>
                    <pre class="sql-code">${esc(q.sql)}</pre>
                </details>
                <div class="table-scroll">${tableFromResult(q.columns, q.rows)}</div>
            </div>
        `).join('');

        $('views-container').innerHTML = data.views.map(v => `
            <div class="panel">
                <div class="panel-head">
                    <div>
                        <h3>VIEW <code>${esc(v.view_name)}</code></h3>
                        <p class="topbar-sub">${esc(v.description)}</p>
                    </div>
                    <span class="panel-tag">${v.rows.length} ROWS</span>
                </div>
                <div class="table-scroll">${tableFromResult(v.columns, v.rows)}</div>
            </div>
        `).join('');

        renderRoutineParams();
    }

    function renderRoutineParams() {
        const routine = $('routine-select').value;
        const L = overviewData.lookups;
        const orderOpts = (L.orders || []).map(o => `<option value="${o.id}">Order #${o.id}</option>`).join('');
        const restOpts = (L.restaurants || []).map(r => `<option value="${r.id}">#${r.id} ${esc(r.name)}</option>`).join('');
        const userOpts = (L.users || []).map(u => `<option value="${u.id}">${esc(u.label)}</option>`).join('');
        const courierOpts = (L.users || []).filter(u => u.role === 'courier').map(u => `<option value="${u.id}">${esc(u.full_name)}</option>`).join('');

        if (routine === 'fn_calculate_order_total') {
            $('routine-params').innerHTML = `<label>Order <select name="order_id">${orderOpts}</select></label>`;
        } else if (routine === 'fn_get_restaurant_avg_rating') {
            $('routine-params').innerHTML = `<label>Restaurant <select name="restaurant_id">${restOpts}</select></label>`;
        } else if (routine === 'fn_get_customer_lifetime_stats') {
            $('routine-params').innerHTML = `<label>Customer / User <select name="user_id">${userOpts}</select></label>`;
        } else if (routine === 'sp_apply_order_discount') {
            $('routine-params').innerHTML = `
                <label>Order <select name="order_id">${orderOpts}</select></label>
                <label>Discount % <input type="number" name="discount_percent" value="10" min="0" max="100"></label>`;
        } else if (routine === 'sp_complete_delivery') {
            $('routine-params').innerHTML = `
                <label>Order <select name="order_id">${orderOpts}</select></label>
                <label>Courier <select name="courier_id">${courierOpts}</select></label>
                <label>Notes <input type="text" name="notes" value="Verified via Admin Lab"></label>`;
        }
    }

    // =========================================================================
    // 6. EVENT DELEGATION & HANDLERS
    // =========================================================================

    document.addEventListener('click', async e => {
        const tabBtn = e.target.closest('.side-link[data-tab]');
        if (tabBtn) {
            await switchTab(tabBtn.dataset.tab);
            return;
        }

        const sqlTabBtn = e.target.closest('.sql-subtab[data-sqltab]');
        if (sqlTabBtn) {
            const target = sqlTabBtn.dataset.sqltab;
            document.querySelectorAll('.sql-subtab').forEach(b => b.classList.toggle('active', b === sqlTabBtn));
            ['queries', 'views', 'routines'].forEach(k => { $(`sqltab-${k}`).hidden = k !== target; });
            return;
        }

        const jumpMenu = e.target.closest('[data-jump-menu]');
        if (jumpMenu) {
            const rid = jumpMenu.dataset.jumpMenu;
            await switchTab('menu_items');
            $('table-filter-1').value = rid;
            renderTableRows();
            return;
        }

        const inlineToggle = e.target.closest('[data-inline-toggle]');
        if (inlineToggle) {
            const id = inlineToggle.dataset.inlineToggle;
            const field = inlineToggle.dataset.field;
            const curVal = inlineToggle.dataset.val === 'true';
            try {
                const res = await api(`/api/admin/tables/${currentTab}/${id}/`, 'PATCH', { [field]: !curVal });
                toast(res.message);
                await loadTableData(currentTab);
            } catch (err) {
                toast(err.message, true);
            }
            return;
        }

        const editBtn = e.target.closest('[data-edit-id]');
        if (editBtn) {
            const row = tableRows.find(x => String(x.id) === String(editBtn.dataset.editId));
            if (row) openEntityModal(currentTab, row);
            return;
        }

        const delBtn = e.target.closest('[data-del-id]');
        if (delBtn) {
            const id = delBtn.dataset.delId;
            if (!confirm(`Delete record #${id} from ${currentTab}?`)) return;
            try {
                const res = await api(`/api/admin/tables/${currentTab}/${id}/`, 'DELETE');
                toast(res.message);
                await loadOverview();
                await loadTableData(currentTab);
            } catch (err) {
                if (err.canForce) {
                    const forceOk = confirm(`${err.message}\n\nClick OK to FORCE CASCADE DELETE #${id} and all its dependent records.`);
                    if (forceOk) {
                        try {
                            const res2 = await api(`/api/admin/tables/${currentTab}/${id}/?force=1`, 'DELETE');
                            toast(res2.message);
                            await loadOverview();
                            await loadTableData(currentTab);
                        } catch (err2) {
                            toast(err2.message, true);
                        }
                    }
                } else {
                    toast(err.message, true);
                }
            }
            return;
        }

        const manageItemsBtn = e.target.closest('[data-manage-items]');
        if (manageItemsBtn) {
            await openOrderItemsModal(Number(manageItemsBtn.dataset.manageItems));
            return;
        }

        const saveOi = e.target.closest('[data-save-oi]');
        if (saveOi) {
            const iid = saveOi.dataset.saveOi;
            const qty = document.querySelector(`[data-oi-qty="${iid}"]`).value;
            const price = document.querySelector(`[data-oi-price="${iid}"]`).value;
            try {
                await api(`/api/admin/tables/order_items/${iid}/`, 'PATCH', { quantity: Number(qty), unit_price: Number(price) });
                toast('Line item updated & order total synced!');
                await openOrderItemsModal(activeOrderModalId);
                await loadTableData('orders');
            } catch (err) {
                toast(err.message, true);
            }
            return;
        }

        const delOi = e.target.closest('[data-del-oi]');
        if (delOi) {
            try {
                await api(`/api/admin/tables/order_items/${delOi.dataset.delOi}/`, 'DELETE');
                toast('Line item removed & order total synced!');
                await openOrderItemsModal(activeOrderModalId);
                await loadTableData('orders');
            } catch (err) {
                toast(err.message, true);
            }
            return;
        }

        const compDeliv = e.target.closest('[data-complete-deliv]');
        if (compDeliv) {
            try {
                const res = await api('/api/admin/sql-lab/execute-routine/', 'POST', {
                    routine: 'sp_complete_delivery',
                    order_id: Number(compDeliv.dataset.completeDeliv),
                    courier_id: compDeliv.dataset.courier ? Number(compDeliv.dataset.courier) : null,
                    notes: 'Completed by Administrator',
                });
                toast(res.message);
                await loadTableData('deliveries');
            } catch (err) {
                toast(err.message, true);
            }
        }
    });

    document.addEventListener('change', async e => {
        const inlineSel = e.target.closest('[data-inline-select]');
        if (inlineSel) {
            const id = inlineSel.dataset.inlineSelect;
            const field = inlineSel.dataset.field;
            try {
                const res = await api(`/api/admin/tables/${currentTab}/${id}/`, 'PATCH', { [field]: inlineSel.value });
                toast(res.message);
                await loadTableData(currentTab);
            } catch (err) {
                toast(err.message, true);
                await loadTableData(currentTab);
            }
        }
    });

    $('table-search').addEventListener('input', renderTableRows);
    $('table-filter-1').addEventListener('change', renderTableRows);
    $('table-filter-2').addEventListener('change', renderTableRows);

    $('btn-create-record').addEventListener('click', () => openEntityModal(currentTab, null));
    $('modal-close').addEventListener('click', () => $('entity-modal').close());
    $('modal-cancel').addEventListener('click', () => $('entity-modal').close());
    $('entity-form').addEventListener('submit', submitEntityModal);

    $('oi-modal-close').addEventListener('click', () => $('order-items-modal').close());
    $('oi-add-form').addEventListener('submit', async e => {
        e.preventDefault();
        try {
            await api('/api/admin/tables/order_items/', 'POST', {
                order_id: activeOrderModalId,
                menu_item_id: Number($('oi-add-dish').value),
                quantity: Number($('oi-add-qty').value),
                unit_price: $('oi-add-price').value,
            });
            $('oi-add-price').value = '';
            toast('Dish added & order total recalculated!');
            await openOrderItemsModal(activeOrderModalId);
            await loadTableData('orders');
        } catch (err) {
            toast(err.message, true);
        }
    });

    $('oi-discount-form').addEventListener('submit', async e => {
        e.preventDefault();
        try {
            const res = await api('/api/admin/sql-lab/execute-routine/', 'POST', {
                routine: 'sp_apply_order_discount',
                order_id: activeOrderModalId,
                discount_percent: Number($('oi-discount-pct').value),
            });
            toast(res.message);
            await openOrderItemsModal(activeOrderModalId);
            await loadTableData('orders');
        } catch (err) {
            toast(err.message, true);
        }
    });

    $('routine-select').addEventListener('change', renderRoutineParams);
    $('routine-form').addEventListener('submit', async e => {
        e.preventDefault();
        const payload = { routine: $('routine-select').value };
        for (const el of $('routine-params').querySelectorAll('input, select')) {
            if (el.name) payload[el.name] = el.value;
        }
        try {
            const res = await api('/api/admin/sql-lab/execute-routine/', 'POST', payload);
            $('routine-sql').textContent = res.sql;
            $('routine-table-wrap').innerHTML = tableFromResult(res.columns, res.rows);
            $('routine-result').hidden = false;
            toast(res.message);
            await loadOverview();
        } catch (err) {
            toast(err.message, true);
        }
    });

    $('refresh-current').addEventListener('click', () => switchTab(currentTab));
    $('toggle-sidebar').addEventListener('click', () => $('sidebar').classList.toggle('open'));

    $('theme-switch').addEventListener('click', () => {
        const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
        root.dataset.theme = next;
        try { localStorage.setItem('cb_admin_theme', next); } catch {}
        if (currentTab === 'overview') renderCharts();
    });

    // Boot
    try {
        const savedTheme = localStorage.getItem('cb_admin_theme');
        if (savedTheme === 'light' || savedTheme === 'dark') root.dataset.theme = savedTheme;
    } catch {}

    switchTab('overview');
})();
