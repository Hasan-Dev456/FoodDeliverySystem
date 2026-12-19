# Relational Model & Schema Specifications

**Course:** CMPE344 — Database Management Systems and Programming II  
**Project:** CampusBites — Food Delivery Management System  
**Target DBMS:** PostgreSQL 15+ (Supabase Cloud)  
**Normal Form:** Third Normal Form (3NF) / Boyce-Codd Normal Form (BCNF)

---

## 1. Relational Schema Definitions (10 Tables)

Primary Keys are underlined (`id`), Foreign Keys indicated below each relation.

### 1. `user_groups`
$$\text{user\_groups}(\underline{\text{id}}, \text{code}, \text{name}, \text{description}, \text{can\_access\_admin}, \text{can\_manage\_restaurants}, \text{can\_deliver}, \text{can\_order}, \text{created\_at})$$
- **PK:** `id`
- **Unique Candidate Key:** `code` (`'admin'`, `'owner'`, `'courier'`, `'customer'`, `'tech_staff'`, plus admin-created groups)

### 2. `users`
$$\text{users}(\underline{\text{id}}, \text{username}, \text{email}, \text{password\_hash}, \text{full\_name}, \text{phone}, \text{role}, \text{is\_active}, \text{last\_login}, \text{created\_at}, \text{updated\_at})$$
- **PK:** `id`
- **Unique Candidate Keys:** `username`, `email`
- **FK:** `role` $\rightarrow$ `user_groups(code)` `ON UPDATE CASCADE ON DELETE RESTRICT`

### 3. `addresses`
$$\text{addresses}(\underline{\text{id}}, \text{user\_id}, \text{title}, \text{street\_address}, \text{city}, \text{postal\_code}, \text{is\_default}, \text{created\_at})$$
- **PK:** `id`
- **FK:** `user_id` $\rightarrow$ `users(id)` `ON DELETE CASCADE`

### 4. `categories`
$$\text{categories}(\underline{\text{id}}, \text{name}, \text{icon}, \text{description}, \text{sort\_order}, \text{is\_active}, \text{created\_at})$$
- **PK:** `id`
- **Unique Candidate Key:** `name`

### 5. `restaurants`
$$\text{restaurants}(\underline{\text{id}}, \text{owner\_id}, \text{name}, \text{description}, \text{cuisine\_type}, \text{phone}, \text{email}, \text{address}, \text{image\_url}, \text{delivery\_eta\_mins}, \text{delivery\_fee}, \text{min\_order\_amount}, \text{rating}, \text{is\_active}, \text{created\_at})$$
- **PK:** `id`
- **FK:** `owner_id` $\rightarrow$ `users(id)` `ON DELETE RESTRICT`
- **Constraints:** `rating BETWEEN 1.00 AND 5.00`, `delivery_eta_mins > 0`, `delivery_fee >= 0`, `min_order_amount >= 0`

### 6. `menu_items`
$$\text{menu\_items}(\underline{\text{id}}, \text{restaurant\_id}, \text{title}, \text{description}, \text{category}, \text{price}, \text{calories}, \text{prep\_time\_mins}, \text{image\_url}, \text{is\_featured}, \text{is\_available}, \text{created\_at})$$
- **PK:** `id`
- **FK1:** `restaurant_id` $\rightarrow$ `restaurants(id)` `ON DELETE CASCADE`
- **FK2:** `category` $\rightarrow$ `categories(name)` `ON UPDATE CASCADE ON DELETE RESTRICT`
- **Constraints:** `price >= 0.00`, `calories >= 0`, `prep_time_mins > 0`

### 7. `orders`
$$\text{orders}(\underline{\text{id}}, \text{customer\_id}, \text{restaurant\_id}, \text{address\_id}, \text{subtotal\_amount}, \text{delivery\_fee}, \text{discount\_amount}, \text{total\_amount}, \text{status}, \text{payment\_method}, \text{payment\_status}, \text{special\_instructions}, \text{created\_at}, \text{updated\_at})$$
- **PK:** `id`
- **FK1:** `customer_id` $\rightarrow$ `users(id)` `ON DELETE RESTRICT`
- **FK2:** `restaurant_id` $\rightarrow$ `restaurants(id)` `ON DELETE RESTRICT`
- **FK3:** `address_id` $\rightarrow$ `addresses(id)` `ON DELETE RESTRICT`
- **Domain Constraints:**
  - `status IN ('pending', 'preparing', 'on_the_way', 'delivered', 'cancelled')`
  - `payment_method IN ('credit_card', 'cash_on_delivery', 'online_wallet', 'campus_card')`
  - `payment_status IN ('pending', 'paid', 'refunded')`

### 8. `order_items`
$$\text{order\_items}(\underline{\text{id}}, \text{order\_id}, \text{menu\_item\_id}, \text{quantity}, \text{unit\_price}, \text{subtotal})$$
- **PK:** `id`
- **FK1:** `order_id` $\rightarrow$ `orders(id)` `ON DELETE CASCADE`
- **FK2:** `menu_item_id` $\rightarrow$ `menu_items(id)` `ON DELETE RESTRICT`
- **Generated Column:** `subtotal = quantity * unit_price` (`STORED`)

### 9. `deliveries`
$$\text{deliveries}(\underline{\text{id}}, \text{order\_id}, \text{courier\_id}, \text{status}, \text{estimated\_delivery\_minutes}, \text{pickup\_time}, \text{delivery\_time}, \text{notes}, \text{created\_at})$$
- **PK:** `id`
- **FK1 (Unique):** `order_id` $\rightarrow$ `orders(id)` `ON DELETE CASCADE`
- **FK2:** `courier_id` $\rightarrow$ `users(id)` `ON DELETE SET NULL`
- **Domain Constraints:** `status IN ('assigned', 'picked_up', 'in_transit', 'delivered', 'failed')`

### 10. `reviews`
$$\text{reviews}(\underline{\text{id}}, \text{order\_id}, \text{customer\_id}, \text{restaurant\_id}, \text{rating}, \text{comment}, \text{created\_at})$$
- **PK:** `id`
- **FK1 (Unique):** `order_id` $\rightarrow$ `orders(id)` `ON DELETE CASCADE`
- **FK2:** `customer_id` $\rightarrow$ `users(id)` `ON DELETE CASCADE`
- **FK3:** `restaurant_id` $\rightarrow$ `restaurants(id)` `ON DELETE CASCADE`
- **Domain Constraints:** `rating BETWEEN 1 AND 5`

---

## 2. Database Views & PL/pgSQL Objects Summary

- **Views (3):** `vw_active_restaurant_menus`, `vw_detailed_order_history`, `vw_courier_active_deliveries`
- **Functions (3):** `fn_calculate_order_total`, `fn_get_restaurant_avg_rating`, `fn_get_customer_lifetime_stats`
- **Stored Procedures (3):** `sp_place_order`, `sp_complete_delivery`, `sp_apply_order_discount`
- **Triggers (4):** `trg_order_items_sync_total`, `trg_restaurants_owner_check`, `trg_reviews_update_rating`, `trg_orders_sync_delivery`
