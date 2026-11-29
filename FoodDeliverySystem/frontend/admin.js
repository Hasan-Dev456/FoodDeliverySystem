// ==========================================
// CAMPUSBITES ADMIN PANEL
// ==========================================

const $ = id => document.getElementById(id);

const root = document.documentElement;
const themeToggle = $('theme-toggle');

const API = '/api/admin/';
// FRONTEND PREVIEW ONLY. Set false when Flask endpoints are implemented.
const DEMO_MODE = true;
const demo = {
 restaurants: [{restaurant_id:1,restaurant_name:'Campus Grill',cuisine_type:'Fast Food',address:'Campus center',phone:'',status:'Open'}],
 categories: ['Main Course','Desserts','Drinks','Sides'].map((category_name,i)=>({category_id:i+1,category_name,description:''})),
 menu: [{item_id:1,restaurant_id:1,category_id:1,item_name:'Chicken Burger',price:150,calories:520,description:'Grilled chicken and lettuce',image_url:'',availability:true}]
};
// Same request contract as the future Flask API; no database writes.
function demoRequest(path, method, body) {
 const [kind,id] = path.split('/');
 if(method==='GET') {
  if(kind==='dashboard') return {total_restaurants:demo.restaurants.length,total_menu_items:demo.menu.length};
  if(kind==='menu') return demo.menu.map(f=>({...f,restaurant_name:demo.restaurants.find(r=>r.restaurant_id===f.restaurant_id)?.restaurant_name,category_name:demo.categories.find(c=>c.category_id===f.category_id)?.category_name}));
  if(kind==='restaurants'||kind==='categories') return demo[kind].map(r=>({...r}));
  throw new Error('Not connected — catalog preview only.');
 }
 if(!['menu','restaurants'].includes(kind)) throw new Error('Not supported in preview.');
 const rows=demo[kind], key=kind==='menu'?'item_id':'restaurant_id';
 const index=rows.findIndex(r=>String(r[key])===id);
 if(method==='POST') { const row={...body,[key]:Math.max(0,...rows.map(r=>r[key]))+1}; rows.push(row); return {...row}; }
 if(index<0) throw new Error('Record not found.');
 if(method==='PATCH') { Object.assign(rows[index],body); return {...rows[index]}; }
 if(method==='DELETE') { if(kind==='restaurants'&&demo.menu.some(f=>String(f.restaurant_id)===id)) throw new Error('Remove its food items first.'); rows.splice(index,1); return null; }
 throw new Error('Unsupported request.');
}


const charts = {};
const records = {};

let themeChanging = false;
let activeSection = 'dashboard';

let restaurants = [];
let categories = [];
let menu = [];


// ==========================================
// NAVIGATION SECTIONS
// ==========================================

const sections = {
    dashboard: 'Dashboard',
    restaurants: 'Restaurants',
    menu: 'Food Menu',
    categories: 'Categories',
    orders: 'Orders',
    users: 'Users',
    roles: 'Roles',
    payments: 'Payments',
    deliveries: 'Deliveries',
    reviews: 'Reviews'
};


// ==========================================
// DASHBOARD STATISTICS
// ==========================================

const stats = {
    total_users: 'Total Users',
    total_restaurants: 'Restaurants',
    total_orders: 'Total Orders',
    total_revenue: 'Total Revenue',
    total_customers: 'Customers',
    total_menu_items: 'Food Items',
    total_drivers: 'Drivers',
    pending_orders: 'Pending Orders'
};


// ==========================================
// DATABASE TABLES
// ==========================================

const columns = {

    categories: [
        'category_id',
        'category_name',
        'description'
    ],

    orders: [
        'order_id',
        'customer_name',
        'restaurant_name',
        'order_date',
        'total_amount',
        'order_status'
    ],

    users: [
        'user_id',
        'full_name',
        'email',
        'phone',
        'role_name'
    ],

    roles: [
        'role_id',
        'role_name'
    ],

    payments: [
        'payment_id',
        'order_id',
        'amount',
        'payment_method',
        'payment_status',
        'payment_date'
    ],

    deliveries: [
        'delivery_id',
        'order_id',
        'driver_name',
        'delivery_status',
        'assigned_at',
        'delivered_at'
    ],

    reviews: [
        'review_id',
        'order_id',
        'rating',
        'review_comment',
        'review_date'
    ]
};


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function escapeHTML(value) {

    return String(value ?? '—').replace(
        /[&<>"']/g,
        c => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[c])
    );
}


function currency(value) {

    if (
        value == null ||
        !Number.isFinite(Number(value))
    ) {
        return '—';
    }

    return Number(value).toLocaleString('tr-TR', {
        style: 'currency',
        currency: 'TRY'
    });
}


function message(text) {

    $('message').textContent = text;
    $('message').hidden = !text;
}


function list(data) {

    if (Array.isArray(data)) {
        return data;
    }

    if (Array.isArray(data?.data)) {
        return data.data;
    }

    throw new Error('Invalid database response.');
}


function matches(row, fields, term) {

    return fields.some(field =>

        String(row[field] ?? '')
            .toLowerCase()
            .includes(term.toLowerCase())
    );
}


// ==========================================
// DATABASE API CONNECTION
// ==========================================

async function request(path, method = 'GET', body) {
    if (DEMO_MODE) return demoRequest(path, method, body);

    const headers = {
        Accept: 'application/json'
    };

    const csrf = document.querySelector(
        '[name="csrf_token"]'
    )?.value;

    if (csrf && !csrf.includes('{{')) {
        headers['X-CSRF-Token'] = csrf;
    }

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    let response;

    try {

        response = await fetch(API + path, {

            method,

            headers,

            credentials: 'same-origin',

            body: body === undefined
                ? undefined
                : JSON.stringify(body)

        });

    } catch (error) {

        throw new Error(
            'Unable to connect to the backend.'
        );
    }

    if (response.status === 404) {

        throw new Error(
            'Database API endpoint is not connected.'
        );
    }

    if (response.status === 401) {

        throw new Error(
            'Please sign in first.'
        );
    }

    if (response.status === 403) {

        throw new Error(
            'Administrator access required.'
        );
    }

    if (!response.ok) {

        throw new Error(
            `Database request failed (${response.status}).`
        );
    }

    if (response.status === 204) {
        return null;
    }

    const contentType =
        response.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {

        throw new Error(
            'The backend did not return JSON data.'
        );
    }

    return await response.json();
}


// ==========================================
// LIGHT AND DARK MODE
// ==========================================

function applyTheme(theme) {

    root.dataset.theme = theme;

    themeToggle.setAttribute(
        'aria-pressed',
        String(theme === 'dark')
    );

    try {

        localStorage.setItem('theme', theme);

    } catch (error) {

        console.warn('Theme could not be saved.');
    }

    updateChartTheme();
}


// ==========================================
// CIRCULAR WAVE TRANSITION
// ==========================================

async function changeTheme() {

    if (themeChanging) return;

    const next = root.dataset.theme === 'dark'
        ? 'light'
        : 'dark';

    const rect = themeToggle.getBoundingClientRect();

    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    const radius = Math.hypot(

        Math.max(x, window.innerWidth - x),

        Math.max(y, window.innerHeight - y)

    ) + 2;

    if (

        !document.startViewTransition ||

        matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches

    ) {

        applyTheme(next);

        return;
    }

    themeChanging = true;

    try {

        const transition =
            document.startViewTransition(() => {

                applyTheme(next);

            });

        await transition.ready;

        root.animate(

            {
                clipPath: [

                    `circle(0px at ${x}px ${y}px)`,

                    `circle(${radius}px at ${x}px ${y}px)`

                ]
            },

            {
                duration: 1000,

                easing: 'cubic-bezier(0.4,0,0.2,1)',

                fill: 'forwards',

                pseudoElement:
                    '::view-transition-new(root)'
            }
        );

        await transition.finished;

    } catch (error) {

        applyTheme(next);

    } finally {

        themeChanging = false;
    }
}


// ==========================================
// CREATE NAVIGATION
// ==========================================

$('navigation').innerHTML = Object.entries(sections)

    .map(([id, name]) => `

        <button class="nav-link"
                data-section="${id}">

            ${name}

        </button>

    `).join('');


// ==========================================
// CREATE DASHBOARD CARDS
// ==========================================

$('stats').innerHTML = Object.entries(stats)

    .map(([id, name]) => `

        <div class="card stat-card">

            <p>${name}</p>

            <h2 id="${id}">—</h2>

        </div>

    `).join('');


// ==========================================
// CREATE DATABASE TABLES
// ==========================================

$('table-sections').innerHTML = Object.entries(columns)

    .map(([id, fields]) => `

        <section id="${id}-section"
                 class="admin-section" hidden>

            <h1>${sections[id]}</h1>

            ${['users', 'orders'].includes(id) ? `

                <input type="search"
                       id="${id}-search"
                       placeholder="Search ${id}..."
                       aria-label="Search ${id}">

            ` : ''}

            <div class="table-container">

                <table>

                    <thead>

                        <tr>

                            ${fields.map(field => `

                                <th>

                                    ${field
                                        .replaceAll('_', ' ')
                                        .replace(
                                            /\b\w/g,
                                            c => c.toUpperCase()
                                        )}

                                </th>

                            `).join('')}

                            ${['users', 'orders'].includes(id)
                                ? '<th>Action</th>'
                                : ''}

                        </tr>

                    </thead>

                    <tbody id="${id}-rows"></tbody>

                </table>

            </div>

        </section>

    `).join('');


// ==========================================
// SHOW SELECTED SECTION
// ==========================================

async function showSection(id) {

    activeSection = id;

    message('');

    document.querySelectorAll('.admin-section')
        .forEach(section => {

            section.hidden =
                section.id !== `${id}-section`;

        });

    document.querySelectorAll('.nav-link')
        .forEach(button => {

            button.classList.toggle(

                'active',

                button.dataset.section === id

            );
        });

    try {

        if (id === 'dashboard') {

            await Promise.allSettled([

                loadDashboard(),

                loadAnalytics()

            ]);

        } else if (id === 'restaurants') {

            await loadRestaurants();

        } else if (id === 'menu') {

            await loadMenu();

        } else {

            await loadTable(id);
        }

    } catch (error) {

        console.warn(error.message);

        if (activeSection === id) {

            message(error.message);
        }
    }
}


// ==========================================
// LOAD DASHBOARD STATISTICS
// ==========================================

async function loadDashboard() {

    Object.keys(stats).forEach(id => {

        $(id).textContent = '—';

    });

    let status = $('dashboard-status');

    if (!status) {

        status = document.createElement('p');

        status.id = 'dashboard-status';

        status.className = 'muted';

        status.setAttribute('role', 'status');

        $('stats').after(status);
    }

    status.textContent = 'Loading database statistics...';

    try {

        const data = await request('dashboard');

        if (!data || typeof data !== 'object') {

            throw new Error('Invalid dashboard response.');
        }

        Object.keys(stats).forEach(id => {

            $(id).textContent = id === 'total_revenue'

                ? currency(data[id])

                : data[id] ?? '—';

        });

        status.textContent = '';

    } catch (error) {

        console.warn('Dashboard:', error.message);

        status.textContent = error.message;

        Object.keys(stats).forEach(id => {

            $(id).textContent = '—';

        });
    }
}


// ==========================================
// CREATE ACTION BUTTONS
// ==========================================

function action(name, id, label, style = 'secondary') {

    return `

        <button class="${style}"
                data-action="${name}"
                data-id="${escapeHTML(id)}">

            ${label}

        </button>

    `;
}


// ==========================================
// LOAD RESTAURANTS
// ==========================================

async function loadRestaurants() {

    $('restaurants-grid').textContent =
        'Loading restaurants...';

    try {

        restaurants = list(
            await request('restaurants')
        );

        renderRestaurants();

    } catch (error) {

        restaurants = [];

        $('restaurants-grid').textContent =
            error.message;

        console.warn(error.message);
    }
}


// ==========================================
// DISPLAY RESTAURANTS
// ==========================================

function renderRestaurants() {

    const search = $('restaurant-search').value;

    const filtered = restaurants.filter(r =>

        matches(r, [

            'restaurant_name',

            'cuisine_type',

            'address'

        ], search)
    );

    $('restaurants-grid').innerHTML = filtered.map(r => `

        <article class="card restaurant-card">

            <h3>
                ${escapeHTML(r.restaurant_name)}
            </h3>

            <p>
                ${escapeHTML(r.cuisine_type)}
            </p>

            <p>
                Address: ${escapeHTML(r.address)}
            </p>

            <p>
                Phone: ${escapeHTML(r.phone)}
            </p>

            <span class="${
                r.status === 'Open'
                    ? 'available'
                    : 'unavailable'
            }">

                ${escapeHTML(r.status)}

            </span>

            <div class="card-actions">

                ${action(
                    'view-menu',
                    r.restaurant_id,
                    'View Menu',
                    'primary'
                )}

                ${action('edit-restaurant', r.restaurant_id, 'Edit')}
                ${action('delete-restaurant', r.restaurant_id, 'Delete', 'danger')}
                ${action(
                    'restaurant-status',
                    r.restaurant_id,
                    'Change Status'
                )}

            </div>

        </article>

    `).join('') || 'No restaurants loaded.';
}


// ==========================================
// POPULATE FILTERS
// ==========================================

function fillSelect(id, data, key, label, all) {

    const select = $(id);

    const old = select.value;

    select.replaceChildren(

        new Option(all, 'all'),

        ...data.map(row =>

            new Option(row[label], row[key])

        )
    );

    if (

        [...select.options].some(
            option => option.value === old
        )

    ) {

        select.value = old;
    }
}


// ==========================================
// LOAD FOOD MENU
// ==========================================

async function loadMenu() {

    $('menu-grid').textContent =
        'Loading food menu...';

    try {

        const data = await Promise.all([

            request('restaurants'),

            request('categories'),

            request('menu')

        ]);

        [restaurants, categories, menu] = data.map(list);

        fillSelect(

            'restaurant-filter',

            restaurants,

            'restaurant_id',

            'restaurant_name',

            'All Restaurants'
        );

        fillSelect(

            'category-filter',

            categories,

            'category_id',

            'category_name',

            'All Categories'
        );

        renderMenu();

        return true;

    } catch (error) {

        menu = [];

        $('menu-grid').textContent = error.message;

        console.warn(error.message);

        return false;
    }
}


// ==========================================
// FOOD AVAILABILITY
// ==========================================

function availability(value) {

    const v = String(value).toLowerCase();

    if (

        ['available', 'true', 'yes', '1'].includes(v)

    ) {

        return true;
    }

    if (

        [
            'unavailable',
            'false',
            'no',
            '0',
            'sold out'
        ].includes(v)

    ) {

        return false;
    }

    return null;
}


// ==========================================
// DISPLAY FOOD MENU
// ==========================================

function renderMenu() {

    const restaurant = $('restaurant-filter').value;

    const category = $('category-filter').value;

    const search = $('menu-search').value;

    const filtered = menu.filter(food =>

        (
            !restaurant ||

            restaurant === 'all' ||

            String(food.restaurant_id) === restaurant
        )

        &&

        (
            !category ||

            category === 'all' ||

            String(food.category_id) === category
        )

        &&

        matches(food, [

            'item_name',

            'description',

            'restaurant_name',

            'category_name'

        ], search)
    );

    $('menu-grid').innerHTML = filtered.map(food => `

        <article class="card food-card">
            ${food.image_url && /^https?:\/\//i.test(food.image_url) ? `<img class="food-image" src="${escapeHTML(food.image_url)}" alt="${escapeHTML(food.item_name)}" loading="lazy">` : `<div class="food-image placeholder">No image</div>`}
            <p>${escapeHTML(food.calories)} kcal</p>

            <span class="food-category">

                ${escapeHTML(food.category_name)}

            </span>

            <h3>

                ${escapeHTML(food.item_name)}

            </h3>

            <p>

                ${escapeHTML(food.restaurant_name)}

            </p>

            <p>

                ${escapeHTML(food.description)}

            </p>

            <div class="food-price">

                ${currency(food.price)}

            </div>

            <span class="${
                availability(food.availability) === true
                    ? 'available'
                    : 'unavailable'
            }">

                ${
                    availability(food.availability) === null

                        ? 'Unknown'

                        : availability(food.availability)

                            ? 'Available'

                            : 'Unavailable'
                }

            </span>

            <div class="card-actions">

                ${action(
                    'edit-food',
                    food.item_id,
                    'Edit'
                )}

                ${action(
                    'food-status',
                    food.item_id,
                    'Availability'
                )}

                ${action(
                    'delete-food',
                    food.item_id,
                    'Delete',
                    'danger'
                )}

            </div>

        </article>

    `).join('') || 'No food items loaded.';
}


// ==========================================
// LOAD DATABASE TABLES
// ==========================================

async function loadTable(id) {

    const tbody = $(id + '-rows');

    const count = columns[id].length +

        (['users', 'orders'].includes(id) ? 1 : 0);

    tbody.innerHTML = `

        <tr>

            <td colspan="${count}">

                Loading records...

            </td>

        </tr>

    `;

    try {

        records[id] = list(
            await request(id)
        );

        if (id === 'users') {

            records.roles = list(
                await request('roles')
            );
        }

        renderTable(id);

    } catch (error) {

        records[id] = [];

        tbody.innerHTML = `

            <tr>

                <td colspan="${count}">

                    ${escapeHTML(error.message)}

                </td>

            </tr>

        `;

        console.warn(error.message);
    }
}


// ==========================================
// DISPLAY DATABASE TABLES
// ==========================================

function renderTable(id) {

    const fields = columns[id];

    const search = $(id + '-search')?.value ?? '';

    const rows = (records[id] ?? []).filter(row =>

        matches(row, fields, search)
    );

    $(id + '-rows').innerHTML = rows.map(row => `

        <tr>

            ${fields.map(field => `

                <td>

                    ${escapeHTML(

                        ['amount', 'total_amount'].includes(field)

                            ? currency(row[field])

                            : row[field]

                    )}

                </td>

            `).join('')}

            ${id === 'orders' ? `

                <td>

                    ${action(
                        'order-status',
                        row.order_id,
                        'Update'
                    )}

                </td>

            ` : id === 'users' ? `

                <td>

                    <select aria-label="Change role"
                            data-user="${escapeHTML(row.user_id)}">

                        ${(records.roles ?? []).map(role => `

                            <option

                                value="${escapeHTML(role.role_id)}"

                                ${
                                    String(role.role_id) ===
                                    String(row.role_id)

                                        ? 'selected'

                                        : ''
                                }>

                                ${escapeHTML(role.role_name)}

                            </option>

                        `).join('')}

                    </select>

                </td>

            ` : ''}

        </tr>

    `).join('') || `

        <tr>

            <td colspan="${
                fields.length +
                (['users', 'orders'].includes(id) ? 1 : 0)
            }">

                No records loaded.

            </td>

        </tr>

    `;
}


// ==========================================
// CHART COLORS
// ==========================================

function chartColors() {

    const style = getComputedStyle(root);

    return {

        text: style.getPropertyValue('--text').trim(),

        border: style.getPropertyValue('--border').trim(),

        accent: style.getPropertyValue('--accent').trim()
    };
}


// ==========================================
// CREATE CHARTS
// ==========================================

function createChart(
    id,
    type,
    rows,
    labelKey,
    valueKey,
    title
) {

    charts[id]?.destroy();

    delete charts[id];

    if (!Array.isArray(rows)) {

        throw new Error('Invalid analytics response.');
    }

    if (

        rows.some(row =>

            row[valueKey] == null ||

            !Number.isFinite(Number(row[valueKey]))

        )

    ) {

        throw new Error('Invalid chart values.');
    }

    const colors = chartColors();

    const circular = type === 'doughnut';

    charts[id] = new Chart($(id), {

        type,

        data: {

            labels: rows.map(row => row[labelKey]),

            datasets: [{

                label: title,

                data: rows.map(
                    row => Number(row[valueKey])
                ),

                backgroundColor: circular

                    ? [
                        '#800020',
                        '#b34d6b',
                        '#e18aa5',
                        '#e5b7c6',
                        '#542031'
                    ]

                    : type === 'line'

                        ? colors.accent + '26'

                        : colors.accent,

                borderColor: circular

                    ? colors.border

                    : colors.accent,

                borderWidth: 2,

                tension: 0.3,

                fill: type === 'line'

            }]
        },

        options: {

            animation: false,

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {

                    display: circular,

                    labels: {

                        color: colors.text,

                        font: {
                            weight: 'bold'
                        }
                    }
                }
            },

            scales: circular ? {} : {

                x: {

                    ticks: {

                        color: colors.text,

                        font: {
                            weight: 'bold'
                        }
                    },

                    grid: {
                        color: colors.border
                    }
                },

                y: {

                    beginAtZero: true,

                    ticks: {

                        color: colors.text,

                        font: {
                            weight: 'bold'
                        }
                    },

                    grid: {
                        color: colors.border
                    }
                }
            }
        }
    });
}


// ==========================================
// UPDATE CHART THEME
// ==========================================

function updateChartTheme() {

    const colors = chartColors();

    Object.values(charts).forEach(chart => {

        chart.options.plugins.legend.labels.color =
            colors.text;

        if (chart.config.type !== 'doughnut') {

            ['x', 'y'].forEach(axis => {

                chart.options.scales[axis].ticks.color =
                    colors.text;

                chart.options.scales[axis].grid.color =
                    colors.border;

            });

            chart.data.datasets[0].borderColor =
                colors.accent;

            chart.data.datasets[0].backgroundColor =

                chart.config.type === 'line'

                    ? colors.accent + '26'

                    : colors.accent;

        } else {

            chart.data.datasets[0].borderColor =
                colors.border;
        }

        chart.update('none');
    });
}


// ==========================================
// LOAD DATABASE ANALYTICS
// ==========================================

async function loadAnalytics() {

    $('chart-message').textContent =
        'Loading charts...';

    try {

        if (typeof Chart === 'undefined') {

            throw new Error(
                'Chart library could not load.'
            );
        }

        const data = await request('analytics');

        if (activeSection !== 'dashboard') return;


        createChart(

            'orders-chart',

            'line',

            data.daily_orders,

            'date',

            'total_orders',

            'Daily Orders'
        );


        createChart(

            'revenue-chart',

            'line',

            data.daily_revenue,

            'date',

            'revenue',

            'Daily Revenue'
        );


        createChart(

            'food-chart',

            'bar',

            data.best_selling_food,

            'item_name',

            'total_sold',

            'Food Items Sold'
        );


        createChart(

            'status-chart',

            'doughnut',

            data.order_status,

            'status',

            'total',

            'Order Status'
        );

        $('chart-message').textContent = '';

    } catch (error) {

        console.warn('Analytics:', error.message);

        Object.keys(charts).forEach(id => {

            charts[id].destroy();

            delete charts[id];

        });

        $('chart-message').textContent =
            'Charts unavailable. ' + error.message;
    }
}


// ==========================================
// BUTTON EVENTS
// ==========================================

document.addEventListener('click', async event => {

    const button = event.target.closest('button');

    if (!button) return;

    if (button.dataset.section) {

        showSection(button.dataset.section);

        return;
    }

    const actionName = button.dataset.action;

    const id = button.dataset.id;

    const key = encodeURIComponent(id ?? '');

    if (!actionName || button.disabled) return;

    button.disabled = true;

    try {

        if (actionName === 'edit-restaurant') {
            openEditor('restaurants', restaurants.find(r => String(r.restaurant_id) === id));
            return;
        }
        if (actionName === 'delete-restaurant') {
            if (!confirm('Remove this restaurant? Remove its food items first.')) return;
            await request('restaurants/' + key, 'DELETE');
            await loadRestaurants();
            return;
        }
        // View Restaurant Menu

        if (actionName === 'view-menu') {

            await showSection('menu');

            if (

                [...$('restaurant-filter').options]

                    .some(option => option.value === id)

            ) {

                $('restaurant-filter').value = id;

                $('category-filter').value = 'all';

                $('menu-search').value = '';

                renderMenu();
            }

            return;
        }


        // Change Restaurant Status

        if (actionName === 'restaurant-status') {

            const restaurant = restaurants.find(row =>

                String(row.restaurant_id) === id
            );

            if (!restaurant) return;

            const status = restaurant.status === 'Open'

                ? 'Closed'

                : 'Open';

            if (!confirm(`Change status to ${status}?`)) {

                return;
            }

            await request(

                'restaurants/' + key,

                'PATCH',

                { status }

            );

            await loadRestaurants();


        // Update Order Status

        } else if (actionName === 'order-status') {

            const order = (records.orders ?? []).find(row =>

                String(row.order_id) === id
            );

            if (!order) return;

            const status = prompt(

                'New order status:',

                order.order_status
            );

            if (!status?.trim()) return;

            await request(

                'orders/' + key,

                'PATCH',

                {
                    order_status: status.trim()
                }
            );

            await loadTable('orders');


        } else {

            const food = menu.find(row =>

                String(row.item_id) === id
            );

            if (!food) return;


            // Delete Food

            if (actionName === 'delete-food') {

                if (!confirm('Delete this food item?')) {

                    return;
                }

                await request(

                    'menu/' + key,

                    'DELETE'
                );
            }


            // Change Food Availability

            else if (actionName === 'food-status') {

                const current =
                    availability(food.availability);

                if (current === null) {

                    throw new Error(
                        'Current availability is unknown.'
                    );
                }

                await request(

                    'menu/' + key,

                    'PATCH',

                    {
                        availability: !current
                    }
                );
            }


            // Edit Food Information

            else if (actionName === 'edit-food') {
                openEditor('menu', food);
                return;
            } else {

                return;
            }

            await loadMenu();
        }

        message('Database update accepted.');

    } catch (error) {

        message(error.message);

    } finally {

        button.disabled = false;
    }
});


// ==========================================
// ROLE-BASED ACCESS CONTROL
// ==========================================

document.addEventListener('change', async event => {

    const select = event.target;

    if (!select.matches('select[data-user]')) return;

    if (!confirm('Change this user’s role?')) {

        renderTable('users');

        return;
    }

    select.disabled = true;

    try {

        await request(

            'users/' +

            encodeURIComponent(select.dataset.user) +

            '/role',

            'PATCH',

            {
                role_id: select.value
            }
        );

        await loadTable('users');

        message('Role update accepted.');

    } catch (error) {

        message(error.message);

        renderTable('users');

    } finally {

        select.disabled = false;
    }
});


// ==========================================
// SEARCH AND FILTER EVENTS
// ==========================================

$('restaurant-search').addEventListener(

    'input',

    renderRestaurants
);


$('menu-search').addEventListener(

    'input',

    renderMenu
);


$('restaurant-filter').addEventListener(

    'change',

    renderMenu
);


$('category-filter').addEventListener(

    'change',

    renderMenu
);


['orders', 'users'].forEach(id => {

    $(id + '-search').addEventListener(

        'input',

        () => renderTable(id)
    );
});


// ==========================================
// THEME SWITCH EVENT
// ==========================================

themeToggle.addEventListener(

    'click',

    changeTheme
);


// ==========================================
// REMEMBER SELECTED THEME
// ==========================================

let savedTheme = 'light';

try {

    savedTheme = localStorage.getItem('theme');

} catch (error) {

    console.warn('Saved theme unavailable.');
}

applyTheme(

    savedTheme === 'dark'

        ? 'dark'

        : 'light'
);


// ==========================================
// FIX WELCOME MESSAGE
// ==========================================

const welcomeHeading = document.querySelector(

    '#dashboard-section h1'
);

if (

    welcomeHeading &&

    welcomeHeading.textContent.includes('{{')

) {

    welcomeHeading.textContent = 'Welcome, Admin!';
}


// ==========================================
// INITIALIZE ADMIN DASHBOARD
// ==========================================

if (DEMO_MODE) {
    document.querySelector('form[action="/logout"]').addEventListener('submit', e => { e.preventDefault(); location.href = './login.html'; });
}
const editor = $('catalog-editor');
const editorForm = $('catalog-form');
let editingKind, editingId;
function openEditor(kind, row = {}) {
    editingKind = kind;
    editingId = kind === "menu" ? row.item_id ?? null : row.restaurant_id ?? null;
    const food = kind === 'menu';
    $('editor-title').textContent = `${editingId == null ? 'Add' : 'Edit'} ${food ? 'food item' : 'restaurant'}`;
    const fields = food ? [
        ['item_name','Food name','text'], ['price','Price (TRY)','number'],
        ['calories','Calories (kcal)','number'], ['description','Description','textarea'],
        ['image_url','Image URL','url'], ['restaurant_id','Restaurant','restaurant'],
        ['category_id','Category','category'], ['availability','Available','checkbox']
    ] : [['restaurant_name','Restaurant name','text'],['cuisine_type','Cuisine','text'],['address','Address','textarea'],['phone','Phone','tel'],['status','Open','checkbox']];
    $('editor-fields').replaceChildren();
    for (const [key,label,type] of fields) {
        const wrap = document.createElement('label'); wrap.textContent = label;
        const el = document.createElement(['restaurant','category'].includes(type) ? 'select' : type === 'textarea' ? 'textarea' : 'input');
        el.name = key;
        if (el.tagName === 'INPUT') el.type = type;
        if (type === 'restaurant' || type === 'category') {
            const rows = type === 'restaurant' ? restaurants : categories;
            const name = type === 'restaurant' ? 'restaurant_name' : 'category_name';
            for (const r of rows) el.add(new Option(r[name], r[key]));
        }
        if (type === 'checkbox') el.checked = key === 'status' ? row[key] !== 'Closed' : row[key] !== false;
        else if (row[key] != null) el.value = row[key];
        if (type === 'number') { el.min = '0'; el.step = key === 'price' ? '0.01' : '1'; }
        el.required = !['description','image_url','phone','checkbox'].includes(type) && !['description','image_url','phone'].includes(key);
        wrap.append(el); $('editor-fields').append(wrap);
    }
    $('editor-error').textContent = '';
    editor.showModal();
}
$('add-food').onclick = () => openEditor('menu');
$('add-restaurant').onclick = () => openEditor('restaurants');
$('cancel-editor').onclick = () => editor.close();
editorForm.addEventListener('submit', async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(editorForm));
    if (editingKind === 'menu') {
        for (const key of ['price','calories','restaurant_id','category_id']) body[key] = Number(body[key]);
        body.availability = editorForm.elements.availability.checked;
    } else body.status = editorForm.elements.status.checked ? 'Open' : 'Closed';
    const save = $('save-editor'); save.disabled = true;
    try {
        await request(editingKind + (editingId == null ? '' : '/' + encodeURIComponent(editingId)), editingId == null ? 'POST' : 'PATCH', body);
        editor.close();
        await showSection(editingKind);
    } catch (err) { $('editor-error').textContent = err.message; }
    finally { save.disabled = false; }
});
showSection('dashboard');