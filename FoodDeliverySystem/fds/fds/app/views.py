import json
from decimal import Decimal, InvalidOperation

from django.db import IntegrityError, connection, transaction
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from fds.app.auth_utils import (
    authenticate_db_user,
    hash_user_password,
    login_db_user,
    logout_db_user,
    require_admin_access,
    require_login,
    verify_user_password,
)
from fds.app.models import (
    Address,
    Category,
    Delivery,
    MenuItem,
    Order,
    OrderItem,
    Restaurant,
    Review,
    User,
)


def _json_body(request) -> dict:
    if not request.body:
        return {}
    try:
        return json.loads(request.body.decode('utf-8'))
    except json.JSONDecodeError:
        return {}


def _role_home_url(user: User) -> str:
    if user.role in ('admin', 'tech_staff'):
        return '/admin/'
    if user.role == 'owner':
        return '/portal/?tab=owner'
    if user.role == 'courier':
        return '/portal/?tab=courier'
    return '/'


# ==============================================================================
# AUTHENTICATION VIEWS (Direct against public.users)
# ==============================================================================


@require_http_methods(['GET', 'POST'])
def login_view(request):
    if getattr(request, 'db_user', None):
        return redirect(_role_home_url(request.db_user))

    error = None
    next_url = request.GET.get('next') or request.POST.get('next') or ''

    if request.method == 'POST':
        identifier = request.POST.get('username', '').strip()
        password = request.POST.get('password', '')
        user, error = authenticate_db_user(identifier, password)
        if user:
            login_db_user(request, user)
            if next_url and next_url.startswith('/') and not next_url.startswith('//'):
                return redirect(next_url)
            return redirect(_role_home_url(user))

    return render(request, 'login.html', {'error': error, 'next': next_url})


@require_http_methods(['GET', 'POST'])
def register_view(request):
    if getattr(request, 'db_user', None):
        return redirect(_role_home_url(request.db_user))

    error = None
    form_data = {}

    if request.method == 'POST':
        full_name = request.POST.get('full_name', '').strip()
        username = request.POST.get('username', '').strip().lower()
        email = request.POST.get('email', '').strip().lower()
        phone = request.POST.get('phone', '').strip()
        street_address = request.POST.get('street_address', '').strip()
        city = request.POST.get('city', 'Nicosia').strip() or 'Nicosia'
        password1 = request.POST.get('password1', '')
        password2 = request.POST.get('password2', '')

        form_data = {
            'full_name': full_name,
            'username': username,
            'email': email,
            'phone': phone,
            'street_address': street_address,
            'city': city,
        }

        if not full_name or not username or not email:
            error = 'Full name, username, and email are required.'
        elif len(password1) < 6:
            error = 'Password must be at least 6 characters long.'
        elif password1 != password2:
            error = 'Passwords do not match.'
        elif User.objects.filter(username__iexact=username).exists():
            error = 'That username is already taken.'
        elif User.objects.filter(email__iexact=email).exists():
            error = 'An account with that email already exists.'
        else:
            now = timezone.now()
            with transaction.atomic():
                user = User.objects.create(
                    username=username,
                    email=email,
                    password_hash=hash_user_password(password1),
                    full_name=full_name,
                    phone=phone or None,
                    role='customer',
                    is_active=True,
                    last_login=now,
                    created_at=now,
                    updated_at=now,
                )
                if street_address:
                    Address.objects.create(
                        user=user,
                        title='Home',
                        street_address=street_address,
                        city=city,
                        is_default=True,
                        created_at=now,
                    )
            login_db_user(request, user)
            return redirect('home')

    return render(request, 'register.html', {'error': error, 'form_data': form_data})


@require_http_methods(['GET', 'POST'])
def logout_view(request):
    logout_db_user(request)
    return redirect('login')


# ==============================================================================
# HTML SCREEN ROUTES (7 Distinct Functional Windows)
# ==============================================================================


@require_login
def home(request):
    return render(request, 'home.html')


@require_login
def orders_page(request):
    return render(request, 'orders.html')


@require_login
def profile_page(request):
    return render(request, 'profile.html')


@require_login
def operations_page(request):
    return render(request, 'portal.html')


@require_admin_access
def admin_dashboard(request):
    return render(request, 'admin.html')


# ==============================================================================
# LIVE CATALOG & CUSTOMER JSON ENDPOINTS
# ==============================================================================


@require_login
@require_http_methods(['GET'])
def api_catalog(request):
    categories_qs = Category.objects.filter(is_active=True).order_by('sort_order', 'id')
    restaurants_qs = Restaurant.objects.filter(is_active=True).order_by('-rating', 'id')
    items_qs = (
        MenuItem.objects.filter(restaurant__is_active=True)
        .select_related('restaurant')
        .order_by('-is_featured', 'id')
    )
    reviews_qs = (
        Review.objects.filter(restaurant__is_active=True)
        .select_related('customer')
        .order_by('-created_at')[:80]
    )
    addresses_qs = Address.objects.filter(user=request.db_user).order_by('-is_default', 'id')

    cat_icons = {c.name: c.icon for c in categories_qs}
    cat_counts = {}
    rest_dish_counts = {}
    for m in items_qs:
        if m.is_available:
            cat_counts[m.category] = cat_counts.get(m.category, 0) + 1
            rest_dish_counts[m.restaurant_id] = rest_dish_counts.get(m.restaurant_id, 0) + 1

    review_counts = {}
    reviews_list = []
    for rev in reviews_qs:
        review_counts[rev.restaurant_id] = review_counts.get(rev.restaurant_id, 0) + 1
        reviews_list.append(
            {
                'id': rev.id,
                'restaurant_id': rev.restaurant_id,
                'customer_name': rev.customer.full_name,
                'rating': rev.rating,
                'comment': rev.comment or '',
                'created_at': rev.created_at.strftime('%Y-%m-%d %H:%M') if rev.created_at else '',
            }
        )

    categories_data = [
        {
            'id': c.id,
            'name': c.name,
            'icon': c.icon,
            'description': c.description or '',
            'item_count': cat_counts.get(c.name, 0),
        }
        for c in categories_qs
    ]

    restaurants_data = [
        {
            'id': r.id,
            'name': r.name,
            'description': r.description or '',
            'cuisine_type': r.cuisine_type,
            'phone': r.phone or '',
            'email': r.email or '',
            'address': r.address,
            'image_url': r.image_url or '',
            'delivery_eta_mins': r.delivery_eta_mins,
            'delivery_fee': float(r.delivery_fee),
            'min_order_amount': float(r.min_order_amount),
            'rating': float(r.rating),
            'dish_count': rest_dish_counts.get(r.id, 0),
            'review_count': review_counts.get(r.id, 0),
        }
        for r in restaurants_qs
    ]

    menu_data = [
        {
            'id': m.id,
            'restaurant_id': m.restaurant_id,
            'restaurant_name': m.restaurant.name,
            'cuisine_type': m.restaurant.cuisine_type,
            'delivery_eta_mins': m.restaurant.delivery_eta_mins,
            'delivery_fee': float(m.restaurant.delivery_fee),
            'min_order_amount': float(m.restaurant.min_order_amount),
            'title': m.title,
            'description': m.description or '',
            'category': m.category,
            'category_icon': cat_icons.get(m.category, '🍽️'),
            'price': float(m.price),
            'calories': m.calories,
            'prep_time_mins': m.prep_time_mins,
            'image_url': m.image_url or '',
            'is_featured': m.is_featured,
            'is_available': m.is_available,
        }
        for m in items_qs
    ]

    addresses_data = [
        {
            'id': a.id,
            'title': a.title,
            'street_address': a.street_address,
            'city': a.city,
            'postal_code': a.postal_code or '',
            'is_default': a.is_default,
        }
        for a in addresses_qs
    ]

    cuisines = sorted({r['cuisine_type'] for r in restaurants_data})
    return JsonResponse(
        {
            'categories': categories_data,
            'restaurants': restaurants_data,
            'menu_items': menu_data,
            'reviews': reviews_list,
            'addresses': addresses_data,
            'summary': {
                'restaurant_count': len(restaurants_data),
                'cuisine_count': len(cuisines),
                'available_dish_count': sum(1 for m in menu_data if m['is_available']),
            },
        }
    )


def _serialize_order(o: Order) -> dict:
    deliv = getattr(o, 'delivery', None)
    rev = getattr(o, 'review', None)
    return {
        'id': o.id,
        'restaurant_id': o.restaurant_id,
        'restaurant_name': o.restaurant.name,
        'restaurant_cuisine': o.restaurant.cuisine_type,
        'address_title': o.address.title,
        'delivery_address': f'{o.address.street_address}, {o.address.city}',
        'subtotal_amount': float(o.subtotal_amount),
        'delivery_fee': float(o.delivery_fee),
        'discount_amount': float(o.discount_amount),
        'total_amount': float(o.total_amount),
        'status': o.status,
        'payment_method': o.payment_method,
        'payment_status': o.payment_status,
        'special_instructions': o.special_instructions or '',
        'created_at': o.created_at.strftime('%Y-%m-%d %H:%M') if o.created_at else '',
        'items': [
            {
                'id': item.id,
                'menu_item_id': item.menu_item_id,
                'title': item.menu_item.title,
                'quantity': item.quantity,
                'unit_price': float(item.unit_price),
                'subtotal': float(item.subtotal) if item.subtotal is not None else float(item.quantity * item.unit_price),
            }
            for item in o.items.all()
        ],
        'delivery': {
            'id': deliv.id,
            'status': deliv.status,
            'estimated_delivery_minutes': deliv.estimated_delivery_minutes,
            'courier_name': deliv.courier.full_name if deliv.courier else 'Assigning courier...',
            'courier_phone': deliv.courier.phone if (deliv.courier and deliv.courier.phone) else '',
            'pickup_time': deliv.pickup_time.strftime('%Y-%m-%d %H:%M') if deliv.pickup_time else None,
            'delivery_time': deliv.delivery_time.strftime('%Y-%m-%d %H:%M') if deliv.delivery_time else None,
            'notes': deliv.notes or '',
        }
        if deliv
        else None,
        'review': {
            'id': rev.id,
            'rating': rev.rating,
            'comment': rev.comment or '',
            'created_at': rev.created_at.strftime('%Y-%m-%d %H:%M') if rev.created_at else '',
        }
        if rev
        else None,
    }


@require_login
@require_http_methods(['GET', 'POST'])
def api_customer_orders(request):
    if request.method == 'GET':
        orders_qs = (
            Order.objects.filter(customer=request.db_user)
            .select_related('restaurant', 'address', 'delivery__courier', 'review')
            .prefetch_related('items__menu_item')
            .order_by('-created_at', '-id')
        )
        return JsonResponse({'orders': [_serialize_order(o) for o in orders_qs]})

    # POST: Place a real order in Supabase using sp_place_order + order_items trigger
    payload = _json_body(request)
    restaurant_id = payload.get('restaurant_id')
    address_id = payload.get('address_id')
    payment_method = payload.get('payment_method', 'credit_card')
    special_instructions = (payload.get('special_instructions') or '').strip()
    raw_items = payload.get('items') or []

    if payment_method not in ('credit_card', 'cash_on_delivery', 'online_wallet', 'campus_card'):
        return JsonResponse({'error': 'Invalid payment method selected.'}, status=400)
    if not raw_items or not isinstance(raw_items, list):
        return JsonResponse({'error': 'Your cart is empty.'}, status=400)

    restaurant = Restaurant.objects.filter(id=restaurant_id, is_active=True).first()
    if not restaurant:
        return JsonResponse({'error': 'Selected restaurant is unavailable.'}, status=400)

    address = Address.objects.filter(id=address_id, user=request.db_user).first()
    if not address:
        return JsonResponse({'error': 'Please choose or add a valid delivery address.'}, status=400)

    item_ids = [int(i.get('menu_item_id', 0)) for i in raw_items if int(i.get('quantity', 0)) > 0]
    menu_map = {
        m.id: m
        for m in MenuItem.objects.filter(id__in=item_ids, restaurant=restaurant, is_available=True)
    }

    validated_lines = []
    subtotal = Decimal('0.00')
    for entry in raw_items:
        mid = int(entry.get('menu_item_id', 0))
        qty = int(entry.get('quantity', 0))
        if qty <= 0:
            continue
        m = menu_map.get(mid)
        if not m:
            return JsonResponse({'error': 'One or more cart items are unavailable for this restaurant.'}, status=400)
        validated_lines.append((m, qty))
        subtotal += m.price * qty

    if not validated_lines:
        return JsonResponse({'error': 'No valid items in order.'}, status=400)

    if subtotal < restaurant.min_order_amount:
        return JsonResponse(
            {
                'error': f'Minimum order for {restaurant.name} is ₺{restaurant.min_order_amount:.2f} (current items subtotal: ₺{subtotal:.2f}).'
            },
            status=400,
        )

    with transaction.atomic():
        with connection.cursor() as cur:
            cur.execute(
                'CALL sp_place_order(%s, %s, %s, %s, %s, NULL)',
                [request.db_user.id, restaurant.id, address.id, payment_method, special_instructions or None],
            )
            new_order_id = cur.fetchone()[0]

            for menu_item, qty in validated_lines:
                cur.execute(
                    'INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price) VALUES (%s, %s, %s, %s)',
                    [new_order_id, menu_item.id, qty, menu_item.price],
                )

    created_order = (
        Order.objects.select_related('restaurant', 'address', 'delivery__courier', 'review')
        .prefetch_related('items__menu_item')
        .get(id=new_order_id)
    )
    return JsonResponse({'message': f'Order #{new_order_id} placed!', 'order': _serialize_order(created_order)}, status=201)


@require_login
@require_http_methods(['POST'])
def api_customer_cancel_order(request, order_id: int):
    order = Order.objects.filter(id=order_id, customer=request.db_user).first()
    if not order:
        return JsonResponse({'error': 'Order not found.'}, status=404)
    if order.status != 'pending':
        return JsonResponse({'error': 'Only pending orders can be cancelled.'}, status=400)

    order.status = 'cancelled'
    if order.payment_status == 'paid':
        order.payment_status = 'refunded'
    order.updated_at = timezone.now()
    order.save(update_fields=['status', 'payment_status', 'updated_at'])
    return JsonResponse({'message': f'Order #{order.id} cancelled.'})


@require_login
@require_http_methods(['POST'])
def api_customer_create_review(request):
    payload = _json_body(request)
    order_id = payload.get('order_id')
    rating = int(payload.get('rating', 0))
    comment = (payload.get('comment') or '').strip()

    if rating < 1 or rating > 5:
        return JsonResponse({'error': 'Rating must be between 1 and 5 stars.'}, status=400)

    order = Order.objects.filter(id=order_id, customer=request.db_user).first()
    if not order:
        return JsonResponse({'error': 'Order not found.'}, status=404)
    if order.status != 'delivered':
        return JsonResponse({'error': 'You can only review delivered orders.'}, status=400)
    if Review.objects.filter(order=order).exists():
        return JsonResponse({'error': 'A review already exists for this order. Edit it instead.'}, status=400)

    rev = Review.objects.create(
        order=order,
        customer=request.db_user,
        restaurant_id=order.restaurant_id,
        rating=rating,
        comment=comment or None,
        created_at=timezone.now(),
    )
    updated_rest = Restaurant.objects.get(id=order.restaurant_id)
    return JsonResponse(
        {
            'message': 'Thank you for your review!',
            'review': {'id': rev.id, 'rating': rev.rating, 'comment': rev.comment or ''},
            'restaurant_rating': float(updated_rest.rating),
        },
        status=201,
    )


@require_login
@require_http_methods(['PATCH', 'DELETE'])
def api_customer_review_detail(request, review_id: int):
    rev = Review.objects.filter(id=review_id, customer=request.db_user).first()
    if not rev:
        return JsonResponse({'error': 'Review not found.'}, status=404)

    rest_id = rev.restaurant_id
    if request.method == 'DELETE':
        rev.delete()
        updated_rest = Restaurant.objects.get(id=rest_id)
        return JsonResponse({'message': 'Review deleted.', 'restaurant_rating': float(updated_rest.rating)})

    payload = _json_body(request)
    rating = int(payload.get('rating', rev.rating))
    if rating < 1 or rating > 5:
        return JsonResponse({'error': 'Rating must be between 1 and 5 stars.'}, status=400)
    rev.rating = rating
    rev.comment = (payload.get('comment') or '').strip() or None
    rev.save(update_fields=['rating', 'comment'])
    updated_rest = Restaurant.objects.get(id=rest_id)
    return JsonResponse({'message': 'Review updated.', 'restaurant_rating': float(updated_rest.rating)})


@require_login
@require_http_methods(['GET', 'POST'])
def api_customer_addresses(request):
    if request.method == 'GET':
        addrs = Address.objects.filter(user=request.db_user).order_by('-is_default', 'id')
        return JsonResponse(
            {
                'addresses': [
                    {
                        'id': a.id,
                        'title': a.title,
                        'street_address': a.street_address,
                        'city': a.city,
                        'postal_code': a.postal_code or '',
                        'is_default': a.is_default,
                    }
                    for a in addrs
                ]
            }
        )

    payload = _json_body(request)
    title = (payload.get('title') or 'Home').strip()
    street = (payload.get('street_address') or '').strip()
    city = (payload.get('city') or 'Nicosia').strip()
    postal_code = (payload.get('postal_code') or '').strip()
    is_default = bool(payload.get('is_default', False))

    if not street or not city:
        return JsonResponse({'error': 'Street address and city are required.'}, status=400)

    with transaction.atomic():
        has_existing = Address.objects.filter(user=request.db_user).exists()
        if not has_existing:
            is_default = True
        if is_default:
            Address.objects.filter(user=request.db_user, is_default=True).update(is_default=False)
        addr = Address.objects.create(
            user=request.db_user,
            title=title or 'Home',
            street_address=street,
            city=city,
            postal_code=postal_code or None,
            is_default=is_default,
            created_at=timezone.now(),
        )

    return JsonResponse(
        {
            'message': 'Address saved.',
            'address': {
                'id': addr.id,
                'title': addr.title,
                'street_address': addr.street_address,
                'city': addr.city,
                'postal_code': addr.postal_code or '',
                'is_default': addr.is_default,
            },
        },
        status=201,
    )


@require_login
@require_http_methods(['PATCH', 'DELETE'])
def api_customer_address_detail(request, addr_id: int):
    addr = Address.objects.filter(id=addr_id, user=request.db_user).first()
    if not addr:
        return JsonResponse({'error': 'Address not found.'}, status=404)

    if request.method == 'DELETE':
        if Order.objects.filter(address=addr).exists():
            return JsonResponse(
                {'error': 'This address is linked to historical orders. Edit its details or add a new default address instead.'},
                status=400,
            )
        was_default = addr.is_default
        addr.delete()
        if was_default:
            fallback = Address.objects.filter(user=request.db_user).first()
            if fallback:
                fallback.is_default = True
                fallback.save(update_fields=['is_default'])
        return JsonResponse({'message': 'Address removed.'})

    payload = _json_body(request)
    if 'title' in payload:
        addr.title = (payload.get('title') or 'Home').strip()
    if 'street_address' in payload:
        street = (payload.get('street_address') or '').strip()
        if not street:
            return JsonResponse({'error': 'Street address cannot be empty.'}, status=400)
        addr.street_address = street
    if 'city' in payload:
        city = (payload.get('city') or '').strip()
        if not city:
            return JsonResponse({'error': 'City cannot be empty.'}, status=400)
        addr.city = city
    if 'postal_code' in payload:
        addr.postal_code = (payload.get('postal_code') or '').strip() or None

    with transaction.atomic():
        if payload.get('is_default') is True:
            Address.objects.filter(user=request.db_user, is_default=True).exclude(id=addr.id).update(is_default=False)
            addr.is_default = True
        addr.save()

    return JsonResponse({'message': 'Address updated.'})


@require_login
@require_http_methods(['GET', 'PATCH'])
def api_customer_profile(request):
    user = request.db_user
    if request.method == 'GET':
        stats = {
            'total_orders': 0,
            'delivered_orders': 0,
            'lifetime_spend': 0.0,
            'avg_order_value': 0.0,
            'favorite_cuisine': 'None',
        }
        with connection.cursor() as cur:
            cur.execute('SELECT * FROM fn_get_customer_lifetime_stats(%s)', [user.id])
            row = cur.fetchone()
            if row:
                stats = {
                    'total_orders': int(row[2] or 0),
                    'delivered_orders': int(row[3] or 0),
                    'lifetime_spend': float(row[4] or 0),
                    'avg_order_value': float(row[5] or 0),
                    'favorite_cuisine': row[6] or 'None',
                }

        return JsonResponse(
            {
                'profile': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                    'full_name': user.full_name,
                    'phone': user.phone or '',
                    'role': user.role,
                    'created_at': user.created_at.strftime('%Y-%m-%d') if user.created_at else '',
                },
                'stats': stats,
            }
        )

    payload = _json_body(request)
    full_name = (payload.get('full_name') or user.full_name).strip()
    username = (payload.get('username') or user.username).strip().lower()
    email = (payload.get('email') or user.email).strip().lower()
    phone = (payload.get('phone') or '').strip()

    if not full_name or not username or not email:
        return JsonResponse({'error': 'Full name, username, and email cannot be empty.'}, status=400)
    if User.objects.filter(username__iexact=username).exclude(id=user.id).exists():
        return JsonResponse({'error': 'Username is already taken by another user.'}, status=400)
    if User.objects.filter(email__iexact=email).exclude(id=user.id).exists():
        return JsonResponse({'error': 'Email is already registered to another user.'}, status=400)

    new_password = payload.get('new_password', '')
    if new_password:
        current_password = payload.get('current_password', '')
        if not verify_user_password(current_password, user.password_hash):
            return JsonResponse({'error': 'Current password is incorrect.'}, status=400)
        if len(new_password) < 6:
            return JsonResponse({'error': 'New password must be at least 6 characters.'}, status=400)
        user.password_hash = hash_user_password(new_password)

    user.full_name = full_name
    user.username = username
    user.email = email
    user.phone = phone or None
    user.updated_at = timezone.now()
    user.save()
    return JsonResponse({'message': 'Profile updated successfully.'})


# ==============================================================================
# OWNER KITCHEN & COURIER DISPATCH OPERATIONS ENDPOINTS
# ==============================================================================


@require_login
@require_http_methods(['GET'])
def api_owner_overview(request):
    if not request.db_perms.get('can_manage_restaurants'):
        return JsonResponse({'error': 'Restaurant owner/staff access required.'}, status=403)

    if request.db_perms.get('is_admin'):
        rests = Restaurant.objects.all().order_by('id')
    else:
        rests = Restaurant.objects.filter(owner=request.db_user).order_by('id')

    rest_ids = [r.id for r in rests]
    items = MenuItem.objects.filter(restaurant_id__in=rest_ids).order_by('restaurant_id', 'id')
    orders = (
        Order.objects.filter(restaurant_id__in=rest_ids)
        .select_related('customer', 'restaurant', 'address', 'delivery__courier')
        .prefetch_related('items__menu_item')
        .order_by('-created_at')[:40]
    )
    categories = list(Category.objects.values_list('name', flat=True).order_by('sort_order', 'name'))

    return JsonResponse(
        {
            'categories': categories,
            'restaurants': [
                {
                    'id': r.id,
                    'name': r.name,
                    'cuisine_type': r.cuisine_type,
                    'description': r.description or '',
                    'phone': r.phone or '',
                    'address': r.address,
                    'image_url': r.image_url or '',
                    'delivery_eta_mins': r.delivery_eta_mins,
                    'delivery_fee': float(r.delivery_fee),
                    'min_order_amount': float(r.min_order_amount),
                    'rating': float(r.rating),
                    'is_active': r.is_active,
                }
                for r in rests
            ],
            'menu_items': [
                {
                    'id': m.id,
                    'restaurant_id': m.restaurant_id,
                    'title': m.title,
                    'description': m.description or '',
                    'category': m.category,
                    'price': float(m.price),
                    'calories': m.calories,
                    'prep_time_mins': m.prep_time_mins,
                    'image_url': m.image_url or '',
                    'is_featured': m.is_featured,
                    'is_available': m.is_available,
                }
                for m in items
            ],
            'orders': [_serialize_order(o) | {'customer_name': o.customer.full_name, 'customer_phone': o.customer.phone or ''} for o in orders],
        }
    )


@require_login
@require_http_methods(['PATCH'])
def api_owner_update_restaurant(request, rest_id: int):
    if not request.db_perms.get('can_manage_restaurants'):
        return JsonResponse({'error': 'Owner access required.'}, status=403)
    qs = Restaurant.objects.filter(id=rest_id)
    if not request.db_perms.get('is_admin'):
        qs = qs.filter(owner=request.db_user)
    rest = qs.first()
    if not rest:
        return JsonResponse({'error': 'Restaurant not found.'}, status=404)

    data = _json_body(request)
    for field in ('name', 'cuisine_type', 'description', 'phone', 'address', 'image_url'):
        if field in data:
            setattr(rest, field, (data[field] or '').strip() or None if field in ('description', 'phone', 'image_url') else (data[field] or '').strip())
    if 'delivery_eta_mins' in data:
        rest.delivery_eta_mins = max(1, int(data['delivery_eta_mins']))
    if 'delivery_fee' in data:
        rest.delivery_fee = max(Decimal('0.00'), Decimal(str(data['delivery_fee'])))
    if 'min_order_amount' in data:
        rest.min_order_amount = max(Decimal('0.00'), Decimal(str(data['min_order_amount'])))
    if 'is_active' in data:
        rest.is_active = bool(data['is_active'])
    rest.save()
    return JsonResponse({'message': f'{rest.name} updated.'})


@require_login
@require_http_methods(['POST'])
def api_owner_create_item(request):
    if not request.db_perms.get('can_manage_restaurants'):
        return JsonResponse({'error': 'Owner access required.'}, status=403)
    data = _json_body(request)
    rest_id = data.get('restaurant_id')
    qs = Restaurant.objects.filter(id=rest_id)
    if not request.db_perms.get('is_admin'):
        qs = qs.filter(owner=request.db_user)
    rest = qs.first()
    if not rest:
        return JsonResponse({'error': 'Restaurant not found or unauthorized.'}, status=403)

    title = (data.get('title') or '').strip()
    if not title:
        return JsonResponse({'error': 'Dish title is required.'}, status=400)

    try:
        price = Decimal(str(data.get('price', '0')))
        if price < 0:
            raise InvalidOperation
    except InvalidOperation:
        return JsonResponse({'error': 'Valid non-negative price required.'}, status=400)

    item = MenuItem.objects.create(
        restaurant=rest,
        title=title,
        description=(data.get('description') or '').strip() or None,
        category=data.get('category') or 'Burgers',
        price=price,
        calories=max(0, int(data.get('calories', 450))),
        prep_time_mins=max(1, int(data.get('prep_time_mins', 15))),
        image_url=(data.get('image_url') or '').strip() or None,
        is_featured=bool(data.get('is_featured', False)),
        is_available=bool(data.get('is_available', True)),
        created_at=timezone.now(),
    )
    return JsonResponse({'message': f'Added {item.title} to menu.', 'id': item.id}, status=201)


@require_login
@require_http_methods(['PATCH', 'DELETE'])
def api_owner_item_detail(request, item_id: int):
    if not request.db_perms.get('can_manage_restaurants'):
        return JsonResponse({'error': 'Owner access required.'}, status=403)
    qs = MenuItem.objects.select_related('restaurant').filter(id=item_id)
    if not request.db_perms.get('is_admin'):
        qs = qs.filter(restaurant__owner=request.db_user)
    item = qs.first()
    if not item:
        return JsonResponse({'error': 'Menu item not found.'}, status=404)

    if request.method == 'DELETE':
        try:
            item.delete()
            return JsonResponse({'message': 'Menu item deleted.'})
        except IntegrityError:
            item.is_available = False
            item.save(update_fields=['is_available'])
            return JsonResponse(
                {'message': 'Dish appears in past order records, so it was marked Unavailable instead of deleted.'}
            )

    data = _json_body(request)
    if 'title' in data and (data['title'] or '').strip():
        item.title = data['title'].strip()
    if 'description' in data:
        item.description = (data['description'] or '').strip() or None
    if 'category' in data and data['category']:
        item.category = data['category']
    if 'price' in data:
        item.price = max(Decimal('0.00'), Decimal(str(data['price'])))
    if 'calories' in data:
        item.calories = max(0, int(data['calories']))
    if 'prep_time_mins' in data:
        item.prep_time_mins = max(1, int(data['prep_time_mins']))
    if 'image_url' in data:
        item.image_url = (data['image_url'] or '').strip() or None
    if 'is_featured' in data:
        item.is_featured = bool(data['is_featured'])
    if 'is_available' in data:
        item.is_available = bool(data['is_available'])
    item.save()
    return JsonResponse({'message': 'Menu item updated.'})


@require_login
@require_http_methods(['PATCH'])
def api_owner_order_status(request, order_id: int):
    if not request.db_perms.get('can_manage_restaurants'):
        return JsonResponse({'error': 'Owner access required.'}, status=403)
    qs = Order.objects.filter(id=order_id)
    if not request.db_perms.get('is_admin'):
        qs = qs.filter(restaurant__owner=request.db_user)
    order = qs.first()
    if not order:
        return JsonResponse({'error': 'Order not found.'}, status=404)

    new_status = _json_body(request).get('status')
    if new_status not in ('pending', 'preparing', 'on_the_way', 'delivered', 'cancelled'):
        return JsonResponse({'error': 'Invalid status.'}, status=400)
    order.status = new_status
    order.updated_at = timezone.now()
    order.save(update_fields=['status', 'updated_at'])
    return JsonResponse({'message': f'Order #{order.id} updated to {new_status}.'})


@require_login
@require_http_methods(['GET'])
def api_courier_overview(request):
    if not request.db_perms.get('can_deliver'):
        return JsonResponse({'error': 'Courier access required.'}, status=403)

    with connection.cursor() as cur:
        cur.execute('SELECT * FROM vw_courier_active_deliveries ORDER BY delivery_id DESC')
        cols = [c[0] for c in cur.description]
        active = [dict(zip(cols, row)) for row in cur.fetchall()]

    for row in active:
        if row.get('pickup_time'):
            row['pickup_time'] = row['pickup_time'].strftime('%Y-%m-%d %H:%M')
        if row.get('total_amount') is not None:
            row['total_amount'] = float(row['total_amount'])

    history_qs = (
        Delivery.objects.filter(status='delivered')
        .select_related('order__restaurant', 'order__customer', 'courier')
        .order_by('-delivery_time', '-id')
    )
    if not request.db_perms.get('is_admin'):
        history_qs = history_qs.filter(courier=request.db_user)

    history = [
        {
            'delivery_id': d.id,
            'order_id': d.order_id,
            'restaurant_name': d.order.restaurant.name,
            'customer_name': d.order.customer.full_name,
            'courier_name': d.courier.full_name if d.courier else '—',
            'total_amount': float(d.order.total_amount),
            'delivery_time': d.delivery_time.strftime('%Y-%m-%d %H:%M') if d.delivery_time else '',
            'notes': d.notes or '',
        }
        for d in history_qs[:20]
    ]

    return JsonResponse({'active_deliveries': active, 'completed_deliveries': history})


@require_login
@require_http_methods(['PATCH'])
def api_courier_update_delivery(request, deliv_id: int):
    if not request.db_perms.get('can_deliver'):
        return JsonResponse({'error': 'Courier access required.'}, status=403)

    deliv = Delivery.objects.select_related('order').filter(id=deliv_id).first()
    if not deliv:
        return JsonResponse({'error': 'Delivery not found.'}, status=404)

    data = _json_body(request)
    action = data.get('action')
    notes = (data.get('notes') or '').strip()
    now = timezone.now()

    if action == 'claim':
        deliv.courier = request.db_user
        if notes:
            deliv.notes = notes
        deliv.save()
        return JsonResponse({'message': f'Delivery #{deliv.id} claimed.'})

    if action == 'picked_up':
        deliv.courier = deliv.courier or request.db_user
        deliv.status = 'picked_up'
        deliv.pickup_time = deliv.pickup_time or now
        if notes:
            deliv.notes = notes
        deliv.save()
        return JsonResponse({'message': f'Order #{deliv.order_id} marked picked up.'})

    if action == 'in_transit':
        deliv.courier = deliv.courier or request.db_user
        deliv.status = 'in_transit'
        deliv.pickup_time = deliv.pickup_time or now
        if notes:
            deliv.notes = notes
        deliv.save()
        deliv.order.status = 'on_the_way'
        deliv.order.updated_at = now
        deliv.order.save(update_fields=['status', 'updated_at'])
        return JsonResponse({'message': f'Order #{deliv.order_id} is now on the way.'})

    if action == 'complete':
        courier_id = deliv.courier_id or request.db_user.id
        with transaction.atomic():
            with connection.cursor() as cur:
                cur.execute(
                    'CALL sp_complete_delivery(%s, %s, %s)',
                    [deliv.order_id, courier_id, notes or 'Delivered directly to customer.'],
                )
        return JsonResponse({'message': f'Order #{deliv.order_id} completed via sp_complete_delivery!'})

    return JsonResponse({'error': 'Unsupported delivery action.'}, status=400)
