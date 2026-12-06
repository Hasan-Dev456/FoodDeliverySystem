-- REVIEW BEFORE RUNNING: sample data uses explicit IDs and placeholder hashes.
-- Run only in a fresh development database after DDL; these are not login credentials.
-- Create a real test customer using the Flask create-customer command in README.
-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — Data Manipulation Language (DML)
-- Realistic Seed Data for Development and Testing
-- ==============================================================================

-- 1. SEED USERS
-- Roles: admin, owner, courier, customer
INSERT INTO users (id, email, password_hash, full_name, phone, role, is_active) VALUES
(1, 'admin@fooddelivery.edu', 'pbkdf2:sha256:adminhash999', 'System Administrator', '+90 555 000 0001', 'admin', TRUE),
(2, 'owner.mario@fooddelivery.edu', 'pbkdf2:sha256:ownerhash111', 'Mario Rossi', '+90 555 111 0002', 'owner', TRUE),
(3, 'owner.fatima@fooddelivery.edu', 'pbkdf2:sha256:ownerhash222', 'Fatima Al-Mansoor', '+90 555 222 0003', 'owner', TRUE),
(4, 'courier.alex@fooddelivery.edu', 'pbkdf2:sha256:courierhash1', 'Alex Johnson', '+90 555 333 0004', 'courier', TRUE),
(5, 'courier.selim@fooddelivery.edu', 'pbkdf2:sha256:courierhash2', 'Selim Demir', '+90 555 444 0005', 'courier', TRUE),
(6, 'student.john@university.edu', 'pbkdf2:sha256:custhash01', 'John Doe', '+90 555 555 0006', 'customer', TRUE),
(7, 'student.sara@university.edu', 'pbkdf2:sha256:custhash02', 'Sara Connor', '+90 555 666 0007', 'customer', TRUE),
(8, 'student.ali@university.edu', 'pbkdf2:sha256:custhash03', 'Ali Kaya', '+90 555 777 0008', 'customer', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Reset identity sequence
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));

-- 2. SEED ADDRESSES
INSERT INTO addresses (id, user_id, title, street_address, city, postal_code, is_default) VALUES
(1, 6, 'Campus Dorm', 'University North Campus Dormitory Block B, Rm 304', 'Ankara', '06800', TRUE),
(2, 6, 'Home', 'Ataturk Bulvari No: 42, Daire 5, Cankaya', 'Ankara', '06530', FALSE),
(3, 7, 'Apartment', 'Inonu Caddesi No: 88, Bahcelievler', 'Ankara', '06490', TRUE),
(4, 8, 'Library Study Hall', 'Main University Library 2nd Floor Study Cubicle', 'Ankara', '06800', TRUE)
ON CONFLICT (id) DO NOTHING;

SELECT setval('addresses_id_seq', (SELECT MAX(id) FROM addresses));

-- 3. SEED RESTAURANTS
INSERT INTO restaurants (id, owner_id, name, description, cuisine_type, phone, email, address, rating, is_active) VALUES
(1, 2, 'Mario Pizza & Pasta', 'Authentic stone-oven Neapolitan pizza and homemade pasta.', 'Italian', '+90 312 444 0101', 'contact@mariopizza.com', 'Tunalı Hilmi Caddesi No: 12, Kavaklıdere', 4.80, TRUE),
(2, 3, 'Bosphorus Doner & Grill', 'Traditional Turkish charcoal grilled meats and fresh lavash.', 'Turkish', '+90 312 444 0202', 'info@bosphorusgrill.com', 'Kizilay Meydani No: 5, Cankaya', 4.60, TRUE),
(3, 3, 'Green Garden Healthy Bowls', 'Organic salads, protein bowls, and freshly squeezed smoothies.', 'Healthy Food', '+90 312 444 0303', 'hello@greengarden.com', 'Cepa AVM 3rd Floor Food Court, Eskisehir Yolu', 4.40, TRUE)
ON CONFLICT (id) DO NOTHING;

SELECT setval('restaurants_id_seq', (SELECT MAX(id) FROM restaurants));

-- 4. SEED MENU ITEMS
INSERT INTO menu_items (id, restaurant_id, title, description, category, price, is_available) VALUES
(1, 1, 'Margherita Pizza', 'San Marzano tomato sauce, fresh mozzarella, and basil.', 'Pizza', 220.00, TRUE),
(2, 1, 'Pepperoni Feast Pizza', 'Spicy beef pepperoni, mozzarella cheese, and oregano.', 'Pizza', 280.00, TRUE),
(3, 1, 'Fettuccine Alfredo', 'Fresh fettuccine pasta in rich creamy parmesan garlic sauce.', 'Pasta', 240.00, TRUE),
(4, 1, 'Tiramisu Classico', 'Classic Italian coffee-flavoured dessert with mascarpone.', 'Dessert', 140.00, TRUE),
(5, 2, 'Iskender Kebab Special', 'Thinly sliced doner over buttered pide with yoghurt and tomato sauce.', 'Main Course', 320.00, TRUE),
(6, 2, 'Chicken Doner Wrap (Durum)', 'Marinated chicken doner wrapped with pickles, tomato, and garlic sauce.', 'Sandwiches', 160.00, TRUE),
(7, 2, 'Adana Kebab Platter', 'Spicy minced lamb kebab served with charred peppers and bulgur.', 'Main Course', 290.00, TRUE),
(8, 2, 'Homemade Ayran', 'Freshly churned traditional salted yoghurt beverage.', 'Beverages', 35.00, TRUE),
(9, 3, 'Mediterranean Quinoa Bowl', 'Quinoa, feta cheese, kalamata olives, cucumber, and lemon dressing.', 'Bowls', 210.00, TRUE),
(10, 3, 'Grilled Chicken Protein Salad', 'Herb-roasted chicken breast over baby spinach, avocado, and walnuts.', 'Salads', 230.00, TRUE),
(11, 3, 'Super Green Detox Smoothie', 'Green apple, spinach, celery, ginger, and chia seeds.', 'Beverages', 85.00, TRUE),
(12, 3, 'Acai Berry Energy Bowl', 'Pure organic acai topped with granola, banana, and chia seeds.', 'Dessert', 180.00, TRUE)
ON CONFLICT (id) DO NOTHING;

SELECT setval('menu_items_id_seq', (SELECT MAX(id) FROM menu_items));

-- 5. SEED ORDERS
INSERT INTO orders (id, customer_id, restaurant_id, address_id, total_amount, status, payment_method, payment_status, special_instructions, created_at) VALUES
(1, 6, 1, 1, 500.00, 'delivered', 'credit_card', 'paid', 'Please ring the dorm doorbell twice.', CURRENT_TIMESTAMP - INTERVAL '3 days'),
(2, 6, 2, 1, 355.00, 'delivered', 'credit_card', 'paid', 'Extra spicy sauce on the side please.', CURRENT_TIMESTAMP - INTERVAL '2 days'),
(3, 7, 1, 3, 420.00, 'delivered', 'online_wallet', 'paid', 'Leave at door if no answer.', CURRENT_TIMESTAMP - INTERVAL '1 day'),
(4, 7, 3, 3, 295.00, 'on_the_way', 'credit_card', 'paid', 'Cutlery needed.', CURRENT_TIMESTAMP - INTERVAL '35 minutes'),
(5, 8, 2, 4, 320.00, 'preparing', 'cash_on_delivery', 'pending', 'Call when arriving at library reception.', CURRENT_TIMESTAMP - INTERVAL '15 minutes'),
(6, 6, 3, 2, 210.00, 'pending', 'credit_card', 'paid', 'No plastic bags.', CURRENT_TIMESTAMP - INTERVAL '5 minutes')
ON CONFLICT (id) DO NOTHING;

SELECT setval('orders_id_seq', (SELECT MAX(id) FROM orders));

-- 6. SEED ORDER ITEMS
INSERT INTO order_items (id, order_id, menu_item_id, quantity, unit_price) VALUES
-- Order 1 (Total: 220 + 280 = 500)
(1, 1, 1, 1, 220.00),
(2, 1, 2, 1, 280.00),
-- Order 2 (Total: 320 + 35 = 355)
(3, 2, 5, 1, 320.00),
(4, 2, 8, 1, 35.00),
-- Order 3 (Total: 280 + 140 = 420)
(5, 3, 2, 1, 280.00),
(6, 3, 4, 1, 140.00),
-- Order 4 (Total: 210 + 85 = 295)
(7, 4, 9, 1, 210.00),
(8, 4, 11, 1, 85.00),
-- Order 5 (Total: 320)
(9, 5, 5, 1, 320.00),
-- Order 6 (Total: 210)
(10, 6, 9, 1, 210.00)
ON CONFLICT (id) DO NOTHING;

SELECT setval('order_items_id_seq', (SELECT MAX(id) FROM order_items));

-- 7. SEED DELIVERIES
INSERT INTO deliveries (id, order_id, courier_id, status, estimated_delivery_minutes, pickup_time, delivery_time, notes) VALUES
(1, 1, 4, 'delivered', 25, CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '10 minutes', CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '32 minutes', 'Delivered to dorm entrance successfully.'),
(2, 2, 5, 'delivered', 20, CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '8 minutes', CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '26 minutes', 'Customer met at door.'),
(3, 3, 4, 'delivered', 30, CURRENT_TIMESTAMP - INTERVAL '1 day' + INTERVAL '15 minutes', CURRENT_TIMESTAMP - INTERVAL '1 day' + INTERVAL '40 minutes', 'Left at door as requested.'),
(4, 4, 5, 'in_transit', 25, CURRENT_TIMESTAMP - INTERVAL '10 minutes', NULL, 'Courier currently in transit to Bahcelievler.'),
(5, 5, NULL, 'assigned', 30, NULL, NULL, 'Awaiting courier pickup at Bosphorus Doner.')
ON CONFLICT (id) DO NOTHING;

SELECT setval('deliveries_id_seq', (SELECT MAX(id) FROM deliveries));

-- 8. SEED REVIEWS
INSERT INTO reviews (id, order_id, customer_id, restaurant_id, rating, comment) VALUES
(1, 1, 6, 1, 5, 'Best pizza in Ankara! Arrived piping hot and the crust was perfectly crispy.'),
(2, 2, 6, 2, 5, 'The Iskender kebab melted in my mouth. Authentic flavour!'),
(3, 3, 7, 1, 4, 'Great tiramisu, but the pepperoni pizza was a little oily.')
ON CONFLICT (id) DO NOTHING;

SELECT setval('reviews_id_seq', (SELECT MAX(id) FROM reviews));
