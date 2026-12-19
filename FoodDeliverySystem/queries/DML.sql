BEGIN;
-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System (CampusBites) — Data Manipulation Language (DML)
-- Seed Data with Real Working PBKDF2-SHA256 Credentials
-- Default password for all seeded demo accounts: Test1234!
-- ==============================================================================

-- 1. SEED USER GROUPS (ROLES)
INSERT INTO user_groups (id, code, name, description, can_access_admin, can_manage_restaurants, can_deliver, can_order) VALUES
(1, 'admin',      'System Administrator',   'Full administrative access to all tables, analytics, and system settings.', TRUE,  TRUE,  TRUE,  TRUE),
(2, 'owner',      'Restaurant Owner/Staff', 'Manages owned restaurants, prepares menu items, and processes incoming orders.', FALSE, TRUE,  FALSE, TRUE),
(3, 'courier',    'Delivery Courier',       'Picks up prepared orders, updates transit status, and completes deliveries.', FALSE, FALSE, TRUE,  TRUE),
(4, 'customer',   'Customer',               'Browses menus, manages addresses, places food orders, and submits reviews.', FALSE, FALSE, FALSE, TRUE),
(5, 'tech_staff', 'Technical Staff',        'Inspects system telemetry, diagnostics, SQL analytics, and support issues.', TRUE,  FALSE, FALSE, TRUE)
ON CONFLICT (id) DO UPDATE SET
    code = EXCLUDED.code,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    can_access_admin = EXCLUDED.can_access_admin,
    can_manage_restaurants = EXCLUDED.can_manage_restaurants,
    can_deliver = EXCLUDED.can_deliver,
    can_order = EXCLUDED.can_order;

SELECT setval('user_groups_id_seq', (SELECT MAX(id) FROM user_groups));

-- 2. SEED USERS (All passwords = Test1234!)
INSERT INTO users (id, username, email, password_hash, full_name, phone, role, is_active) VALUES
(1,  'admin',         'admin@campusbites.edu',         'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Karim Al-Masri',        '+90 533 800 0001', 'admin',      TRUE),
(2,  'melike.admin',  'director@campusbites.edu',      'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Operations Director',   '+90 533 800 0002', 'admin',      TRUE),
(3,  'mario',         'owner.mario@campusbites.edu',   'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Mario Rossi',           '+90 533 811 0003', 'owner',      TRUE),
(4,  'fatima',        'owner.fatima@campusbites.edu',  'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Fatima Al-Mansoor',     '+90 533 811 0004', 'owner',      TRUE),
(5,  'kenji',         'owner.kenji@campusbites.edu',   'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Kenji Takahashi',       '+90 533 811 0005', 'owner',      TRUE),
(6,  'layla',         'owner.layla@campusbites.edu',   'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Layla Haddad',          '+90 533 811 0006', 'owner',      TRUE),
(7,  'alex.courier',  'courier.alex@campusbites.edu',  'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Alex Johnson',          '+90 533 822 0007', 'courier',    TRUE),
(8,  'selim.courier', 'courier.selim@campusbites.edu', 'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Selim Demir',           '+90 533 822 0008', 'courier',    TRUE),
(9,  'deniz.courier', 'courier.deniz@campusbites.edu', 'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Deniz Yilmaz',          '+90 533 822 0009', 'courier',    TRUE),
(10, 'tech.omer',     'tech.omer@campusbites.edu',     'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Omer Faruk',            '+90 533 833 0010', 'tech_staff', TRUE),
(11, 'john',          'student.john@ciu.edu.tr',       'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'John Doe',              '+90 533 844 0011', 'customer',   TRUE),
(12, 'sara',          'student.sara@ciu.edu.tr',       'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Sara Connor',           '+90 533 844 0012', 'customer',   TRUE),
(13, 'ali',           'student.ali@ciu.edu.tr',        'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Ali Kaya',              '+90 533 844 0013', 'customer',   TRUE),
(14, 'ayse',          'student.ayse@ciu.edu.tr',       'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Ayse Celik',            '+90 533 844 0014', 'customer',   TRUE),
(15, 'emre',          'student.emre@ciu.edu.tr',       'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Emre Arslan',           '+90 533 844 0015', 'customer',   TRUE),
(16, 'zeynep',        'student.zeynep@ciu.edu.tr',     'pbkdf2_sha256$1500000$wcI6Z4UDJDJHGElV6gonLM$Op1RkoxYwEzoQskzkh32Qsd0iredd9R/mezPOPx5fh4=', 'Zeynep Korkmaz',        '+90 533 844 0016', 'customer',   TRUE)
ON CONFLICT (id) DO NOTHING;

SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));

-- 3. SEED ADDRESSES
INSERT INTO addresses (id, user_id, title, street_address, city, postal_code, is_default) VALUES
(1,  11, 'CIU Soli Dorm',       'CIU Campus Soli Residence Block B, Room 304, Haspolat',   'Nicosia',   '99258', TRUE),
(2,  11, 'Engineering Lab',     'CIU Engineering Faculty Building, 2nd Floor Lab 204',     'Nicosia',   '99258', FALSE),
(3,  12, 'Kermiya Apartment',   'Dereboyu Osman Pasa Caddesi No: 42, Daire 6',             'Nicosia',   '99010', TRUE),
(4,  12, 'Campus Library',      'CIU Central Library Study Lounge, Ground Floor',          'Nicosia',   '99258', FALSE),
(5,  13, 'Bellapais Dormitory', 'CIU Bellapais Student Residence Block A, Room 112',       'Nicosia',   '99258', TRUE),
(6,  14, 'Gonyeli Studio',      'Ataturk Caddesi No: 19, Yenikent, Gonyeli',               'Nicosia',   '99150', TRUE),
(7,  14, 'Student Center',      'CIU Student Union Terrace Entrance, Haspolat',            'Nicosia',   '99258', FALSE),
(8,  15, 'Kyrenia Harbor Flat', 'Kordonboyu Caddesi No: 14, Apt 3',                        'Kyrenia',   '99300', TRUE),
(9,  1,  'Admin HQ Office',     'CIU Innovation & Technology Park, Suite 101',             'Nicosia',   '99258', TRUE),
(10, 3,  'Chef Residence',      'Taskinkoy Seht. Kemal Sokak No: 8',                       'Nicosia',   '99030', TRUE),
(11, 16, 'Famagusta Dorm',      'Salamis Road Student Suites Block C, Room 208',           'Famagusta', '99450', TRUE)
ON CONFLICT (id) DO NOTHING;

SELECT setval('addresses_id_seq', (SELECT MAX(id) FROM addresses));

-- 4. SEED CATEGORIES
INSERT INTO categories (id, name, icon, description, sort_order, is_active) VALUES
(1, 'Burgers',        '🍔', 'Smashed beef patties, crispy chicken burgers, and loaded fries.', 1, TRUE),
(2, 'Pizza',          '🍕', 'Wood-fired artisan Neapolitan pizzas with fresh mozzarella.',     2, TRUE),
(3, 'Pasta',          '🍝', 'Freshly extruded Italian pasta tossed in signature house sauces.', 3, TRUE),
(4, 'Kebab & Grill',  '🥙', 'Traditional Turkish charcoal-grilled kebabs, doner, and wraps.',  4, TRUE),
(5, 'Sushi & Ramen',  '🍣', 'Hand-rolled sushi platters, rich broth ramen, and gyoza.',        5, TRUE),
(6, 'Salads & Bowls', '🥗', 'Nutrient-packed grain bowls, crisp greens, and lean proteins.',   6, TRUE),
(7, 'Desserts',       '🍰', 'Artisanal gelato, tiramisu, cheesecakes, and sweet treats.',      7, TRUE),
(8, 'Beverages',      '🥤', 'Fresh smoothies, traditional ayran, iced coffees, and sodas.',    8, TRUE)
ON CONFLICT (id) DO NOTHING;

SELECT setval('categories_id_seq', (SELECT MAX(id) FROM categories));

-- 5. SEED RESTAURANTS
INSERT INTO restaurants (id, owner_id, name, description, cuisine_type, phone, email, address, image_url, delivery_eta_mins, delivery_fee, min_order_amount, rating, is_active) VALUES
(1, 3, 'Mario Pizza & Pasta',
       'Authentic wood-fired Neapolitan pizza and handmade pasta crafted with imported Italian ingredients.',
       'Italian', '+90 392 444 0101', 'contact@mariopizza.edu', 'Dereboyu Caddesi No: 18, Lefkosa',
       'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=80',
       22, 25.00, 150.00, 4.80, TRUE),
(2, 4, 'Bosphorus Doner & Grill',
       'Charcoal-grilled Adana kebabs, sizzling Iskender, and freshly baked lavash doner wraps.',
       'Turkish', '+90 392 444 0202', 'orders@bosphorusgrill.edu', 'Haspolat Campus Plaza No: 5, Lefkosa',
       'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80',
       20, 20.00, 140.00, 4.70, TRUE),
(3, 4, 'Green Garden Healthy Bowls',
       'Organic Mediterranean grain bowls, grilled protein salads, and cold-pressed detox smoothies.',
       'Healthy', '+90 392 444 0303', 'hello@greengarden.edu', 'CIU Student Center Food Court, Haspolat',
       'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',
       18, 15.00, 120.00, 4.60, TRUE),
(4, 6, 'Campus Smash Burgers',
       'Crispy-edged double smash burgers, buttermilk fried chicken tenders, and cheddar loaded fries.',
       'American', '+90 392 444 0404', 'kitchen@campussmash.edu', 'Yenikent Boulevard No: 31, Gonyeli',
       'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80',
       16, 15.00, 130.00, 4.90, TRUE),
(5, 5, 'Tokyo Ramen & Sushi',
       'Fresh Atlantic salmon rolls, slow-simmered chicken paitan ramen, and crispy pan-seared gyoza.',
       'Japanese', '+90 392 444 0505', 'konnichiwa@tokyoramen.edu', 'kermiya Social Hub No: 9, Lefkosa',
       'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=900&q=80',
       28, 30.00, 180.00, 4.75, TRUE),
(6, 3, 'Bella Gelato & Cafe',
       'Small-batch Italian pistachio gelato, San Sebastian cheesecake, and specialty espresso drinks.',
       'Desserts & Cafe', '+90 392 444 0606', 'sweet@bellagelato.edu', 'CIU Main Walkway Kiosk 2, Haspolat',
       'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=900&q=80',
       14, 10.00, 90.00, 4.85, TRUE)
ON CONFLICT (id) DO NOTHING;

SELECT setval('restaurants_id_seq', (SELECT MAX(id) FROM restaurants));

-- 6. SEED MENU ITEMS (28 items across all 6 restaurants and 8 categories)
INSERT INTO menu_items (id, restaurant_id, title, description, category, price, calories, prep_time_mins, image_url, is_featured, is_available) VALUES
-- Mario Pizza & Pasta (Restaurant 1)
(1,  1, 'Margherita DOP Pizza',          'San Marzano tomato sauce, fior di latte mozzarella, fresh basil, and EVOO.', 'Pizza',          240.00, 760, 15, 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=800&q=80', TRUE,  TRUE),
(2,  1, 'Diavola Pepperoni Pizza',       'Spicy beef pepperoni, mozzarella, crushed chili flakes, and wild oregano.',  'Pizza',          295.00, 890, 16, 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(3,  1, 'Truffle Mushroom Pizza',        'Roasted cremini mushrooms, white truffle cream, mozzarella, and arugula.',   'Pizza',          320.00, 820, 17, 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(4,  1, 'Chicken Fettuccine Alfredo',    'Fresh ribbon fettuccine tossed in aged parmesan cream with grilled chicken.', 'Pasta',         265.00, 910, 14, 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=800&q=80', TRUE,  TRUE),
(5,  1, 'Penne Arrabbiata',              'Al dente penne in slow-simmered spicy garlic tomato sauce with parsley.',    'Pasta',          215.00, 620, 12, 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(6,  1, 'Tiramisu Classico',             'Espresso-soaked savoiardi layered with whipped mascarpone and cocoa.',       'Desserts',       145.00, 410, 5,  'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),

-- Bosphorus Doner & Grill (Restaurant 2)
(7,  2, 'Iskender Kebab Special',        'Thinly carved beef doner over toasted pide, sizzling butter, and yoghurt.',  'Kebab & Grill',  340.00, 940, 16, 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80', TRUE,  TRUE),
(8,  2, 'Adana Charcoal Kebab Platter',  'Hand-minced spicy lamb kebab with bulgur pilaf, sumac onions, and lavash.',  'Kebab & Grill',  310.00, 860, 18, 'https://images.unsplash.com/photo-1603360946369-dc9bb6258143?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(9,  2, 'Chicken Doner Lavash Durum',    'Marinated rotisserie chicken doner rolled with pickles, fries, and garlic.', 'Kebab & Grill',  175.00, 640, 10, 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(10, 2, 'Mixed Grill Feast',             'Lamb shish, chicken wings, Adana kebab, and grilled tomatoes for hearty appetite.', 'Kebab & Grill', 420.00, 1120, 22, 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(11, 2, 'Traditional Foamy Ayran',       'Chilled village-style churned salted yoghurt drink.',                        'Beverages',       40.00, 95,  2,  'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),

-- Green Garden Healthy Bowls (Restaurant 3)
(12, 3, 'Mediterranean Quinoa Bowl',     'Tri-color quinoa, roasted chickpeas, feta, kalamata olives, and lemon herb.', 'Salads & Bowls', 225.00, 510, 10, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80', TRUE,  TRUE),
(13, 3, 'Avocado Grilled Chicken Salad', 'Herb chicken breast, Hass avocado, baby spinach, toasted walnuts, balsamic.', 'Salads & Bowls', 250.00, 540, 12, 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(14, 3, 'Teriyaki Salmon Poke Bowl',     'Seared salmon cubes over sushi rice, edamame, pickled ginger, and sesame.',  'Salads & Bowls', 310.00, 620, 13, 'https://images.unsplash.com/photo-1546069901-d5bfd2cbfb1f?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(15, 3, 'Super Green Detox Smoothie',    'Cold-pressed green apple, baby spinach, cucumber, ginger, and chia seeds.',  'Beverages',       95.00, 180, 5,  'https://images.unsplash.com/photo-1610970881699-44a5587cabec?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),

-- Campus Smash Burgers (Restaurant 4)
(16, 4, 'Double Cheddar Smash Burger',   'Two seared Angus smash patties, American cheddar, house pickles, smash sauce.', 'Burgers',     285.00, 860, 11, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80', TRUE,  TRUE),
(17, 4, 'Crispy Nashville Hot Chicken',  'Buttermilk crispy chicken thigh, spicy honey glaze, slaw, brioche bun.',     'Burgers',        260.00, 790, 12, 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(18, 4, 'BBQ Smokehouse Burger',         'Double beef patty, crispy onion strings, smoked cheddar, hickory BBQ sauce.', 'Burgers',       295.00, 910, 12, 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(19, 4, 'Cheddar & Jalapeno Fries',      'Skin-on crispy fries smothered in warm cheddar cheese sauce and jalapenos.', 'Burgers',        140.00, 520, 8,  'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(20, 4, 'Fresh Mint Lemonade',           'House-squeezed Mediterranean lemons shaken with crushed garden mint.',       'Beverages',       70.00, 120, 4,  'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),

-- Tokyo Ramen & Sushi (Restaurant 5)
(21, 5, 'Salmon Avocado Dragon Roll',    '8-piece inside-out sushi roll with fresh salmon, avocado, and spicy mayo.',  'Sushi & Ramen',  310.00, 440, 15, 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=800&q=80', TRUE,  TRUE),
(22, 5, 'Rich Chicken Paitan Ramen',     'Creamy 12-hour chicken broth, wheat noodles, marinated ajitama egg, nori.',  'Sushi & Ramen',  290.00, 710, 14, 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80', TRUE,  TRUE),
(23, 5, 'Crispy Prawn Tempura Roll',     'Golden tempura shrimp, cucumber, tobiko, and unagi glaze (8 pcs).',          'Sushi & Ramen',  325.00, 490, 16, 'https://images.unsplash.com/photo-1553621042-f6e147245754?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(24, 5, 'Matcha White Chocolate Mochi',  'Trio of chilled Kyoto Uji matcha ice cream wrapped in soft rice dough.',     'Desserts',       135.00, 270, 4,  'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),

-- Bella Gelato & Cafe (Restaurant 6)
(25, 6, 'San Sebastian Cheesecake',      'Caramelized Basque burnt cheesecake served with warm Belgian chocolate.',    'Desserts',       175.00, 530, 5,  'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80', TRUE,  TRUE),
(26, 6, 'Sicilian Pistachio Gelato Box', 'Double scoop of roasted Bronte pistachio & dark stracciatella gelato.',      'Desserts',       150.00, 380, 4,  'https://images.unsplash.com/photo-1567206563064-6f60f40a2b57?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(27, 6, 'Iced Spanish Latte',            'Double espresso poured over cold milk and silky sweetened condensed milk.',  'Beverages',      110.00, 210, 4,  'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(28, 6, 'Nutella Strawberry Waffle',     'Crisp Belgian Liege waffle topped with Nutella, fresh strawberries, nuts.',  'Desserts',       185.00, 610, 9,  'https://images.unsplash.com/photo-1562376552-0d160a2f238d?auto=format&fit=crop&w=800&q=80', FALSE, FALSE)
ON CONFLICT (id) DO NOTHING;

SELECT setval('menu_items_id_seq', (SELECT MAX(id) FROM menu_items));

-- 7. SEED ORDERS (15 orders across the past 7 days)
INSERT INTO orders (id, customer_id, restaurant_id, address_id, subtotal_amount, delivery_fee, discount_amount, total_amount, status, payment_method, payment_status, special_instructions, created_at, updated_at) VALUES
(1,  11, 1, 1, 535.00, 25.00,  0.00, 560.00, 'delivered',  'credit_card',      'paid',     'Please ring Soli Block B bell twice.',                  CURRENT_TIMESTAMP - INTERVAL '6 days',   CURRENT_TIMESTAMP - INTERVAL '6 days'),
(2,  12, 4, 3, 425.00, 15.00,  0.00, 440.00, 'delivered',  'online_wallet',    'paid',     'Extra smash sauce packets please.',                     CURRENT_TIMESTAMP - INTERVAL '5 days',   CURRENT_TIMESTAMP - INTERVAL '5 days'),
(3,  11, 2, 1, 380.00, 20.00,  0.00, 400.00, 'delivered',  'campus_card',      'paid',     'Extra sumac onions and hot chili.',                     CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '3 hours'),
(4,  13, 5, 5, 600.00, 30.00, 30.00, 600.00, 'delivered',  'credit_card',      'paid',     'Include chopsticks and extra soy sauce for two.',       CURRENT_TIMESTAMP - INTERVAL '4 days',   CURRENT_TIMESTAMP - INTERVAL '4 days'),
(5,  14, 3, 6, 320.00, 15.00,  0.00, 335.00, 'delivered',  'credit_card',      'paid',     'Dressing on the side please.',                          CURRENT_TIMESTAMP - INTERVAL '3 days',   CURRENT_TIMESTAMP - INTERVAL '3 days'),
(6,  12, 1, 3, 410.00, 25.00,  0.00, 435.00, 'delivered',  'online_wallet',    'paid',     'Leave with building concierge if busy.',                CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '4 hours'),
(7,  11, 4, 2, 640.00, 15.00, 25.00, 630.00, 'delivered',  'campus_card',      'paid',     'Deliver to Engineering Faculty 2nd floor lobby.',       CURRENT_TIMESTAMP - INTERVAL '2 days',   CURRENT_TIMESTAMP - INTERVAL '2 days'),
(8,  13, 2, 5, 420.00, 20.00,  0.00, 440.00, 'delivered',  'cash_on_delivery', 'paid',     'Call my phone when outside Bellapais Block A.',         CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '5 hours', CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '5 hours'),
(9,  12, 6, 4, 285.00, 10.00,  0.00, 295.00, 'delivered',  'credit_card',      'paid',     'Meet at Central Library main steps.',                   CURRENT_TIMESTAMP - INTERVAL '1 day',    CURRENT_TIMESTAMP - INTERVAL '1 day'),
(10, 11, 5, 1, 635.00, 30.00,  0.00, 665.00, 'delivered',  'credit_card',      'paid',     'Extra pickled ginger please!',                          CURRENT_TIMESTAMP - INTERVAL '18 hours', CURRENT_TIMESTAMP - INTERVAL '17 hours'),
(11, 14, 4, 6, 355.00, 15.00,  0.00, 370.00, 'on_the_way', 'online_wallet',    'paid',     'Gate code is 1904.',                                    CURRENT_TIMESTAMP - INTERVAL '40 minutes', CURRENT_TIMESTAMP - INTERVAL '15 minutes'),
(12, 13, 1, 5, 560.00, 25.00,  0.00, 585.00, 'on_the_way', 'credit_card',      'paid',     'Add crushed chili and parmesan packets.',               CURRENT_TIMESTAMP - INTERVAL '32 minutes', CURRENT_TIMESTAMP - INTERVAL '10 minutes'),
(13, 12, 2, 4, 350.00, 20.00,  0.00, 370.00, 'preparing',  'cash_on_delivery', 'pending',  'No pickles in the chicken wrap please.',                CURRENT_TIMESTAMP - INTERVAL '18 minutes', CURRENT_TIMESTAMP - INTERVAL '10 minutes'),
(14, 11, 3, 1, 310.00, 15.00,  0.00, 325.00, 'pending',    'campus_card',      'paid',     'No plastic cutlery needed.',                            CURRENT_TIMESTAMP - INTERVAL '7 minutes',  CURRENT_TIMESTAMP - INTERVAL '7 minutes'),
(15, 14, 6, 7, 150.00, 10.00,  0.00, 160.00, 'cancelled',  'credit_card',      'refunded', 'Ordered wrong flavor by accident — cancelled early.',   CURRENT_TIMESTAMP - INTERVAL '1 day' + INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '1 day' + INTERVAL '2 hours'),
(16, 16, 6, 11, 325.00, 10.00, 0.00, 335.00, 'delivered',  'credit_card',      'paid',     'Please include extra napkins.',                         CURRENT_TIMESTAMP - INTERVAL '12 hours', CURRENT_TIMESTAMP - INTERVAL '11 hours')
ON CONFLICT (id) DO NOTHING;

SELECT setval('orders_id_seq', (SELECT MAX(id) FROM orders));

-- 8. SEED ORDER ITEMS (Trigger trg_order_items_sync_total automatically syncs subtotal & total!)
INSERT INTO order_items (id, order_id, menu_item_id, quantity, unit_price) VALUES
-- Order 1 (Mario: Margherita 240 + Diavola 295 = 535)
(1,  1,  1,  1, 240.00),
(2,  1,  2,  1, 295.00),
-- Order 2 (Smash: Double Smash 285 + Cheddar Fries 140 = 425)
(3,  2,  16, 1, 285.00),
(4,  2,  19, 1, 140.00),
-- Order 3 (Bosphorus: Iskender 340 + Ayran 40 = 380)
(5,  3,  7,  1, 340.00),
(6,  3,  11, 1, 40.00),
-- Order 4 (Tokyo: Dragon Roll 310 + Paitan Ramen 290 = 600)
(7,  4,  21, 1, 310.00),
(8,  4,  22, 1, 290.00),
-- Order 5 (Green Garden: Quinoa Bowl 225 + Detox Smoothie 95 = 320)
(9,  5,  12, 1, 225.00),
(10, 5,  15, 1, 95.00),
-- Order 6 (Mario: Chicken Alfredo 265 + Tiramisu 145 = 410)
(11, 6,  4,  1, 265.00),
(12, 6,  6,  1, 145.00),
-- Order 7 (Smash: 2x Double Smash 570 + Mint Lemonade 70 = 640)
(13, 7,  16, 2, 285.00),
(14, 7,  20, 1, 70.00),
-- Order 8 (Bosphorus: Mixed Grill Feast 420)
(15, 8,  10, 1, 420.00),
-- Order 9 (Bella Gelato: San Sebastian 175 + Iced Spanish Latte 110 = 285)
(16, 9,  25, 1, 175.00),
(17, 9,  27, 1, 110.00),
-- Order 10 (Tokyo: Dragon Roll 310 + Tempura Roll 325 = 635)
(18, 10, 21, 1, 310.00),
(19, 10, 23, 1, 325.00),
-- Order 11 (Smash: Double Smash 285 + Mint Lemonade 70 = 355)
(20, 11, 16, 1, 285.00),
(21, 11, 20, 1, 70.00),
-- Order 12 (Mario: Margherita 240 + Truffle Mushroom 320 = 560)
(22, 12, 1,  1, 240.00),
(23, 12, 3,  1, 320.00),
-- Order 13 (Bosphorus: 2x Chicken Doner Durum 350)
(24, 13, 9,  2, 175.00),
-- Order 14 (Green Garden: Teriyaki Salmon Poke Bowl 310)
(25, 14, 14, 1, 310.00),
-- Order 15 (Bella Gelato: Sicilian Pistachio Gelato 150)
(26, 15, 26, 1, 150.00),
-- Order 16 (Bella Gelato: San Sebastian 175 + Pistachio Gelato 150 = 325)
(27, 16, 25, 1, 175.00),
(28, 16, 26, 1, 150.00)
ON CONFLICT (id) DO NOTHING;

SELECT setval('order_items_id_seq', (SELECT MAX(id) FROM order_items));

-- 9. SEED DELIVERIES
INSERT INTO deliveries (id, order_id, courier_id, status, estimated_delivery_minutes, pickup_time, delivery_time, notes, created_at) VALUES
(1,  1,  7,    'delivered',  22, CURRENT_TIMESTAMP - INTERVAL '6 days' + INTERVAL '10 minutes',   CURRENT_TIMESTAMP - INTERVAL '6 days' + INTERVAL '29 minutes',   'Handed directly at Soli Block B entrance.',      CURRENT_TIMESTAMP - INTERVAL '6 days'),
(2,  2,  8,    'delivered',  18, CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '8 minutes',    CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '24 minutes',   'Delivered hot to Kermiya apartment.',            CURRENT_TIMESTAMP - INTERVAL '5 days'),
(3,  3,  7,    'delivered',  20, CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '192 minutes',  CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '210 minutes',  'Delivered to student dorm gate.',                CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '3 hours'),
(4,  4,  9,    'delivered',  28, CURRENT_TIMESTAMP - INTERVAL '4 days' + INTERVAL '14 minutes',   CURRENT_TIMESTAMP - INTERVAL '4 days' + INTERVAL '39 minutes',   'Delivered sushi & ramen upright in thermal bag.', CURRENT_TIMESTAMP - INTERVAL '4 days'),
(5,  5,  8,    'delivered',  18, CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '7 minutes',    CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '22 minutes',   'Met customer downstairs.',                       CURRENT_TIMESTAMP - INTERVAL '3 days'),
(6,  6,  7,    'delivered',  24, CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '251 minutes',  CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '271 minutes',  'Left with building receptionist as instructed.', CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '4 hours'),
(7,  7,  8,    'delivered',  16, CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '9 minutes',    CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '24 minutes',   'Delivered to Engineering Faculty lobby.',        CURRENT_TIMESTAMP - INTERVAL '2 days'),
(8,  8,  9,    'delivered',  22, CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '312 minutes',  CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '334 minutes',  'Cash collected upon delivery.',                  CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '5 hours'),
(9,  9,  7,    'delivered',  15, CURRENT_TIMESTAMP - INTERVAL '1 day' + INTERVAL '6 minutes',     CURRENT_TIMESTAMP - INTERVAL '1 day' + INTERVAL '19 minutes',    'Met at library entrance.',                       CURRENT_TIMESTAMP - INTERVAL '1 day'),
(10, 10, 9,    'delivered',  28, CURRENT_TIMESTAMP - INTERVAL '18 hours' + INTERVAL '12 minutes', CURRENT_TIMESTAMP - INTERVAL '18 hours' + INTERVAL '38 minutes', 'Delivered right on schedule.',                   CURRENT_TIMESTAMP - INTERVAL '18 hours'),
(11, 11, 8,    'in_transit', 18, CURRENT_TIMESTAMP - INTERVAL '15 minutes',                       NULL,                                                            'Courier en route via Gonyeli main road.',        CURRENT_TIMESTAMP - INTERVAL '40 minutes'),
(12, 12, 7,    'picked_up',  22, CURRENT_TIMESTAMP - INTERVAL '8 minutes',                        NULL,                                                            'Picked up from wood-fired oven counter.',        CURRENT_TIMESTAMP - INTERVAL '32 minutes'),
(13, 13, 9,    'assigned',   20, NULL,                                                            NULL,                                                            'Courier assigned; waiting for kitchen wrap.',    CURRENT_TIMESTAMP - INTERVAL '18 minutes'),
(14, 14, NULL, 'assigned',   18, NULL,                                                            NULL,                                                            'Awaiting courier claim at Student Center.',      CURRENT_TIMESTAMP - INTERVAL '7 minutes'),
(15, 15, NULL, 'failed',     15, NULL,                                                            NULL,                                                            'Cancelled prior to courier dispatch.',           CURRENT_TIMESTAMP - INTERVAL '1 day' + INTERVAL '2 hours'),
(16, 16, 8,    'delivered',  15, CURRENT_TIMESTAMP - INTERVAL '12 hours' + INTERVAL '7 minutes',  CURRENT_TIMESTAMP - INTERVAL '12 hours' + INTERVAL '21 minutes', 'Delivered chilled dessert box.',                 CURRENT_TIMESTAMP - INTERVAL '12 hours')
ON CONFLICT (id) DO NOTHING;

SELECT setval('deliveries_id_seq', (SELECT MAX(id) FROM deliveries));

-- 10. SEED REVIEWS (Trigger trg_reviews_update_rating automatically computes restaurant ratings!)
INSERT INTO reviews (id, order_id, customer_id, restaurant_id, rating, comment, created_at) VALUES
(1, 1,  11, 1, 5, 'Best Neapolitan pizza near campus! Charred leopard crust and fresh basil.', CURRENT_TIMESTAMP - INTERVAL '6 days' + INTERVAL '2 hours'),
(2, 2,  12, 4, 5, 'Incredible crispy edges on the double smash burger and super fast delivery!', CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '1 hour'),
(3, 3,  11, 2, 5, 'Iskender butter sauce was piping hot and portions were generous.',           CURRENT_TIMESTAMP - INTERVAL '5 days' + INTERVAL '5 hours'),
(4, 4,  13, 5, 4, 'Dragon roll was super fresh; ramen broth was rich though slightly salty.',   CURRENT_TIMESTAMP - INTERVAL '4 days' + INTERVAL '2 hours'),
(5, 5,  14, 3, 4, 'Very fresh quinoa bowl and detox smoothie — great healthy lunch option.',    CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '2 hours'),
(6, 6,  12, 1, 4, 'Creamy fettuccine alfredo and authentic mascarpone tiramisu!',               CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '6 hours'),
(7, 7,  11, 4, 5, 'Ordered two smash burgers for our lab group — 10/10 every single time.',     CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '2 hours'),
(8, 8,  13, 2, 4, 'Mixed grill meat quality was great, arrived right on time.',                 CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '7 hours'),
(9, 9,  12, 6, 5, 'San Sebastian cheesecake + Iced Spanish Latte is the ultimate exam fuel!',   CURRENT_TIMESTAMP - INTERVAL '1 day' + INTERVAL '2 hours'),
(10, 10, 11, 5, 5, 'Prawn tempura and salmon rolls arrived chilled and beautifully packed.',    CURRENT_TIMESTAMP - INTERVAL '16 hours')
ON CONFLICT (id) DO NOTHING;

SELECT setval('reviews_id_seq', (SELECT MAX(id) FROM reviews));

COMMIT;

-- ==============================================================================
-- SAMPLE CRUD DML STATEMENTS FOR REPORT DOCUMENTATION (INSERT / UPDATE / DELETE)
-- ==============================================================================
-- Example INSERT:
--   INSERT INTO addresses (user_id, title, street_address, city, postal_code, is_default)
--   VALUES (11, 'Gym Locker Entrance', 'CIU Arena Sports Complex', 'Nicosia', '99258', FALSE);
--
-- Example UPDATE:
--   UPDATE menu_items SET price = 250.00, is_featured = TRUE WHERE id = 1;
--
-- Example DELETE:
--   DELETE FROM addresses WHERE user_id = 11 AND title = 'Gym Locker Entrance';
