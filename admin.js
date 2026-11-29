// =====================================================
// CAMPUSBITES - ADMIN DASHBOARD
// CMPE344 FOOD DELIVERY SYSTEM
// =====================================================


// =====================================================
// 1. API ENDPOINTS
// =====================================================

const API = {
    dashboard: "/api/admin/dashboard",
    restaurants: "/api/admin/restaurants",
    menu: "/api/admin/menu",
    categories: "/api/admin/categories",
    orders: "/api/admin/orders",
    users: "/api/admin/users",
    roles: "/api/admin/roles",
    payments: "/api/admin/payments",
    deliveries: "/api/admin/deliveries",
    reviews: "/api/admin/reviews",
    analytics: "/api/admin/analytics"
};


// =====================================================
// 2. GLOBAL VARIABLES
// =====================================================

let restaurants = [];
let menuItems = [];
let categories = [];
let orders = [];
let users = [];
let roles = [];
let payments = [];
let deliveries = [];
let reviews = [];

let selectedRestaurant = "all";
let selectedCategory = "all";

let charts = {};


// =====================================================
// 3. API CONNECTION
// =====================================================

async function fetchData(url, options = {}) {

    const csrfToken = document.querySelector(
        'input[name="csrf_token"]'
    )?.value;

    const headers = {
        "Accept": "application/json",
        ...options.headers
    };

    if (options.body) {
        headers["Content-Type"] = "application/json";
    }

    if (csrfToken) {
        headers["X-CSRF-Token"] = csrfToken;
    }

    const response = await fetch(url, {
        ...options,
        headers,
        credentials: "same-origin"
    });

    if (response.status === 401) {
        window.location.href = "/";
        throw new Error("Please log in.");
    }

    if (response.status === 403) {
        throw new Error("Access denied. Administrator role required.");
    }

    if (!response.ok) {
        throw new Error(
            `Request failed: ${response.status}`
        );
    }

    if (response.status === 204) {
        return null;
    }

    return await response.json();
}


// =====================================================
// 4. HELPER FUNCTIONS
// =====================================================

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? "—";
    }
}


function formatCurrency(value) {

    if (value === null || value === undefined) {
        return "—";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "—";
    }

    return number.toLocaleString("tr-TR", {
        style: "currency",
        currency: "TRY"
    });
}


function escapeHTML(value) {

    const element = document.createElement("div");

    element.textContent = value ?? "";

    return element.innerHTML
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}


function formatDate(value) {

    if (!value) {
        return "—";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleString();
}


function getRecords(data) {

    if (Array.isArray(data)) {
        return data;
    }

    if (Array.isArray(data?.data)) {
        return data.data;
    }

    throw new Error("Unexpected API data format.");
}


function showMessage(message, type = "success") {

    let notification = document.getElementById(
        "admin-notification"
    );

    if (!notification) {

        notification = document.createElement("div");

        notification.id = "admin-notification";

        document.body.appendChild(notification);
    }

    notification.className = `notification ${type}`;

    notification.setAttribute("role", "status");

    notification.textContent = message;

    notification.hidden = false;

    clearTimeout(showMessage.timer);

    showMessage.timer = setTimeout(() => {
        notification.hidden = true;
    }, 4000);
}


function showLoading(id) {

    const container = document.getElementById(id);

    if (container) {
        container.innerHTML = "<p>Loading data...</p>";
    }
}


function showEmpty(id, message) {

    const container = document.getElementById(id);

    if (container) {
        container.textContent = message;
    }
}


function handleError(error) {

    console.error(error);

    showMessage(error.message, "error");
}


// =====================================================
// 5. SIDEBAR NAVIGATION
// =====================================================

function showSection(sectionName) {

    document.querySelectorAll(".admin-section")
        .forEach(section => {
            section.hidden = true;
        });

    const selectedSection = document.getElementById(
        `${sectionName}-section`
    );

    if (selectedSection) {
        selectedSection.hidden = false;
    }

    document.querySelectorAll(".nav-link")
        .forEach(link => {

            link.classList.toggle(
                "active",
                link.dataset.section === sectionName
            );
        });

    switch (sectionName) {

        case "dashboard":
            loadDashboard();
            loadAnalytics();
            break;

        case "restaurants":
            loadRestaurants();
            break;

        case "menu":
            loadMenu();
            loadCategories();
            break;

        case "categories":
            loadCategories();
            break;

        case "orders":
            loadOrders();
            break;

        case "users":
            loadUsers();
            break;

        case "roles":
            loadRoles();
            break;

        case "payments":
            loadPayments();
            break;

        case "deliveries":
            loadDeliveries();
            break;

        case "reviews":
            loadReviews();
            break;

        case "analytics":
            loadAnalytics();
            break;
    }
}


// =====================================================
// 6. DASHBOARD STATISTICS
// =====================================================

async function loadDashboard() {

    try {

        const data = await fetchData(API.dashboard);

        setText("total-users", data.total_users);

        setText("total-customers", data.total_customers);

        setText("total-restaurants", data.total_restaurants);

        setText("total-orders", data.total_orders);

        setText("total-menu-items", data.total_menu_items);

        setText("total-drivers", data.total_drivers);

        setText("total-managers", data.total_managers);

        setText("total-deliveries", data.total_deliveries);

        setText("pending-orders", data.pending_orders);

        setText("completed-orders", data.completed_orders);

        setText("cancelled-orders", data.cancelled_orders);

        setText("active-restaurants", data.active_restaurants);

        setText(
            "total-revenue",
            formatCurrency(data.total_revenue)
        );

        setText(
            "average-order-value",
            formatCurrency(data.average_order_value)
        );

        setText(
            "average-rating",
            data.average_rating ?? "—"
        );

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 7. RESTAURANT MANAGEMENT
// =====================================================

async function loadRestaurants() {

    showLoading("restaurants-grid");

    try {

        restaurants = getRecords(
            await fetchData(API.restaurants)
        );

        renderRestaurants(restaurants);

        populateRestaurantFilter();

    } catch (error) {

        showEmpty("restaurants-grid", "Unable to load restaurants.");

        handleError(error);
    }
}


function renderRestaurants(data) {

    const container = document.getElementById(
        "restaurants-grid"
    );

    if (!container) return;

    if (data.length === 0) {

        container.innerHTML = "<p>No restaurants found.</p>";

        return;
    }

    container.innerHTML = data.map(restaurant => `

        <div class="restaurant-card">

            <div class="restaurant-image">
                🍴
            </div>

            <div class="restaurant-information">

                <h3>
                    ${escapeHTML(restaurant.restaurant_name)}
                </h3>

                <p>
                    ${escapeHTML(restaurant.cuisine_type)}
                </p>

                <p>
                    📍 ${escapeHTML(restaurant.address)}
                </p>

                <p>
                    📞 ${escapeHTML(restaurant.phone)}
                </p>

                <span class="status-badge">

                    ${escapeHTML(restaurant.status)}

                </span>

                <div class="card-actions">

                    <button
                        class="primary"
                        data-action="view-menu"
                        data-id="${escapeHTML(restaurant.restaurant_id)}">

                        View Menu

                    </button>

                    <button
                        class="secondary"
                        data-action="restaurant-status"
                        data-id="${escapeHTML(restaurant.restaurant_id)}">

                        Change Status

                    </button>

                </div>

            </div>

        </div>

    `).join("");
}


function searchRestaurants() {

    const search = document.getElementById(
        "restaurant-search"
    )?.value.toLowerCase() || "";

    const filtered = restaurants.filter(restaurant =>

        String(restaurant.restaurant_name ?? "")
            .toLowerCase()
            .includes(search)

        ||

        String(restaurant.cuisine_type ?? "")
            .toLowerCase()
            .includes(search)
    );

    renderRestaurants(filtered);
}


function populateRestaurantFilter() {

    const select = document.getElementById(
        "restaurant-filter"
    );

    if (!select) return;

    select.innerHTML = `
        <option value="all">All Restaurants</option>
    `;

    restaurants.forEach(restaurant => {

        const option = document.createElement("option");

        option.value = restaurant.restaurant_id;

        option.textContent = restaurant.restaurant_name;

        select.appendChild(option);
    });

    select.value = selectedRestaurant;
}


function viewRestaurantMenu(restaurantId) {

    selectedRestaurant = String(restaurantId);

    selectedCategory = "all";

    showSection("menu");

    populateRestaurantFilter();
}


async function toggleRestaurantStatus(restaurantId) {

    const restaurant = restaurants.find(item =>

        String(item.restaurant_id) === String(restaurantId)
    );

    if (!restaurant) return;

    const newStatus = restaurant.status === "Open"
        ? "Closed"
        : "Open";

    if (!confirm(`Change restaurant status to ${newStatus}?`)) {
        return;
    }

    try {

        await fetchData(
            `${API.restaurants}/${encodeURIComponent(restaurantId)}`,
            {
                method: "PATCH",

                body: JSON.stringify({
                    status: newStatus
                })
            }
        );

        showMessage("Restaurant status updated.");

        await loadRestaurants();

        await loadDashboard();

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 8. FOOD MENU MANAGEMENT
// =====================================================

async function loadMenu() {

    showLoading("menu-grid");

    try {

        menuItems = getRecords(
            await fetchData(API.menu)
        );

        filterMenu();

    } catch (error) {

        showEmpty("menu-grid", "Unable to load food menu.");

        handleError(error);
    }
}


function getFoodIcon(category) {

    category = String(category ?? "").toLowerCase();

    if (category.includes("burger")) return "🍔";

    if (category.includes("pizza")) return "🍕";

    if (category.includes("sandwich")) return "🥪";

    if (category.includes("drink")) return "🥤";

    if (category.includes("coffee")) return "☕";

    if (category.includes("dessert")) return "🍰";

    if (category.includes("chicken")) return "🍗";

    if (category.includes("salad")) return "🥗";

    if (category.includes("pasta")) return "🍝";

    if (category.includes("breakfast")) return "🍳";

    return "🍽️";
}


function isAvailable(value) {

    return [
        "available",
        "true",
        "yes",
        "1"
    ].includes(String(value).toLowerCase());
}


function renderMenu(data) {

    const container = document.getElementById("menu-grid");

    if (!container) return;

    if (data.length === 0) {

        container.innerHTML = "<p>No food items found.</p>";

        return;
    }

    container.innerHTML = data.map(item => `

        <div class="food-card">

            <div class="food-image">

                ${getFoodIcon(item.category_name)}

            </div>

            <div class="food-information">

                <span class="food-category">

                    ${escapeHTML(item.category_name)}

                </span>

                <h3 class="food-name">

                    ${escapeHTML(item.item_name)}

                </h3>

                <p class="restaurant-name">

                    ${escapeHTML(item.restaurant_name)}

                </p>

                <p class="food-description">

                    ${escapeHTML(item.description)}

                </p>

                <h3 class="food-price">

                    ${formatCurrency(item.price)}

                </h3>

                <span class="status-badge ${
                    isAvailable(item.availability)
                        ? "available"
                        : "unavailable"
                }">

                    ${
                        isAvailable(item.availability)
                            ? "Available"
                            : "Sold Out"
                    }

                </span>

                <div class="card-actions">

                    <button
                        class="secondary"
                        data-action="edit-food"
                        data-id="${escapeHTML(item.item_id)}">

                        Edit

                    </button>

                    <button
                        class="secondary"
                        data-action="food-availability"
                        data-id="${escapeHTML(item.item_id)}">

                        Change Availability

                    </button>

                    <button
                        class="danger"
                        data-action="delete-food"
                        data-id="${escapeHTML(item.item_id)}">

                        Delete

                    </button>

                </div>

            </div>

        </div>

    `).join("");
}


// =====================================================
// 9. FOOD SEARCH AND FILTERING
// =====================================================

function filterMenu() {

    const search = document.getElementById(
        "menu-search"
    )?.value.toLowerCase() || "";

    const filtered = menuItems.filter(item => {

        const matchesSearch = [

            item.item_name,
            item.description,
            item.restaurant_name,
            item.category_name

        ].some(value =>

            String(value ?? "")
                .toLowerCase()
                .includes(search)
        );

        const matchesRestaurant =

            selectedRestaurant === "all"

            ||

            String(item.restaurant_id) ===
            selectedRestaurant;

        const matchesCategory =

            selectedCategory === "all"

            ||

            String(item.category_id) ===
            selectedCategory;

        return matchesSearch
            && matchesRestaurant
            && matchesCategory;
    });

    renderMenu(filtered);
}


function filterRestaurant(value) {

    selectedRestaurant = String(value);

    filterMenu();
}


function filterCategory(value) {

    selectedCategory = String(value);

    filterMenu();
}


// =====================================================
// 10. ADD, EDIT AND DELETE FOOD
// =====================================================

async function addMenuItem(foodData) {

    try {

        await fetchData(API.menu, {

            method: "POST",

            body: JSON.stringify(foodData)
        });

        showMessage("Food item added successfully.");

        await loadMenu();

        await loadDashboard();

    } catch (error) {

        handleError(error);
    }
}


async function editMenuItem(itemId) {

    const item = menuItems.find(food =>

        String(food.item_id) === String(itemId)
    );

    if (!item) return;

    const name = prompt("Food name:", item.item_name);

    if (name === null) return;

    const description = prompt(
        "Food description:",
        item.description ?? ""
    );

    if (description === null) return;

    const price = prompt("Food price:", item.price);

    if (price === null) return;

    if (
        !name.trim() ||
        !price.trim() ||
        !Number.isFinite(Number(price)) ||
        Number(price) < 0
    ) {

        showMessage("Enter a valid name and price.", "error");

        return;
    }

    try {

        await fetchData(
            `${API.menu}/${encodeURIComponent(itemId)}`,
            {

                method: "PATCH",

                body: JSON.stringify({

                    item_name: name.trim(),

                    description: description,

                    price: Number(price)
                })
            }
        );

        showMessage("Food item updated.");

        await loadMenu();

    } catch (error) {

        handleError(error);
    }
}


async function deleteMenuItem(itemId) {

    if (!confirm("Are you sure you want to delete this food item?")) {
        return;
    }

    try {

        await fetchData(
            `${API.menu}/${encodeURIComponent(itemId)}`,
            {
                method: "DELETE"
            }
        );

        showMessage("Food item deleted.");

        await loadMenu();

        await loadDashboard();

    } catch (error) {

        handleError(error);
    }
}


async function toggleAvailability(itemId) {

    const item = menuItems.find(food =>

        String(food.item_id) === String(itemId)
    );

    if (!item) return;

    const newAvailability = !isAvailable(item.availability);

    try {

        await fetchData(
            `${API.menu}/${encodeURIComponent(itemId)}`,
            {

                method: "PATCH",

                body: JSON.stringify({

                    availability: newAvailability
                })
            }
        );

        showMessage("Food availability updated.");

        await loadMenu();

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 11. CATEGORY MANAGEMENT
// =====================================================

async function loadCategories() {

    try {

        categories = getRecords(
            await fetchData(API.categories)
        );

        const select = document.getElementById(
            "category-filter"
        );

        if (select) {

            select.innerHTML = `
                <option value="all">All Categories</option>
            `;

            categories.forEach(category => {

                const option = document.createElement("option");

                option.value = category.category_id;

                option.textContent = category.category_name;

                select.appendChild(option);
            });

            select.value = selectedCategory;
        }

        renderTable("categories-table", categories, [

            "category_id",

            "category_name",

            "description"
        ]);

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 12. GENERAL TABLE RENDERING
// =====================================================

function renderTable(tableId, data, columns) {

    const table = document.getElementById(tableId);

    if (!table) return;

    const tbody = table.querySelector("tbody") || table;

    if (data.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="${columns.length}">
                    No records found.
                </td>
            </tr>
        `;

        return;
    }

    tbody.innerHTML = data.map(record => `

        <tr>

            ${columns.map(column => `

                <td>

                    ${escapeHTML(record[column] ?? "—")}

                </td>

            `).join("")}

        </tr>

    `).join("");
}


// =====================================================
// 13. ORDER MANAGEMENT
// =====================================================

async function loadOrders() {

    try {

        orders = getRecords(
            await fetchData(API.orders)
        );

        renderOrders(orders);

    } catch (error) {

        handleError(error);
    }
}


function renderOrders(data) {

    const table = document.getElementById("orders-table");

    if (!table) return;

    const tbody = table.querySelector("tbody") || table;

    if (data.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="7">No orders found.</td>
            </tr>
        `;

        return;
    }

    tbody.innerHTML = data.map(order => `

        <tr>

            <td>#${escapeHTML(order.order_id)}</td>

            <td>${escapeHTML(order.customer_name)}</td>

            <td>${escapeHTML(order.restaurant_name)}</td>

            <td>${formatDate(order.order_date)}</td>

            <td>${formatCurrency(order.total_amount)}</td>

            <td>${escapeHTML(order.order_status)}</td>

            <td>

                <button
                    class="secondary"
                    data-action="update-order"
                    data-id="${escapeHTML(order.order_id)}">

                    Update Status

                </button>

            </td>

        </tr>

    `).join("");
}


function searchOrders() {

    const search = document.getElementById(
        "order-search"
    )?.value.toLowerCase() || "";

    const filtered = orders.filter(order =>

        [
            order.order_id,

            order.customer_name,

            order.restaurant_name,

            order.order_status

        ].some(value =>

            String(value ?? "")
                .toLowerCase()
                .includes(search)
        )
    );

    renderOrders(filtered);
}


async function updateOrderStatus(orderId) {

    const order = orders.find(item =>

        String(item.order_id) === String(orderId)
    );

    if (!order) return;

    const status = prompt(
        "Enter new order status:",
        order.order_status
    );

    if (!status || !status.trim()) return;

    try {

        await fetchData(
            `${API.orders}/${encodeURIComponent(orderId)}`,
            {

                method: "PATCH",

                body: JSON.stringify({

                    order_status: status.trim()
                })
            }
        );

        showMessage("Order status updated.");

        await loadOrders();

        await loadDashboard();

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 14. USER MANAGEMENT
// =====================================================

async function loadUsers() {

    try {

        users = getRecords(
            await fetchData(API.users)
        );

        roles = getRecords(
            await fetchData(API.roles)
        );

        renderUsers(users);

    } catch (error) {

        handleError(error);
    }
}


function renderUsers(data) {

    const table = document.getElementById("users-table");

    if (!table) return;

    const tbody = table.querySelector("tbody") || table;

    if (data.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="6">No users found.</td>
            </tr>
        `;

        return;
    }

    tbody.innerHTML = data.map(user => `

        <tr>

            <td>${escapeHTML(user.user_id)}</td>

            <td>${escapeHTML(user.full_name)}</td>

            <td>${escapeHTML(user.email)}</td>

            <td>${escapeHTML(user.phone)}</td>

            <td>${escapeHTML(user.role_name)}</td>

            <td>

                <select
                    data-action="change-role"
                    data-id="${escapeHTML(user.user_id)}">

                    ${roles.map(role => `

                        <option
                            value="${escapeHTML(role.role_id)}"

                            ${
                                String(role.role_id) ===
                                String(user.role_id)
                                    ? "selected"
                                    : ""
                            }>

                            ${escapeHTML(role.role_name)}

                        </option>

                    `).join("")}

                </select>

            </td>

        </tr>

    `).join("");
}


function searchUsers() {

    const search = document.getElementById(
        "user-search"
    )?.value.toLowerCase() || "";

    const filtered = users.filter(user =>

        [

            user.full_name,

            user.email,

            user.role_name

        ].some(value =>

            String(value ?? "")
                .toLowerCase()
                .includes(search)
        )
    );

    renderUsers(filtered);
}


// =====================================================
// 15. ROLE-BASED ACCESS CONTROL
// =====================================================

async function loadRoles() {

    try {

        roles = getRecords(
            await fetchData(API.roles)
        );

        renderTable("roles-table", roles, [

            "role_id",

            "role_name"
        ]);

    } catch (error) {

        handleError(error);
    }
}


async function changeUserRole(userId, roleId) {

    const role = roles.find(item =>

        String(item.role_id) === String(roleId)
    );

    if (!role) return;

    if (!confirm(`Change user role to ${role.role_name}?`)) {

        renderUsers(users);

        return;
    }

    try {

        await fetchData(
            `${API.users}/${encodeURIComponent(userId)}/role`,
            {

                method: "PATCH",

                body: JSON.stringify({

                    role_id: role.role_id
                })
            }
        );

        showMessage("User role updated.");

        await loadUsers();

        await loadDashboard();

    } catch (error) {

        renderUsers(users);

        handleError(error);
    }
}


// =====================================================
// 16. PAYMENTS
// =====================================================

async function loadPayments() {

    try {

        payments = getRecords(
            await fetchData(API.payments)
        );

        const formatted = payments.map(payment => ({

            ...payment,

            amount: formatCurrency(payment.amount),

            payment_date: formatDate(payment.payment_date)
        }));

        renderTable("payments-table", formatted, [

            "payment_id",

            "order_id",

            "amount",

            "payment_method",

            "payment_status",

            "payment_date"
        ]);

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 17. DELIVERIES
// =====================================================

async function loadDeliveries() {

    try {

        deliveries = getRecords(
            await fetchData(API.deliveries)
        );

        const formatted = deliveries.map(delivery => ({

            ...delivery,

            assigned_at: formatDate(delivery.assigned_at),

            delivered_at: formatDate(delivery.delivered_at)
        }));

        renderTable("deliveries-table", formatted, [

            "delivery_id",

            "order_id",

            "driver_name",

            "delivery_status",

            "assigned_at",

            "delivered_at"
        ]);

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 18. CUSTOMER REVIEWS
// =====================================================

async function loadReviews() {

    try {

        reviews = getRecords(
            await fetchData(API.reviews)
        );

        const formatted = reviews.map(review => ({

            ...review,

            review_date: formatDate(review.review_date)
        }));

        renderTable("reviews-table", formatted, [

            "review_id",

            "order_id",

            "customer_name",

            "restaurant_name",

            "rating",

            "review_comment",

            "review_date"
        ]);

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 19. CHART COLORS
// =====================================================

const chartColors = [

    "#22c55e",

    "#f59e0b",

    "#3b82f6",

    "#ef4444",

    "#8b5cf6",

    "#06b6d4",

    "#ec4899",

    "#64748b"
];


// =====================================================
// 20. GENERAL CHART FUNCTION
// =====================================================

function createChart(id, type, labels, values, title) {

    const canvas = document.getElementById(id);

    if (!canvas || typeof Chart === "undefined") {
        return;
    }

    if (charts[id]) {

        charts[id].destroy();
    }

    const numericValues = values.map(value => Number(value));

    if (numericValues.some(value => !Number.isFinite(value))) {

        showMessage("Invalid chart data.", "error");

        return;
    }

    const circularChart = [

        "pie",

        "doughnut"

    ].includes(type);

    charts[id] = new Chart(canvas, {

        type: type,

        data: {

            labels: labels,

            datasets: [{

                label: title,

                data: numericValues,

                backgroundColor: type === "line"
                    ? "rgba(34, 197, 94, 0.15)"
                    : labels.map((_, index) =>
                        chartColors[index % chartColors.length]
                    ),

                borderColor: "#22c55e",

                borderWidth: 2,

                tension: 0.3,

                fill: type === "line"
            }]
        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {

                    display: circularChart
                }
            },

            scales: circularChart ? {} : {

                y: {

                    beginAtZero: true
                }
            }
        }
    });
}


// =====================================================
// 21. DATABASE ANALYTICS AND VISUALIZATIONS
// =====================================================

async function loadAnalytics() {

    try {

        const data = await fetchData(API.analytics);


        // Daily Orders

        createChart(

            "orders-chart",

            "line",

            (data.daily_orders ?? [])
                .map(item => item.date),

            (data.daily_orders ?? [])
                .map(item => item.total_orders),

            "Daily Orders"
        );


        // Daily Revenue

        createChart(

            "revenue-chart",

            "line",

            (data.daily_revenue ?? [])
                .map(item => item.date),

            (data.daily_revenue ?? [])
                .map(item => item.revenue),

            "Daily Revenue"
        );


        // Best-Selling Food

        createChart(

            "food-chart",

            "bar",

            (data.best_selling_food ?? [])
                .map(item => item.item_name),

            (data.best_selling_food ?? [])
                .map(item => item.total_sold),

            "Best-Selling Food"
        );


        // Restaurant Performance

        createChart(

            "restaurants-chart",

            "bar",

            (data.restaurant_performance ?? [])
                .map(item => item.restaurant_name),

            (data.restaurant_performance ?? [])
                .map(item => item.total_orders),

            "Restaurant Performance"
        );


        // Order Status Distribution

        createChart(

            "status-chart",

            "doughnut",

            (data.order_status ?? [])
                .map(item => item.status),

            (data.order_status ?? [])
                .map(item => item.total),

            "Order Status"
        );


        // User Role Distribution

        createChart(

            "roles-chart",

            "pie",

            (data.user_roles ?? [])
                .map(item => item.role_name),

            (data.user_roles ?? [])
                .map(item => item.total_users),

            "User Roles"
        );


        // Category Popularity

        createChart(

            "categories-chart",

            "bar",

            (data.category_popularity ?? [])
                .map(item => item.category_name),

            (data.category_popularity ?? [])
                .map(item => item.total_sold),

            "Category Popularity"
        );


        // Restaurant Ratings

        createChart(

            "ratings-chart",

            "bar",

            (data.restaurant_ratings ?? [])
                .map(item => item.restaurant_name),

            (data.restaurant_ratings ?? [])
                .map(item => item.average_rating),

            "Restaurant Ratings"
        );

    } catch (error) {

        handleError(error);
    }
}


// =====================================================
// 22. REFRESH DASHBOARD
// =====================================================

async function refreshDashboard() {

    await Promise.all([

        loadDashboard(),

        loadRestaurants(),

        loadMenu(),

        loadCategories(),

        loadAnalytics()
    ]);

    showMessage("Refresh completed. Check for any loading errors.");
}


// =====================================================
// 23. BUTTON EVENT LISTENERS
// =====================================================

document.addEventListener("click", event => {

    const button = event.target.closest("[data-action]");

    if (!button || button.tagName === "SELECT") return;

    const id = button.dataset.id;

    switch (button.dataset.action) {

        case "view-menu":
            viewRestaurantMenu(id);
            break;

        case "restaurant-status":
            toggleRestaurantStatus(id);
            break;

        case "edit-food":
            editMenuItem(id);
            break;

        case "delete-food":
            deleteMenuItem(id);
            break;

        case "food-availability":
            toggleAvailability(id);
            break;

        case "update-order":
            updateOrderStatus(id);
            break;

        case "refresh":
            refreshDashboard();
            break;
    }
});


// =====================================================
// 24. FILTER AND ROLE EVENT LISTENERS
// =====================================================

document.addEventListener("change", event => {

    const element = event.target;

    if (element.id === "restaurant-filter") {

        filterRestaurant(element.value);
    }

    if (element.id === "category-filter") {

        filterCategory(element.value);
    }

    if (element.dataset.action === "change-role") {

        changeUserRole(

            element.dataset.id,

            element.value
        );
    }
});


// =====================================================
// 25. SEARCH EVENT LISTENERS
// =====================================================

document.addEventListener("input", event => {

    switch (event.target.id) {

        case "restaurant-search":
            searchRestaurants();
            break;

        case "menu-search":
            filterMenu();
            break;

        case "order-search":
            searchOrders();
            break;

        case "user-search":
            searchUsers();
            break;
    }
});


// =====================================================
// 26. ADD FOOD FORM
// =====================================================

document.addEventListener("submit", event => {

    if (event.target.id !== "add-food-form") return;

    event.preventDefault();

    const form = new FormData(event.target);

    const foodData = {

        restaurant_id: form.get("restaurant_id"),

        category_id: form.get("category_id"),

        item_name: form.get("item_name")?.trim(),

        description: form.get("description"),

        price: Number(form.get("price")),

        availability: true
    };

    if (

        !foodData.restaurant_id ||

        !foodData.category_id ||

        !foodData.item_name ||

        !form.get("price") ||

        !Number.isFinite(foodData.price) ||

        foodData.price < 0

    ) {

        showMessage("Enter valid food information.", "error");

        return;
    }

    addMenuItem(foodData);
});


// =====================================================
// 27. INITIALIZE ADMIN DASHBOARD
// =====================================================

document.addEventListener("DOMContentLoaded", async () => {

    document.querySelectorAll(".nav-link")
        .forEach(link => {

            link.addEventListener("click", event => {

                event.preventDefault();

                showSection(link.dataset.section);
            });
        });

    await Promise.all([

        loadDashboard(),

        loadRestaurants(),

        loadCategories(),

        loadMenu(),

        loadAnalytics()
    ]);

});


// =====================================================
// END OF ADMIN.JS
// =====================================================