# Relational Model & Schema Specifications

**Course:** CMPE344 — Database Management Systems and Programming II  
**Project:** Food Delivery Management System  
**Target DBMS:** PostgreSQL 15+ (Supabase)  
**Formal Normal Form:** Third Normal Form (3NF) / Boyce-Codd Normal Form (BCNF)

---

## 1. Relational Schema Definitions

Primary Keys are denoted with `[PK]`, Foreign Keys with `[FK -> table(attribute)]`.

### 1. `users`
Represents system actors across all roles (Customers, Restaurant Owners, Couriers, Administrators).
$$\text{users}(\underline{\text{id}}, \text{email}, \text{password\_hash}, \text{full\_name}, \text{phone}, \text{role}, \text{is\_active}, \text{created\_at}, \text{updated\_at})$$
- **PK:** `id`
- **Unique Candidate Key:** `email`
- **Domain Constraints:** `role IN ('customer', 'owner', 'courier', 'admin')`

### 2. `addresses`
Delivery locations owned by users (1:N relationship with `users`).
$$\text{addresses}(\underline{\text{id}}, \text{user\_id}, \text{title}, \text{street\_address}, \text{city}, \text{postal\_code}, \text{is\_default}, \text{created\_at})$$
- **PK:** `id`
- **FK:** `user_id` $\rightarrow$ `users(id)` `ON DELETE CASCADE`

### 3. `restaurants`
Food service businesses registered on the platform, managed by a user with role `owner`.
$$\text{restaurants}(\underline{\text{id}}, \text{owner\_id}, \text{name}, \text{description}, \text{cuisine\_type}, \text{phone}, \text{email}, \text{address}, \text{rating}, \text{is\_active}, \text{created\_at})$$
- **PK:** `id`
- **FK:** `owner_id` $\rightarrow$ `users(id)` `ON DELETE RESTRICT`
- **Domain Constraints:** `rating >= 1.00 AND rating <= 5.00`

### 4. `menu_items`
Dishes and drinks offered by restaurants (1:N relationship with `restaurants`).
$$\text{menu\_items}(\underline{\text{id}}, \text{restaurant\_id}, \text{title}, \text{description}, \text{category}, \text{price}, \text{is\_available}, \text{created\_at})$$
- **PK:** `id`
- **FK:** `restaurant_id` $\rightarrow$ `restaurants(id)` `ON DELETE CASCADE`
- **Domain Constraints:** `price >= 0.00`

### 5. `orders`
High-level order header placed by a customer to a single restaurant.
$$\text{orders}(\underline{\text{id}}, \text{customer\_id}, \text{restaurant\_id}, \text{address\_id}, \text{total\_amount}, \text{status}, \text{payment\_method}, \text{payment\_status}, \text{special\_instructions}, \text{created\_at}, \text{updated\_at})$$
- **PK:** `id`
- **FK1:** `customer_id` $\rightarrow$ `users(id)` `ON DELETE RESTRICT`
- **FK2:** `restaurant_id` $\rightarrow$ `restaurants(id)` `ON DELETE RESTRICT`
- **FK3:** `address_id` $\rightarrow$ `addresses(id)` `ON DELETE RESTRICT`
- **Domain Constraints:** 
  - `status IN ('pending', 'preparing', 'on_the_way', 'delivered', 'cancelled')`
  - `payment_method IN ('credit_card', 'cash_on_delivery', 'online_wallet')`
  - `total_amount >= 0.00`

### 6. `order_items`
Bridge / line-item relation resolving the Many-to-Many (M:N) relationship between `orders` and `menu_items`.
$$\text{order\_items}(\underline{\text{id}}, \text{order\_id}, \text{menu\_item\_id}, \text{quantity}, \text{unit\_price}, \text{subtotal})$$
- **PK:** `id`
- **FK1:** `order_id` $\rightarrow$ `orders(id)` `ON DELETE CASCADE`
- **FK2:** `menu_item_id` $\rightarrow$ `menu_items(id)` `ON DELETE RESTRICT`
- **Domain Constraints:** `quantity > 0`, `unit_price >= 0.00`
- **Derived / Generated Column:** $\text{subtotal} = \text{quantity} \times \text{unit\_price}$

### 7. `deliveries`
Fulfillment and courier tracking entity (1:1 with `orders`).
$$\text{deliveries}(\underline{\text{id}}, \text{order\_id}, \text{courier\_id}, \text{status}, \text{estimated\_delivery\_minutes}, \text{pickup\_time}, \text{delivery\_time}, \text{notes}, \text{created\_at})$$
- **PK:** `id`
- **FK1 (Unique):** `order_id` $\rightarrow$ `orders(id)` `ON DELETE CASCADE`
- **FK2:** `courier_id` $\rightarrow$ `users(id)` `ON DELETE SET NULL`
- **Domain Constraints:** `status IN ('assigned', 'picked_up', 'in_transit', 'delivered', 'failed')`

### 8. `reviews`
Customer ratings and commentary on completed orders (1:1 with `orders`).
$$\text{reviews}(\underline{\text{id}}, \text{order\_id}, \text{customer\_id}, \text{restaurant\_id}, \text{rating}, \text{comment}, \text{created\_at})$$
- **PK:** `id`
- **FK1 (Unique):** `order_id` $\rightarrow$ `orders(id)` `ON DELETE CASCADE`
- **FK2:** `customer_id` $\rightarrow$ `users(id)` `ON DELETE CASCADE`
- **FK3:** `restaurant_id` $\rightarrow$ `restaurants(id)` `ON DELETE CASCADE`
- **Domain Constraints:** `rating >= 1 AND rating <= 5`

---

## 2. Cardinalities & Multiplicities Summary

| Relation A | Cardinality | Relation B | Verb Phrase |
|---|---|---|---|
| `users` (customer) | $1 : N$ | `orders` | Customer places orders |
| `users` (owner) | $1 : N$ | `restaurants` | Owner manages restaurants |
| `users` (courier) | $1 : N$ | `deliveries` | Courier fulfills deliveries |
| `users` | $1 : N$ | `addresses` | User registers delivery addresses |
| `restaurants` | $1 : N$ | `menu_items` | Restaurant offers menu dishes |
| `orders` | $1 : N$ | `order_items` | Order contains item lines |
| `menu_items` | $1 : N$ | `order_items` | Dish appears in order lines |
| `orders` | $1 : 1$ | `deliveries` | Order has one delivery assignment |
| `orders` | $1 : 1$ | `reviews` | Order receives at most one review |

---

## 3. Normalization Analysis

### First Normal Form (1NF)
- All attribute domains contain only atomic, indivisible values.
- No repeating groups or array attributes exist in table columns.
- Primary keys uniquely identify every record in each relation.

### Second Normal Form (2NF)
- The relations are in 1NF.
- There are **no partial dependencies**: every non-prime attribute is fully functionally dependent on the entire primary key (surrogate `id` keys ensure this unconditionally).

### Third Normal Form (3NF)
- The relations are in 2NF.
- There are **no transitive dependencies**: non-prime attributes depend only on the primary key, not on other non-prime attributes.
- Notice that `unit_price` is deliberately snapshotted in `order_items` so that subsequent menu price alterations by restaurant owners do not mutate historical billing records.

---

## 4. Referential Integrity Actions

- **CASCADE Deletion:** Used when child entities have no semantic meaning without their parent:
  - Deleting a `user` deletes their `addresses`.
  - Deleting a `restaurant` deletes its `menu_items`.
  - Deleting an `order` deletes its `order_items`, `deliveries`, and `reviews`.
- **RESTRICT Deletion:** Used to safeguard historical financial and audit data:
  - Deleting a `customer` or `restaurant` is restricted if active `orders` reference them.
  - Deleting a `menu_item` is restricted if prior `order_items` reference it.
- **SET NULL:** Deleting a `courier` sets `deliveries.courier_id = NULL` without destroying the historical delivery tracking audit record.
