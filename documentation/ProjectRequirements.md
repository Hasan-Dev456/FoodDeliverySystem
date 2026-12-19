# CMPE344 Requirements — Verification Status

All CMPE344 course requirements have been implemented and verified against the live Supabase PostgreSQL database:

- **≥ 6 Relational Tables:** **10 normalized tables** (`user_groups`, `users`, `addresses`, `categories`, `restaurants`, `menu_items`, `orders`, `order_items`, `deliveries`, `reviews`) deployed with Primary Keys, Foreign Keys, CHECK constraints, defaults, indexes, and RLS.
- **User Authentication & Role Groups:** Unified authentication directly against `public.users` + `public.user_groups` supporting `admin`, `owner`, `courier`, `customer`, `tech_staff`, and dynamic custom groups.
- **≥ 5 Functional GUI Screens managing ≥ 6 tables:** **7 distinct screens** (`/login/`, `/register/`, `/` Customer Storefront & Checkout, `/orders/` Live Tracking & Reviews, `/profile/` Profile & Address Book, `/portal/` Owner Kitchen & Courier Dispatch, `/admin/` Full-Control Admin Command Center) managing all 10 tables.
- **Full CRUD (INSERT, SELECT, UPDATE, DELETE):** Implemented across customer, staff, and administrator workflows (including Force Cascade Delete in Admin Dashboard).
- **5–7+ Statistical SQL Queries:** **8 statistical management SQL queries** (`queries/Queries.sql`) executed and displayed live on the client inside the Admin Dashboard SQL Lab.
- **≥ 5 PL/SQL (PL/pgSQL) Blocks:** **10 PL/pgSQL blocks** (3 Functions + 3 Stored Procedures + 4 Triggers) + **3 Views** deployed on Supabase and interactive from the Admin Dashboard.
- **ERD & Relational Model:** Updated in `documentation/ERD.drawio` and `documentation/RelationalModel.md`.
