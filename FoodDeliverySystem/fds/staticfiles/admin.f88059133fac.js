
// ==========================================
// 1. CONFIGURATION
// ==========================================

const DEMO_MODE = true;
const API = "/api/admin/";
const STORAGE_KEY = "campusbites_admin_v1";

const $ = id => document.getElementById(id);
const root = document.documentElement;

const sections = {
    dashboard: "Dashboard",
    restaurants: "Restaurants",
    menu: "Food Menu",
    categories: "Categories",
    orders: "Orders",
    users: "Users",
    roles: "Roles",
    payments: "Payments",
    deliveries: "Deliveries",
    reviews: "Reviews"
};

const stats = {
    total_users: "Total Users",
    total_restaurants: "Restaurants",
    total_orders: "Total Orders",
    total_revenue: "Total Revenue",
    total_customers: "Customers",
    total_menu_items: "Food Items",
    total_drivers: "Drivers",
    pending_orders: "Pending Orders"
};

const columns = {
    categories: ["category_id", "category_name", "description"],
    orders: ["order_id", "customer_name", "restaurant_name",
             "order_date", "total_amount", "order_status"],
    users: ["user_id", "full_name", "email", "phone", "role_name"],
    roles: ["role_id", "role_name"],
    payments: ["payment_id", "order_id", "amount",
               "payment_method", "payment_status"],
    deliveries: ["delivery_id", "order_id", "driver_name",
                 "delivery_status"],
    reviews: ["review_id", "order_id", "rating", "review_comment"]
};

const primaryKeys = {
    restaurants: "restaurant_id",
    menu: "item_id",
    categories: "category_id",
    users: "user_id",
    roles: "role_id",
    orders: "order_id",
    payments: "payment_id",
    deliveries: "delivery_id",
    reviews: "review_id"
};

let restaurants = [];
let categories = [];
let menu = [];
let records = {};
let charts = {};
let activeSection = "dashboard";
let editing = null;
let themeChanging = false;


// ==========================================
// 2. TEMPORARY SAMPLE DATABASE
// Remove this section after backend integration
// ==========================================

const sampleData = {

    restaurants: [
        {
            restaurant_id: 1,
            restaurant_name: "Campus Burger",
            cuisine_type: "Fast Food",
            address: "CIU Campus",
            phone: "05330000001",
            status: "Open",
            image_url: ""
        },
        {
            restaurant_id: 2,
            restaurant_name: "Pizza House",
            cuisine_type: "Italian",
            address: "CIU Campus",
            phone: "05330000002",
            status: "Open",
            image_url: ""
        },
        {
            restaurant_id: 3,
            restaurant_name: "Chicken Express",
            cuisine_type: "Chicken",
            address: "CIU Campus",
            phone: "05330000003",
            status: "Closed",
            image_url: ""
        }
    ],

    categories: [
        { category_id: 1, category_name: "Burgers", description: "Fresh burgers" },
        { category_id: 2, category_name: "Pizza", description: "Italian pizza" },
        { category_id: 3, category_name: "Chicken", description: "Chicken meals" },
        { category_id: 4, category_name: "Drinks", description: "Cold drinks" }
    ],

    menu: [
        {
            item_id: 1,
            restaurant_id: 1,
            category_id: 1,
            item_name: "Chicken Burger",
            description: "Chicken, lettuce and special sauce",
            price: 150,
            calories: 550,
            availability: true,
            image_url: ""
        },
        {
            item_id: 2,
            restaurant_id: 1,
            category_id: 1,
            item_name: "Beef Burger",
            description: "Grilled beef with cheese",
            price: 180,
            calories: 680,
            availability: true,
            image_url: ""
        },
        {
            item_id: 3,
            restaurant_id: 2,
            category_id: 2,
            item_name: "Margherita Pizza",
            description: "Mozzarella and tomato sauce",
            price: 220,
            calories: 780,
            availability: true,
            image_url: ""
        },
        {
            item_id: 4,
            restaurant_id: 3,
            category_id: 3,
            item_name: "Chicken Meal",
            description: "Chicken with fries",
            price: 250,
            calories: 850,
            availability: false,
            image_url: ""
        }
    ],

    roles: [
        { role_id: 1, role_name: "Admin" },
        { role_id: 2, role_name: "Customer" },
        { role_id: 3, role_name: "Manager" },
        { role_id: 4, role_name: "Driver" }
    ],

    users: [
        {
            user_id: 1,
            full_name: "Administrator",
            email: "admin@example.com",
            phone: "05330000001",
            role_id: 1
        },
        {
            user_id: 2,
            full_name: "Ahmed Ali",
            email: "ahmed@example.com",
            phone: "05330000002",
            role_id: 2
        },
        {
            user_id: 3,
            full_name: "Mohammed Hassan",
            email: "manager@example.com",
            phone: "05330000003",
            role_id: 3
        },
        {
            user_id: 4,
            full_name: "Omar Khaled",
            email: "driver@example.com",
            phone: "05330000004",
            role_id: 4
        }
    ],

    orders: [
        {
            order_id: 1,
            customer_name: "Ahmed Ali",
            restaurant_id: 1,
            restaurant_name: "Campus Burger",
            order_date: "2026-11-25",
            total_amount: 330,
            order_status: "Delivered"
        },
        {
            order_id: 2,
            customer_name: "Ahmed Ali",
            restaurant_id: 2,
            restaurant_name: "Pizza House",
            order_date: "2026-11-26",
            total_amount: 220,
            order_status: "Preparing"
        }
    ],

    payments: [
        {
            payment_id: 1,
            order_id: 1,
            amount: 330,
            payment_method: "Cash",
            payment_status: "Paid"
        }
    ],

    deliveries: [
        {
            delivery_id: 1,
            order_id: 1,
            driver_name: "Omar Khaled",
            delivery_status: "Delivered"
        }
    ],

    reviews: [
        {
            review_id: 1,
            order_id: 1,
            rating: 5,
            review_comment: "Excellent food"
        }
    ],

    order_details: [
        { order_id: 1, item_id: 1, quantity: 1 },
        { order_id: 1, item_id: 2, quantity: 1 },
        { order_id: 2, item_id: 3, quantity: 1 }
    ]
};


// ==========================================
// 3. LOCAL STORAGE
// ==========================================

function clone(data) {
    return JSON.parse(JSON.stringify(data));
}

function loadDemo() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) return JSON.parse(saved);
    } catch (error) {
        console.warn(error);
    }

    return clone(sampleData);
}

let database = DEMO_MODE ? loadDemo() : null;

function saveDemo() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(database));
}

async function resetDemo() {
    if (!confirm("Reset all temporary demo data?")) return;

    database = clone(sampleData);
    saveDemo();

    await showSection(activeSection);
    message("Demo data reset successfully.");
}


// ==========================================
// 4. HELPER FUNCTIONS
// ==========================================

function escapeHTML(value) {
    const characters = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    };

    return String(value ?? "—").replace(
        /[&<>"']/g,
        character => characters[character]
    );
}

function currency(value) {
    if (value == null || !Number.isFinite(Number(value))) {
        return "—";
    }

    return Number(value).toLocaleString("tr-TR", {
        style: "currency",
        currency: "TRY"
    });
}

function message(text) {
    $("message").textContent = text;
    $("message").hidden = !text;
}

function sameID(a, b) {
    return String(a) === String(b);
}

function list(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;

    throw new Error("Invalid server response.");
}

function isAvailable(value) {
    return ["true", "1", "yes", "available"]
        .includes(String(value).toLowerCase());
}

function matches(row, search) {
    return Object.values(row).some(value =>
        String(value ?? "")
            .toLowerCase()
            .includes(search.toLowerCase())
    );
}

function findRecord(rows, key, id) {
    return rows.find(row => sameID(row[key], id));
}

function nextID(rows, key) {
    return Math.max(0, ...rows.map(row => Number(row[key]) || 0)) + 1;
}

function imageHTML(url, name) {
    try {
        const parsed = new URL(url);

        if (!["http:", "https:"].includes(parsed.protocol)) {
            throw new Error("Invalid URL");
        }

        return `
            <img class="catalog-image"
                 src="${escapeHTML(parsed.href)}"
                 alt="${escapeHTML(name)}"
                 loading="lazy">
        `;
    } catch {
        return `<div class="catalog-image placeholder">No image</div>`;
    }
}

function action(name, id, label, style = "secondary") {
    return `
        <button class="${style}"
                data-action="${name}"
                data-id="${escapeHTML(id)}"
                type="button">
            ${label}
        </button>
    `;
}


// ==========================================
// 5. DASHBOARD STATISTICS
// ==========================================

function demoDashboard() {
    return {
        total_users: database.users.length,
        total_restaurants: database.restaurants.length,
        total_orders: database.orders.length,
        total_menu_items: database.menu.length,

        total_revenue: database.payments
            .filter(p => p.payment_status === "Paid")
            .reduce((sum, p) => sum + Number(p.amount), 0),

        total_customers: database.users
            .filter(u => Number(u.role_id) === 2).length,

        total_drivers: database.users
            .filter(u => Number(u.role_id) === 4).length,

        pending_orders: database.orders
            .filter(o => !["Delivered", "Cancelled"]
            .includes(o.order_status)).length
    };
}

function demoAnalytics() {
    const dates = [...new Set(
        database.orders.map(o => o.order_date)
    )].sort();

    const statuses = [...new Set(
        database.orders.map(o => o.order_status)
    )];

    return {

        daily_orders: dates.map(date => ({
            date,
            total_orders: database.orders
                .filter(o => o.order_date === date).length
        })),

        daily_revenue: dates.map(date => ({
            date,
            revenue: database.payments
                .filter(p =>
                    p.payment_status === "Paid" &&
                    database.orders.some(o =>
                        sameID(o.order_id, p.order_id) &&
                        o.order_date === date
                    )
                )
                .reduce((sum, p) => sum + Number(p.amount), 0)
        })),

        best_selling_food: database.menu.map(food => ({
            item_name: food.item_name,
            total_sold: database.order_details
                .filter(d => sameID(d.item_id, food.item_id))
                .reduce((sum, d) => sum + Number(d.quantity), 0)
        })).sort((a, b) => b.total_sold - a.total_sold),

        order_status: statuses.map(status => ({
            status,
            total: database.orders
                .filter(o => o.order_status === status).length
        }))
    };
}


// ==========================================
// 6. TEMPORARY CRUD OPERATIONS
// ==========================================

function demoRequest(path, method, body) {

    if (path === "dashboard") return demoDashboard();
    if (path === "analytics") return demoAnalytics();

    const [table, id] = path.split("/");
    const rows = database[table];
    const key = primaryKeys[table];

    if (!Array.isArray(rows) || !key) {
        throw new Error("Unknown table.");
    }

    // READ

    if (method === "GET") {

        if (table === "users") {
            return rows.map(user => ({
                ...user,
                role_name: findRecord(
                    database.roles, "role_id", user.role_id
                )?.role_name
            }));
        }

        if (table === "menu") {
            return rows.map(food => ({
                ...food,
                restaurant_name: findRecord(
                    database.restaurants,
                    "restaurant_id",
                    food.restaurant_id
                )?.restaurant_name,

                category_name: findRecord(
                    database.categories,
                    "category_id",
                    food.category_id
                )?.category_name
            }));
        }

        return clone(rows);
    }

    // CREATE

    if (method === "POST") {
        const newRow = {
            ...body,
            [key]: nextID(rows, key)
        };

        rows.push(newRow);
        saveDemo();

        return clone(newRow);
    }

    const row = findRecord(rows, key, id);

    if (!row) throw new Error("Record not found.");

    // UPDATE

    if (method === "PATCH") {
        Object.assign(row, body);

        if (table === "restaurants") {
            database.orders.forEach(order => {
                if (sameID(order.restaurant_id, id)) {
                    order.restaurant_name = row.restaurant_name;
                }
            });
        }

        saveDemo();
        return clone(row);
    }

    // DELETE

    if (method === "DELETE") {

        if (table === "restaurants") {
            const hasFood = database.menu.some(
                food => sameID(food.restaurant_id, id)
            );

            const hasOrders = database.orders.some(
                order => sameID(order.restaurant_id, id)
            );

            if (hasFood || hasOrders) {
                throw new Error(
                    "Cannot delete a restaurant with food items or orders."
                );
            }
        }

        if (table === "menu") {
            const hasOrders = database.order_details.some(
                detail => sameID(detail.item_id, id)
            );

            if (hasOrders) {
                throw new Error(
                    "Food belongs to an existing order. Change its availability instead."
                );
            }
        }

        rows.splice(rows.indexOf(row), 1);
        saveDemo();

        return null;
    }

    throw new Error("Unsupported operation.");
}


// ==========================================
// 7. FLASK API CONNECTION
// Used when DEMO_MODE becomes false
// ==========================================

async function request(path, method = "GET", body) {

    if (DEMO_MODE) {
        return demoRequest(path, method, body);
    }

    const headers = {
        Accept: "application/json"
    };

    const csrf = document.querySelector(
        '[name="csrfmiddlewaretoken"]'
    )?.value;

    if (csrf) headers["X-CSRFToken"] = csrf;

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(API + path, {
        method,
        headers,
        credentials: "same-origin",
        body: body === undefined
            ? undefined
            : JSON.stringify(body)
    });

    if (response.status === 401) {
        location.href = "/";
        throw new Error("Please sign in.");
    }

    if (response.status === 403) {
        throw new Error("Administrator access required.");
    }

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    return response.status === 204
        ? null
        : response.json();
}


// ==========================================
// 8. CREATE NAVIGATION AND TABLES
// ==========================================

function createLayout() {

    $("navigation").innerHTML = Object.entries(sections)
        .map(([id, name]) => `
            <button class="nav-link" data-section="${id}">
                ${name}
            </button>
        `).join("");

    $("stats").innerHTML = Object.entries(stats)
        .map(([id, name]) => `
            <div class="card stat-card">
                <p>${name}</p>
                <h2 id="${id}">—</h2>
            </div>
        `).join("");

    $("table-sections").innerHTML = Object.entries(columns)
        .map(([id, fields]) => `
            <section id="${id}-section"
                     class="admin-section" hidden>

                <h1>${sections[id]}</h1>

                <input type="search"
                       id="${id}-search"
                       placeholder="Search ${id}..."
                       aria-label="Search ${id}">

                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                ${fields.map(field =>
                                    `<th>${field.replaceAll("_", " ")
                                        .replace(/\b\w/g, c => c.toUpperCase())}</th>`
                                ).join("")}

                                ${["users", "orders"].includes(id)
                                    ? "<th>Action</th>" : ""}
                            </tr>
                        </thead>

                        <tbody id="${id}-rows"></tbody>
                    </table>
                </div>
            </section>
        `).join("");
}

async function showSection(id) {

    activeSection = id;
    message("");

    document.querySelectorAll(".admin-section")
        .forEach(section => {
            section.hidden = section.id !== `${id}-section`;
        });

    document.querySelectorAll(".nav-link")
        .forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.section === id
            );
        });

    try {
        switch (id) {
            case "dashboard":
                await Promise.all([loadDashboard(), loadAnalytics()]);
                break;

            case "restaurants":
                await loadRestaurants();
                break;

            case "menu":
                await loadMenu();
                break;

            default:
                await loadTable(id);
        }
    } catch (error) {
        if (activeSection === id) message(error.message);
    }
}

async function loadDashboard() {
    const data = await request("dashboard");

    Object.keys(stats).forEach(id => {
        $(id).textContent = id === "total_revenue"
            ? currency(data[id])
            : data[id] ?? "—";
    });
}


// ==========================================
// 9. RESTAURANT MANAGEMENT
// ==========================================

async function loadRestaurants() {
    $("restaurants-grid").textContent = "Loading...";
    restaurants = list(await request("restaurants"));
    renderRestaurants();
}

function renderRestaurants() {

    const search = $("restaurant-search").value;
    const filtered = restaurants.filter(r => matches(r, search));

    $("restaurants-grid").innerHTML = filtered.map(r => `
        <article class="card restaurant-card">

            ${imageHTML(r.image_url, r.restaurant_name)}

            <h3>${escapeHTML(r.restaurant_name)}</h3>

            <p>${escapeHTML(r.cuisine_type)}</p>
            <p>Address: ${escapeHTML(r.address)}</p>
            <p>Phone: ${escapeHTML(r.phone)}</p>

            <span class="${r.status === "Open"
                ? "available" : "unavailable"}">
                ${escapeHTML(r.status)}
            </span>

            <div class="card-actions">
                ${action("view-menu", r.restaurant_id, "View Menu", "primary")}
                ${action("edit-restaurant", r.restaurant_id, "Edit")}
                ${action("restaurant-status", r.restaurant_id, "Change Status")}
                ${action("delete-restaurant", r.restaurant_id, "Delete", "danger")}
            </div>

        </article>
    `).join("") || "No restaurants found.";
}


// ==========================================
// 10. FOOD MENU MANAGEMENT
// ==========================================

function fillSelect(id, rows, key, label, all) {

    const select = $(id);
    const previous = select.value;

    select.replaceChildren(
        new Option(all, "all"),
        ...rows.map(row => new Option(row[label], row[key]))
    );

    if ([...select.options].some(o => o.value === previous)) {
        select.value = previous;
    }
}

async function loadMenu() {

    $("menu-grid").textContent = "Loading...";

    [restaurants, categories, menu] = (
        await Promise.all([
            request("restaurants"),
            request("categories"),
            request("menu")
        ])
    ).map(list);

    fillSelect(
        "restaurant-filter",
        restaurants,
        "restaurant_id",
        "restaurant_name",
        "All Restaurants"
    );

    fillSelect(
        "category-filter",
        categories,
        "category_id",
        "category_name",
        "All Categories"
    );

    renderMenu();
}

function renderMenu() {

    const restaurant = $("restaurant-filter").value;
    const category = $("category-filter").value;
    const search = $("menu-search").value;

    const filtered = menu.filter(food =>
        (restaurant === "all" ||
            sameID(food.restaurant_id, restaurant)) &&

        (category === "all" ||
            sameID(food.category_id, category)) &&

        matches(food, search)
    );

    $("menu-grid").innerHTML = filtered.map(food => {

        const available = isAvailable(food.availability);

        return `
            <article class="card food-card">

                ${imageHTML(food.image_url, food.item_name)}

                <span class="food-category">
                    ${escapeHTML(food.category_name)}
                </span>

                <h3>${escapeHTML(food.item_name)}</h3>

                <p>${escapeHTML(food.restaurant_name)}</p>
                <p>${escapeHTML(food.description)}</p>
                <p>Calories: ${escapeHTML(food.calories)} kcal</p>

                <div class="food-price">
                    ${currency(food.price)}
                </div>

                <span class="${available ? "available" : "unavailable"}">
                    ${available ? "Available" : "Unavailable"}
                </span>

                <div class="card-actions">
                    ${action("edit-food", food.item_id, "Edit")}
                    ${action("food-status", food.item_id, "Availability")}
                    ${action("delete-food", food.item_id, "Delete", "danger")}
                </div>

            </article>
        `;

    }).join("") || "No food items found.";
}


// ==========================================
// 11. ADD AND EDIT FORMS
// ==========================================

function field(label, name, value = "", type = "text",
               required = true, attributes = "") {

    return `
        <label>
            ${label}
            <input name="${name}"
                   type="${type}"
                   value="${escapeHTML(value)}"
                   ${required ? "required" : ""}
                   ${attributes}>
        </label>
    `;
}

function choiceField(label, name, choices, selected) {

    return `
        <label>
            ${label}
            <select name="${name}" required>
                ${Object.entries(choices).map(([value, text]) => `
                    <option value="${escapeHTML(value)}"
                        ${sameID(value, selected) ? "selected" : ""}>
                        ${escapeHTML(text)}
                    </option>
                `).join("")}
            </select>
        </label>
    `;
}

function selectField(label, name, rows, key, display, selected) {

    const choices = Object.fromEntries(
        rows.map(row => [row[key], row[display]])
    );

    return choiceField(label, name, choices, selected);
}

function openEditor(title, fields) {
    $("editor-title").textContent = title;
    $("editor-fields").innerHTML = fields;
    $("editor-error").textContent = "";
    $("catalog-editor").showModal();
}

function openRestaurantEditor(restaurant = null) {

    const r = restaurant ?? {};

    editing = {
        table: "restaurants",
        id: r.restaurant_id ?? null
    };

    openEditor(
        restaurant ? "Edit Restaurant" : "Add Restaurant",
        `
            ${field("Restaurant Name", "restaurant_name", r.restaurant_name)}
            ${field("Cuisine Type", "cuisine_type", r.cuisine_type)}
            ${field("Address", "address", r.address)}
            ${field("Phone", "phone", r.phone, "tel")}
            ${field("Image URL", "image_url", r.image_url, "url", false)}

            ${choiceField("Status", "status", {
                Open: "Open",
                Closed: "Closed"
            }, r.status ?? "Open")}
        `
    );
}

async function openFoodEditor(food = null) {

    [restaurants, categories] = (
        await Promise.all([
            request("restaurants"),
            request("categories")
        ])
    ).map(list);

    if (!restaurants.length || !categories.length) {
        throw new Error("A restaurant and category must exist first.");
    }

    const f = food ?? {};

    editing = {
        table: "menu",
        id: f.item_id ?? null
    };

    openEditor(
        food ? "Edit Food Item" : "Add Food Item",
        `
            ${field("Food Name", "item_name", f.item_name)}

            ${selectField(
                "Restaurant", "restaurant_id",
                restaurants, "restaurant_id",
                "restaurant_name", f.restaurant_id
            )}

            ${selectField(
                "Category", "category_id",
                categories, "category_id",
                "category_name", f.category_id
            )}

            <label>
                Description
                <textarea name="description" rows="3">${escapeHTML(f.description ?? "")}</textarea>
            </label>

            ${field(
                "Price (TRY)", "price", f.price,
                "number", true, 'min="0" step="0.01"'
            )}

            ${field(
                "Calories (kcal)", "calories", f.calories,
                "number", true, 'min="0" step="1"'
            )}

            ${field("Image URL", "image_url", f.image_url, "url", false)}

            ${choiceField(
                "Availability",
                "availability",
                { true: "Available", false: "Unavailable" },
                !food || isAvailable(f.availability)
            )}
        `
    );
}


// ==========================================
// 12. SAVE FORM CHANGES
// ==========================================

async function saveEditor(event) {

    event.preventDefault();

    if (!editing) return;

    const data = Object.fromEntries(new FormData(event.target));
    const button = $("save-editor");

    button.disabled = true;
    $("editor-error").textContent = "";

    try {

        const name = data.item_name ?? data.restaurant_name;

        if (!name?.trim()) {
            throw new Error("Please enter a valid name.");
        }

        if (data.image_url) {
            const url = new URL(data.image_url);

            if (!["http:", "https:"].includes(url.protocol)) {
                throw new Error("Invalid image URL.");
            }
        }

        if (editing.table === "menu") {

            data.item_name = data.item_name.trim();
            data.price = Number(data.price);
            data.calories = Number(data.calories);
            data.restaurant_id = Number(data.restaurant_id);
            data.category_id = Number(data.category_id);
            data.availability = data.availability === "true";

            if (!Number.isFinite(data.price) ||
                data.price < 0 ||
                !Number.isInteger(data.calories) ||
                data.calories < 0) {
                throw new Error("Invalid price or calories.");
            }

        } else {
            data.restaurant_name = data.restaurant_name.trim();
        }

        const isNew = editing.id === null;

        const path = isNew
            ? editing.table
            : `${editing.table}/${encodeURIComponent(editing.id)}`;

        await request(path, isNew ? "POST" : "PATCH", data);

        $("catalog-editor").close();

        await showSection(activeSection);

        message("Record saved successfully.");

    } catch (error) {

        $("editor-error").textContent = error.message;

    } finally {

        button.disabled = false;

    }
}


// ==========================================
// 13. DATABASE TABLES
// ==========================================

async function loadTable(id) {

    records[id] = list(await request(id));

    if (id === "users") {
        records.roles = list(await request("roles"));
    }

    renderTable(id);
}

function renderTable(id) {

    const fields = columns[id];
    const search = $(`${id}-search`).value;
    const hasActions = ["users", "orders"].includes(id);

    const rows = (records[id] ?? [])
        .filter(row => matches(row, search));

    $(`${id}-rows`).innerHTML = rows.map(row => {

        let cells = fields.map(field => {

            const value = ["amount", "total_amount"].includes(field)
                ? currency(row[field])
                : row[field];

            return `<td>${escapeHTML(value)}</td>`;

        }).join("");

        if (id === "orders") {
            cells += `
                <td>
                    ${action("order-status", row.order_id, "Update")}
                </td>
            `;
        }

        if (id === "users") {
            cells += `
                <td>
                    <select data-user="${escapeHTML(row.user_id)}"
                            aria-label="Change user role">

                        ${records.roles.map(role => `
                            <option value="${escapeHTML(role.role_id)}"
                                ${sameID(role.role_id, row.role_id)
                                    ? "selected" : ""}>
                                ${escapeHTML(role.role_name)}
                            </option>
                        `).join("")}

                    </select>
                </td>
            `;
        }

        return `<tr>${cells}</tr>`;

    }).join("") || `
        <tr>
            <td colspan="${fields.length + Number(hasActions)}">
                No records found.
            </td>
        </tr>
    `;
}


// ==========================================
// 14. DASHBOARD CHARTS
// ==========================================

function chartColors() {

    const style = getComputedStyle(root);

    return {
        text: style.getPropertyValue("--text").trim(),
        border: style.getPropertyValue("--border").trim(),
        accent: style.getPropertyValue("--accent").trim()
    };
}

function createChart(id, type, rows, labelKey, valueKey, title) {

    charts[id]?.destroy();

    const colors = chartColors();
    const circular = type === "doughnut";

    charts[id] = new Chart($(id), {

        type,

        data: {
            labels: rows.map(row => row[labelKey]),

            datasets: [{
                label: title,
                data: rows.map(row => Number(row[valueKey])),

                backgroundColor: circular
                    ? ["#800020", "#b34d6b", "#e18aa5",
                       "#e5b7c6", "#542031"]
                    : type === "line"
                        ? colors.accent + "26"
                        : colors.accent,

                borderColor: colors.accent,
                borderWidth: 2,
                tension: 0.3,
                fill: type === "line"
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,

            plugins: {
                legend: {
                    display: circular,
                    labels: { color: colors.text }
                }
            },

            scales: circular ? {} : {
                x: {
                    ticks: { color: colors.text },
                    grid: { color: colors.border }
                },

                y: {
                    beginAtZero: true,
                    ticks: { color: colors.text },
                    grid: { color: colors.border }
                }
            }
        }
    });
}

async function loadAnalytics() {

    $("chart-message").textContent = "Loading charts...";

    try {

        if (typeof Chart === "undefined") {
            throw new Error("Chart library could not load.");
        }

        const data = await request("analytics");

        if (activeSection !== "dashboard") return;

        const definitions = [
            ["orders-chart", "line", "daily_orders",
                "date", "total_orders", "Daily Orders"],

            ["revenue-chart", "line", "daily_revenue",
                "date", "revenue", "Daily Revenue"],

            ["food-chart", "bar", "best_selling_food",
                "item_name", "total_sold", "Food Items Sold"],

            ["status-chart", "doughnut", "order_status",
                "status", "total", "Order Status"]
        ];

        definitions.forEach(([id, type, key, label, value, title]) => {
            createChart(id, type, data[key], label, value, title);
        });

        $("chart-message").textContent = "";

    } catch (error) {

        $("chart-message").textContent = error.message;

    }
}

function updateChartTheme() {

    const colors = chartColors();

    Object.values(charts).forEach(chart => {

        chart.options.plugins.legend.labels.color = colors.text;

        if (chart.config.type !== "doughnut") {

            ["x", "y"].forEach(axis => {
                chart.options.scales[axis].ticks.color = colors.text;
                chart.options.scales[axis].grid.color = colors.border;
            });

            chart.data.datasets[0].borderColor = colors.accent;

            chart.data.datasets[0].backgroundColor =
                chart.config.type === "line"
                    ? colors.accent + "26"
                    : colors.accent;
        }

        chart.update("none");
    });
}


// ==========================================
// 15. DARK AND LIGHT MODE
// ==========================================

function applyTheme(theme) {

    root.dataset.theme = theme;

    $("theme-toggle").setAttribute(
        "aria-pressed",
        String(theme === "dark")
    );

    try {
        localStorage.setItem("theme", theme);
    } catch {}

    updateChartTheme();
}

async function changeTheme() {

    if (themeChanging) return;

    const next = root.dataset.theme === "dark"
        ? "light" : "dark";

    if (!document.startViewTransition ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) {

        applyTheme(next);
        return;
    }

    const rect = $("theme-toggle").getBoundingClientRect();

    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    const radius = Math.hypot(
        Math.max(x, innerWidth - x),
        Math.max(y, innerHeight - y)
    ) + 2;

    themeChanging = true;

    try {

        const transition = document.startViewTransition(() => {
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
                duration: 650,
                easing: "cubic-bezier(0.4,0,0.2,1)",
                fill: "forwards",
                pseudoElement: "::view-transition-new(root)"
            }
        );

        await transition.finished;

    } catch {

        applyTheme(next);

    } finally {

        themeChanging = false;

    }
}


// ==========================================
// 16. ADMIN BUTTON ACTIONS
// ==========================================

async function handleAction(button) {

    const name = button.dataset.action;
    const id = button.dataset.id;
    const key = encodeURIComponent(id);

    const restaurant = findRecord(
        restaurants, "restaurant_id", id
    );

    const food = findRecord(
        menu, "item_id", id
    );

    button.disabled = true;

    try {

        switch (name) {

            case "view-menu":

                await showSection("menu");

                $("restaurant-filter").value = id;
                $("category-filter").value = "all";
                $("menu-search").value = "";

                renderMenu();
                return;


            case "edit-restaurant":

                if (restaurant) openRestaurantEditor(restaurant);
                return;


            case "restaurant-status":

                if (!restaurant) return;

                await request(`restaurants/${key}`, "PATCH", {
                    status: restaurant.status === "Open"
                        ? "Closed" : "Open"
                });

                break;


            case "delete-restaurant":

                if (!confirm("Delete this restaurant?")) return;

                await request(`restaurants/${key}`, "DELETE");
                break;


            case "edit-food":

                if (food) await openFoodEditor(food);
                return;


            case "food-status":

                if (!food) return;

                await request(`menu/${key}`, "PATCH", {
                    availability: !isAvailable(food.availability)
                });

                break;


            case "delete-food":

                if (!confirm("Delete this food item?")) return;

                await request(`menu/${key}`, "DELETE");
                break;


            case "order-status":

                const order = findRecord(
                    records.orders ?? [], "order_id", id
                );

                if (!order) return;

                const validStatuses = [
                    "Pending",
                    "Preparing",
                    "Ready",
                    "Out for Delivery",
                    "Delivered",
                    "Cancelled"
                ];

                const status = prompt(
                    "Enter new status:\n" + validStatuses.join(", "),
                    order.order_status
                );

                if (status === null) return;

                if (!validStatuses.includes(status.trim())) {
                    throw new Error("Invalid order status.");
                }

                await request(`orders/${key}`, "PATCH", {
                    order_status: status.trim()
                });

                break;

            default:
                return;
        }

        await showSection(activeSection);
        message("Record updated successfully.");

    } catch (error) {

        message(error.message);

    } finally {

        button.disabled = false;

    }
}


// ==========================================
// 17. USER ROLE MANAGEMENT
// ==========================================

async function changeUserRole(select) {

    if (!confirm("Change this user's role?")) {
        renderTable("users");
        return;
    }

    select.disabled = true;

    try {

        const id = encodeURIComponent(select.dataset.user);

        await request(`users/${id}/role`, "PATCH", {
            role_id: Number(select.value)
        });

        await loadTable("users");

        message("User role updated successfully.");

    } catch (error) {

        message(error.message);
        renderTable("users");

    } finally {

        select.disabled = false;

    }
}


// ==========================================
// 18. EVENT LISTENERS
// ==========================================

function initializeEvents() {

    document.addEventListener("click", async event => {

        const button = event.target.closest("button");

        if (!button || button.disabled) return;

        if (button.dataset.section) {
            await showSection(button.dataset.section);
        }

        else if (button.dataset.action) {
            await handleAction(button);
        }
    });

    document.addEventListener("change", event => {

        if (event.target.matches("select[data-user]")) {
            changeUserRole(event.target);
        }
    });

    // Search and filters

    $("restaurant-search").addEventListener(
        "input", renderRestaurants
    );

    $("menu-search").addEventListener(
        "input", renderMenu
    );

    $("restaurant-filter").addEventListener(
        "change", renderMenu
    );

    $("category-filter").addEventListener(
        "change", renderMenu
    );

    Object.keys(columns).forEach(id => {

        $(`${id}-search`).addEventListener(
            "input", () => renderTable(id)
        );
    });

    // Add and edit forms

    $("add-restaurant").addEventListener("click", () => {
        openRestaurantEditor();
    });

    $("add-food").addEventListener("click", async () => {
        try {
            await openFoodEditor();
        } catch (error) {
            message(error.message);
        }
    });

    $("catalog-form").addEventListener(
        "submit", saveEditor
    );

    $("cancel-editor").addEventListener("click", () => {
        $("catalog-editor").close();
    });

    $("theme-toggle").addEventListener(
        "click", changeTheme
    );

    // Temporary logout for demo mode

    if (DEMO_MODE) {

        $("reset-demo").addEventListener("click", resetDemo);

        const logoutForm = document.querySelector(
            'form[action="/logout/"]'
        );

        logoutForm?.addEventListener("submit", event => {

            event.preventDefault();
            location.href = "./login.html";

        });
    }
}


// ==========================================
// 19. START THE ADMIN DASHBOARD
// ==========================================

function initialize() {

    createLayout();
    initializeEvents();

    let savedTheme = "light";

    try {
        savedTheme = localStorage.getItem("theme") || "light";
    } catch {}

    applyTheme(savedTheme === "dark" ? "dark" : "light");

    $("demo-notice").hidden = !DEMO_MODE;

    if (DEMO_MODE) {
        document.querySelector(
            "#dashboard-section h1"
        ).textContent = "Welcome, Admin!";
    }

    showSection("dashboard");
}

initialize();
