# CampusBites — Food Delivery Management System (CMPE344)

Full-stack Django + Supabase PostgreSQL food delivery platform built for **CMPE344 — Database Management Systems and Programming II**.

## Quick Start

1. Activate the virtual environment and ensure `.env` contains your `DATABASE_URL`:
   ```powershell
   .\.venv\Scripts\Activate.ps1
   ```
2. (Optional, if setting up a fresh PostgreSQL instance) Deploy all tables, views, PL/pgSQL functions, procedures, triggers, and mock seed records:
   ```powershell
   python fds\manage.py setup_db --seed
   ```
3. Start the Django server:
   ```powershell
   python fds\manage.py runserver
   ```
4. Open `http://127.0.0.1:8000/` in your browser.

---

## Seeded Test Accounts (Password for all: `Test1234!`)

| Role Group | Username | Email | Landing Portal |
|---|---|---|---|
| **Admin** | `admin` | `admin@campusbites.edu` | `/admin/` (Full-Control Command Center) |
| **Admin** | `melike.admin` | `director@campusbites.edu` | `/admin/` |
| **Tech Staff** | `tech.omer` | `tech.omer@campusbites.edu` | `/admin/` |
| **Owner** | `mario` | `owner.mario@campusbites.edu` | `/portal/?tab=owner` (Mario Pizza & Bella Gelato) |
| **Owner** | `fatima` | `owner.fatima@campusbites.edu` | `/portal/?tab=owner` (Bosphorus Doner & Green Garden) |
| **Owner** | `kenji` | `owner.kenji@campusbites.edu` | `/portal/?tab=owner` (Tokyo Ramen & Sushi) |
| **Owner** | `layla` | `owner.layla@campusbites.edu` | `/portal/?tab=owner` (Campus Smash Burgers) |
| **Courier** | `alex.courier` | `courier.alex@campusbites.edu` | `/portal/?tab=courier` |
| **Courier** | `selim.courier` | `courier.selim@campusbites.edu` | `/portal/?tab=courier` |
| **Courier** | `deniz.courier` | `courier.deniz@campusbites.edu` | `/portal/?tab=courier` |
| **Customer** | `john` | `student.john@ciu.edu.tr` | `/` (Live Storefront & Checkout) |
| **Customer** | `sara` | `student.sara@ciu.edu.tr` | `/` |
| **Customer** | `ali` | `student.ali@ciu.edu.tr` | `/` |
| **Customer** | `ayse` | `student.ayse@ciu.edu.tr` | `/` |
| **Customer** | `emre` | `student.emre@ciu.edu.tr` | `/` |
| **Customer** | `zeynep` | `student.zeynep@ciu.edu.tr` | `/` |

---

## Database Deliverables (`queries/`)

- `DDL.sql` — 10 normalized 3NF/BCNF tables (`user_groups`, `users`, `addresses`, `categories`, `restaurants`, `menu_items`, `orders`, `order_items`, `deliveries`, `reviews`)
- `DML.sql` — Complete seed data with real PBKDF2-SHA256 password hashes
- `Queries.sql` — 8 statistical management SQL queries (JOINs, Subqueries, CTEs, `GROUP BY`, `HAVING`, `SUM`, `AVG`, `COUNT`)
- `Views.sql` — 3 database views (`vw_active_restaurant_menus`, `vw_detailed_order_history`, `vw_courier_active_deliveries`)
- `Functions.sql` — 3 PL/pgSQL user-defined functions (`fn_calculate_order_total`, `fn_get_restaurant_avg_rating`, `fn_get_customer_lifetime_stats`)
- `Procedures.sql` — 3 PL/pgSQL stored procedures (`sp_place_order`, `sp_complete_delivery`, `sp_apply_order_discount`)
- `Triggers.sql` — 4 PL/pgSQL triggers (`trg_order_items_sync_total`, `trg_restaurants_owner_check`, `trg_reviews_update_rating`, `trg_orders_sync_delivery`)
