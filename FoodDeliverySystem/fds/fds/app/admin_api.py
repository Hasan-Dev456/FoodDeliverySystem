import json
from datetime import datetime
from decimal import Decimal
from pathlib import Path

import sqlparse
from django.db import DatabaseError, IntegrityError, connection, transaction
from django.db.models import Avg, Count, Sum
from django.http import JsonResponse
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views.decorators.http import require_http_methods

from fds.app.auth_utils import hash_user_password, require_admin_access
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
    UserGroup,
)


def _body(request) -> dict:
    if not request.body:
        return {}
    try:
        return json.loads(request.body.decode('utf-8'))
    except json.JSONDecodeError:
        return {}


def _fmt_dt(dt) -> str | None:
    if not dt:
        return None
    if isinstance(dt, str):
        return dt
    return dt.strftime('%Y-%m-%d %H:%M')


def _fmt_dt_input(dt) -> str:
    if not dt:
        return ''
    if isinstance(dt, str):
        return dt[:16]
    return dt.strftime('%Y-%m-%dT%H:%M')


def _parse_dt(val):
    if not val:
        return None
    if isinstance(val, datetime):
        return val
    dt = parse_datetime(str(val).strip())
    if dt and timezone.is_naive(dt):
        dt = timezone.make_aware(dt)
    return dt


def _clean_cell(val):
    if isinstance(val, Decimal):
        return float(val)
    if isinstance(val, datetime):
        return val.strftime('%Y-%m-%d %H:%M')
    return val


def _to_bool(val, default=False) -> bool:
    if val is None:
        return default
    if isinstance(val, bool):
        return val
    return str(val).strip().lower() in ('1', 'true', 'yes', 'on')


# ==============================================================================
# 1. EXECUTIVE OVERVIEW, LIVE CHARTS & REFERENCE LOOKUPS
# ==============================================================================


@require_admin_access
@require_http_methods(['GET'])
def api_admin_overview(request):
    non_cancelled_orders = Order.objects.exclude(status='cancelled')
    agg = non_cancelled_orders.aggregate(
        gross=Sum('total_amount'),
        avg_ticket=Avg('total_amount'),
    )
    paid_rev = Order.objects.filter(payment_status='paid').exclude(status='cancelled').aggregate(s=Sum('total_amount'))['s'] or Decimal('0.00')
    avg_rating = Review.objects.aggregate(a=Avg('rating'))['a'] or Decimal('5.00')

    kpis = {
        'gross_revenue': float(agg['gross'] or 0),
        'paid_revenue': float(paid_rev),
        'avg_ticket': float(agg['avg_ticket'] or 0),
        'total_orders': Order.objects.count(),
        'active_orders': Order.objects.filter(status__in=['pending', 'preparing', 'on_the_way']).count(),
        'delivered_orders': Order.objects.filter(status='delivered').count(),
        'cancelled_orders': Order.objects.filter(status='cancelled').count(),
        'total_restaurants': Restaurant.objects.count(),
        'active_restaurants': Restaurant.objects.filter(is_active=True).count(),
        'total_menu_items': MenuItem.objects.count(),
        'available_menu_items': MenuItem.objects.filter(is_available=True).count(),
        'total_categories': Category.objects.count(),
        'total_users': User.objects.count(),
        'total_customers': User.objects.filter(role='customer').count(),
        'total_owners': User.objects.filter(role='owner').count(),
        'total_couriers': User.objects.filter(role='courier').count(),
        'total_reviews': Review.objects.count(),
        'avg_platform_rating': round(float(avg_rating), 2),
    }

    with connection.cursor() as cur:
        cur.execute(
            """
            SELECT
                TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day,
                COUNT(id) AS order_count,
                COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
            FROM orders
            GROUP BY DATE_TRUNC('day', created_at)
            ORDER BY day ASC
            LIMIT 14
            """
        )
        daily_trend = [
            {'date': r[0], 'orders': int(r[1]), 'revenue': float(r[2])}
            for r in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT m.title, COALESCE(SUM(oi.quantity), 0) AS units, COALESCE(SUM(oi.subtotal), 0) AS sales
            FROM menu_items m
            INNER JOIN order_items oi ON oi.menu_item_id = m.id
            INNER JOIN orders o ON o.id = oi.order_id
            WHERE o.status != 'cancelled'
            GROUP BY m.id, m.title
            ORDER BY units DESC, sales DESC
            LIMIT 8
            """
        )
        top_dishes = [
            {'title': r[0], 'units': int(r[1]), 'sales': float(r[2])}
            for r in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT status, COUNT(*) FROM orders GROUP BY status ORDER BY COUNT(*) DESC
            """
        )
        status_breakdown = [{'status': r[0], 'count': int(r[1])} for r in cur.fetchall()]

        cur.execute(
            """
            SELECT r.name, COALESCE(SUM(o.total_amount), 0) AS rev, COUNT(o.id) AS cnt
            FROM restaurants r
            LEFT JOIN orders o ON o.restaurant_id = r.id AND o.status != 'cancelled'
            GROUP BY r.id, r.name
            ORDER BY rev DESC
            """
        )
        restaurant_revenue = [
            {'name': r[0], 'revenue': float(r[1]), 'orders': int(r[2])}
            for r in cur.fetchall()
        ]

    lookups = {
        'user_groups': list(UserGroup.objects.values('id', 'code', 'name').order_by('id')),
        'users': [
            {
                'id': u.id,
                'label': f'#{u.id} {u.full_name} (@{u.username} · {u.role})',
                'full_name': u.full_name,
                'username': u.username,
                'role': u.role,
            }
            for u in User.objects.all().order_by('id')
        ],
        'restaurants': [
            {'id': r.id, 'name': r.name, 'owner_id': r.owner_id, 'delivery_fee': float(r.delivery_fee)}
            for r in Restaurant.objects.all().order_by('id')
        ],
        'categories': list(Category.objects.values('id', 'name', 'icon').order_by('sort_order', 'id')),
        'menu_items': [
            {
                'id': m.id,
                'title': m.title,
                'restaurant_id': m.restaurant_id,
                'restaurant_name': m.restaurant.name,
                'price': float(m.price),
            }
            for m in MenuItem.objects.select_related('restaurant').order_by('restaurant_id', 'id')
        ],
        'addresses': [
            {
                'id': a.id,
                'user_id': a.user_id,
                'label': f'#{a.id} [{a.user.full_name}] {a.title}: {a.street_address}, {a.city}',
            }
            for a in Address.objects.select_related('user').order_by('id')
        ],
        'orders': [
            {
                'id': o.id,
                'customer_id': o.customer_id,
                'restaurant_id': o.restaurant_id,
                'label': f'Order #{o.id} — {o.customer.full_name} @ {o.restaurant.name} (₺{o.total_amount})',
            }
            for o in Order.objects.select_related('customer', 'restaurant').order_by('-id')
        ],
    }

    return JsonResponse(
        {
            'kpis': kpis,
            'charts': {
                'daily_trend': daily_trend,
                'top_dishes': top_dishes,
                'status_breakdown': status_breakdown,
                'restaurant_revenue': restaurant_revenue,
            },
            'lookups': lookups,
        }
    )


# ==============================================================================
# 2. SERIALIZERS FOR ALL 10 TABLES
# ==============================================================================


def _serialize_table_rows(table_name: str) -> list[dict]:
    if table_name == 'users':
        return [
            {
                'id': u.id,
                'username': u.username,
                'email': u.email,
                'full_name': u.full_name,
                'phone': u.phone or '',
                'role': u.role,
                'is_active': u.is_active,
                'last_login': _fmt_dt(u.last_login) or 'Never',
                'created_at': _fmt_dt(u.created_at) or '',
            }
            for u in User.objects.all().order_by('id')
        ]

    if table_name == 'user_groups':
        counts = dict(User.objects.values_list('role').annotate(c=Count('id')))
        return [
            {
                'id': g.id,
                'code': g.code,
                'name': g.name,
                'description': g.description or '',
                'can_access_admin': g.can_access_admin,
                'can_manage_restaurants': g.can_manage_restaurants,
                'can_deliver': g.can_deliver,
                'can_order': g.can_order,
                'member_count': counts.get(g.code, 0),
                'created_at': _fmt_dt(g.created_at) or '',
            }
            for g in UserGroup.objects.all().order_by('id')
        ]

    if table_name == 'restaurants':
        dish_counts = dict(MenuItem.objects.values_list('restaurant_id').annotate(c=Count('id')))
        order_counts = dict(Order.objects.values_list('restaurant_id').annotate(c=Count('id')))
        return [
            {
                'id': r.id,
                'owner_id': r.owner_id,
                'owner_name': r.owner.full_name,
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
                'is_active': r.is_active,
                'dish_count': dish_counts.get(r.id, 0),
                'order_count': order_counts.get(r.id, 0),
                'created_at': _fmt_dt(r.created_at) or '',
            }
            for r in Restaurant.objects.select_related('owner').order_by('id')
        ]

    if table_name == 'categories':
        counts = dict(MenuItem.objects.values_list('category').annotate(c=Count('id')))
        return [
            {
                'id': c.id,
                'name': c.name,
                'icon': c.icon,
                'description': c.description or '',
                'sort_order': c.sort_order,
                'is_active': c.is_active,
                'dish_count': counts.get(c.name, 0),
                'created_at': _fmt_dt(c.created_at) or '',
            }
            for c in Category.objects.all().order_by('sort_order', 'id')
        ]

    if table_name == 'menu_items':
        return [
            {
                'id': m.id,
                'restaurant_id': m.restaurant_id,
                'restaurant_name': m.restaurant.name,
                'title': m.title,
                'description': m.description or '',
                'category': m.category,
                'price': float(m.price),
                'calories': m.calories,
                'prep_time_mins': m.prep_time_mins,
                'image_url': m.image_url or '',
                'is_featured': m.is_featured,
                'is_available': m.is_available,
                'created_at': _fmt_dt(m.created_at) or '',
            }
            for m in MenuItem.objects.select_related('restaurant').order_by('restaurant_id', 'id')
        ]

    if table_name == 'addresses':
        return [
            {
                'id': a.id,
                'user_id': a.user_id,
                'user_name': a.user.full_name,
                'title': a.title,
                'street_address': a.street_address,
                'city': a.city,
                'postal_code': a.postal_code or '',
                'is_default': a.is_default,
                'created_at': _fmt_dt(a.created_at) or '',
            }
            for a in Address.objects.select_related('user').order_by('id')
        ]

    if table_name == 'orders':
        item_counts = dict(OrderItem.objects.values_list('order_id').annotate(c=Count('id')))
        return [
            {
                'id': o.id,
                'customer_id': o.customer_id,
                'customer_name': o.customer.full_name,
                'restaurant_id': o.restaurant_id,
                'restaurant_name': o.restaurant.name,
                'address_id': o.address_id,
                'address_summary': f'{o.address.title}: {o.address.street_address}, {o.address.city}',
                'subtotal_amount': float(o.subtotal_amount),
                'delivery_fee': float(o.delivery_fee),
                'discount_amount': float(o.discount_amount),
                'total_amount': float(o.total_amount),
                'status': o.status,
                'payment_method': o.payment_method,
                'payment_status': o.payment_status,
                'special_instructions': o.special_instructions or '',
                'line_count': item_counts.get(o.id, 0),
                'created_at': _fmt_dt(o.created_at) or '',
                'updated_at': _fmt_dt(o.updated_at) or '',
            }
            for o in Order.objects.select_related('customer', 'restaurant', 'address').order_by('-id')
        ]

    if table_name == 'order_items':
        return [
            {
                'id': oi.id,
                'order_id': oi.order_id,
                'customer_name': oi.order.customer.full_name,
                'restaurant_name': oi.order.restaurant.name,
                'menu_item_id': oi.menu_item_id,
                'dish_title': oi.menu_item.title,
                'quantity': oi.quantity,
                'unit_price': float(oi.unit_price),
                'subtotal': float(oi.subtotal) if oi.subtotal is not None else float(oi.quantity * oi.unit_price),
            }
            for oi in OrderItem.objects.select_related('order__customer', 'order__restaurant', 'menu_item').order_by('-order_id', 'id')
        ]

    if table_name == 'deliveries':
        return [
            {
                'id': d.id,
                'order_id': d.order_id,
                'restaurant_name': d.order.restaurant.name,
                'customer_name': d.order.customer.full_name,
                'courier_id': d.courier_id,
                'courier_name': d.courier.full_name if d.courier else 'Unassigned',
                'status': d.status,
                'estimated_delivery_minutes': d.estimated_delivery_minutes or 30,
                'pickup_time': _fmt_dt(d.pickup_time) or '',
                'pickup_time_input': _fmt_dt_input(d.pickup_time),
                'delivery_time': _fmt_dt(d.delivery_time) or '',
                'delivery_time_input': _fmt_dt_input(d.delivery_time),
                'notes': d.notes or '',
                'created_at': _fmt_dt(d.created_at) or '',
            }
            for d in Delivery.objects.select_related('order__restaurant', 'order__customer', 'courier').order_by('-id')
        ]

    if table_name == 'reviews':
        return [
            {
                'id': rev.id,
                'order_id': rev.order_id,
                'customer_id': rev.customer_id,
                'customer_name': rev.customer.full_name,
                'restaurant_id': rev.restaurant_id,
                'restaurant_name': rev.restaurant.name,
                'rating': rev.rating,
                'comment': rev.comment or '',
                'created_at': _fmt_dt(rev.created_at) or '',
            }
            for rev in Review.objects.select_related('customer', 'restaurant').order_by('-id')
        ]

    raise ValueError(f'Unknown table: {table_name}')


# ==============================================================================
# 3. UNIVERSAL ADMIN COLLECTION ENDPOINT (GET / POST)
# ==============================================================================


@require_admin_access
@require_http_methods(['GET', 'POST'])
def api_admin_table_collection(request, table_name: str):
    supported = {
        'users',
        'user_groups',
        'restaurants',
        'categories',
        'menu_items',
        'addresses',
        'orders',
        'order_items',
        'deliveries',
        'reviews',
    }
    if table_name not in supported:
        return JsonResponse({'error': f'Unknown table "{table_name}".'}, status=404)

    if request.method == 'GET':
        return JsonResponse({'rows': _serialize_table_rows(table_name)})

    data = _body(request)
    now = timezone.now()

    try:
        with transaction.atomic():
            if table_name == 'user_groups':
                code = (data.get('code') or '').strip().lower()
                name = (data.get('name') or '').strip()
                if not code or not name:
                    return JsonResponse({'error': 'Group code and name are required.'}, status=400)
                obj = UserGroup.objects.create(
                    code=code,
                    name=name,
                    description=(data.get('description') or '').strip() or None,
                    can_access_admin=_to_bool(data.get('can_access_admin'), False),
                    can_manage_restaurants=_to_bool(data.get('can_manage_restaurants'), False),
                    can_deliver=_to_bool(data.get('can_deliver'), False),
                    can_order=_to_bool(data.get('can_order'), True),
                    created_at=now,
                )
                return JsonResponse({'message': f'User group "{obj.name}" created.', 'id': obj.id}, status=201)

            if table_name == 'users':
                username = (data.get('username') or '').strip().lower()
                email = (data.get('email') or '').strip().lower()
                full_name = (data.get('full_name') or '').strip()
                raw_pw = data.get('password') or 'Test1234!'
                if not username or not email or not full_name:
                    return JsonResponse({'error': 'Full name, username, and email are required.'}, status=400)
                obj = User.objects.create(
                    username=username,
                    email=email,
                    password_hash=hash_user_password(raw_pw),
                    full_name=full_name,
                    phone=(data.get('phone') or '').strip() or None,
                    role=data.get('role') or 'customer',
                    is_active=_to_bool(data.get('is_active'), True),
                    created_at=now,
                    updated_at=now,
                )
                return JsonResponse({'message': f'User "{obj.full_name}" created.', 'id': obj.id}, status=201)

            if table_name == 'restaurants':
                owner_id = int(data.get('owner_id'))
                owner = User.objects.get(id=owner_id)
                if _to_bool(data.get('auto_promote_owner'), True) and owner.role not in ('owner', 'admin'):
                    owner.role = 'owner'
                    owner.updated_at = now
                    owner.save(update_fields=['role', 'updated_at'])

                obj = Restaurant.objects.create(
                    owner=owner,
                    name=(data.get('name') or '').strip(),
                    description=(data.get('description') or '').strip() or None,
                    cuisine_type=(data.get('cuisine_type') or 'Fast Food').strip(),
                    phone=(data.get('phone') or '').strip() or None,
                    email=(data.get('email') or '').strip() or None,
                    address=(data.get('address') or '').strip(),
                    image_url=(data.get('image_url') or '').strip() or None,
                    delivery_eta_mins=max(1, int(data.get('delivery_eta_mins') or 25)),
                    delivery_fee=max(Decimal('0.00'), Decimal(str(data.get('delivery_fee') or '20'))),
                    min_order_amount=max(Decimal('0.00'), Decimal(str(data.get('min_order_amount') or '100'))),
                    rating=min(Decimal('5.00'), max(Decimal('1.00'), Decimal(str(data.get('rating') or '5.00')))),
                    is_active=_to_bool(data.get('is_active'), True),
                    created_at=now,
                )
                return JsonResponse({'message': f'Restaurant "{obj.name}" created.', 'id': obj.id}, status=201)

            if table_name == 'categories':
                name = (data.get('name') or '').strip()
                if not name:
                    return JsonResponse({'error': 'Category name is required.'}, status=400)
                obj = Category.objects.create(
                    name=name,
                    icon=(data.get('icon') or '🍽️').strip() or '🍽️',
                    description=(data.get('description') or '').strip() or None,
                    sort_order=int(data.get('sort_order') or 0),
                    is_active=_to_bool(data.get('is_active'), True),
                    created_at=now,
                )
                return JsonResponse({'message': f'Category "{obj.name}" created.', 'id': obj.id}, status=201)

            if table_name == 'menu_items':
                obj = MenuItem.objects.create(
                    restaurant_id=int(data['restaurant_id']),
                    title=(data.get('title') or '').strip(),
                    description=(data.get('description') or '').strip() or None,
                    category=(data.get('category') or 'Burgers').strip(),
                    price=max(Decimal('0.00'), Decimal(str(data.get('price') or '0'))),
                    calories=max(0, int(data.get('calories') or 450)),
                    prep_time_mins=max(1, int(data.get('prep_time_mins') or 15)),
                    image_url=(data.get('image_url') or '').strip() or None,
                    is_featured=_to_bool(data.get('is_featured'), False),
                    is_available=_to_bool(data.get('is_available'), True),
                    created_at=now,
                )
                return JsonResponse({'message': f'Menu item "{obj.title}" created.', 'id': obj.id}, status=201)

            if table_name == 'addresses':
                user_id = int(data['user_id'])
                is_def = _to_bool(data.get('is_default'), False)
                if is_def:
                    Address.objects.filter(user_id=user_id, is_default=True).update(is_default=False)
                obj = Address.objects.create(
                    user_id=user_id,
                    title=(data.get('title') or 'Home').strip(),
                    street_address=(data.get('street_address') or '').strip(),
                    city=(data.get('city') or 'Nicosia').strip(),
                    postal_code=(data.get('postal_code') or '').strip() or None,
                    is_default=is_def,
                    created_at=now,
                )
                return JsonResponse({'message': f'Address #{obj.id} created.', 'id': obj.id}, status=201)

            if table_name == 'orders':
                sub = max(Decimal('0.00'), Decimal(str(data.get('subtotal_amount') or '0')))
                fee = max(Decimal('0.00'), Decimal(str(data.get('delivery_fee') or '0')))
                disc = max(Decimal('0.00'), Decimal(str(data.get('discount_amount') or '0')))
                tot_raw = data.get('total_amount')
                tot = (
                    max(Decimal('0.00'), Decimal(str(tot_raw)))
                    if tot_raw not in (None, '')
                    else max(Decimal('0.00'), sub + fee - disc)
                )
                obj = Order.objects.create(
                    customer_id=int(data['customer_id']),
                    restaurant_id=int(data['restaurant_id']),
                    address_id=int(data['address_id']),
                    subtotal_amount=sub,
                    delivery_fee=fee,
                    discount_amount=disc,
                    total_amount=tot,
                    status=data.get('status') or 'pending',
                    payment_method=data.get('payment_method') or 'credit_card',
                    payment_status=data.get('payment_status') or 'paid',
                    special_instructions=(data.get('special_instructions') or '').strip() or None,
                    created_at=now,
                    updated_at=now,
                )
                Delivery.objects.get_or_create(
                    order=obj,
                    defaults={
                        'status': 'delivered' if obj.status == 'delivered' else 'assigned',
                        'estimated_delivery_minutes': 25,
                        'created_at': now,
                    },
                )
                return JsonResponse({'message': f'Order #{obj.id} created.', 'id': obj.id}, status=201)

            if table_name == 'order_items':
                menu_item = MenuItem.objects.get(id=int(data['menu_item_id']))
                u_price = (
                    Decimal(str(data['unit_price']))
                    if data.get('unit_price') not in (None, '')
                    else menu_item.price
                )
                qty = max(1, int(data.get('quantity') or 1))
                with connection.cursor() as cur:
                    cur.execute(
                        'INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price) VALUES (%s, %s, %s, %s) RETURNING id',
                        [int(data['order_id']), menu_item.id, qty, u_price],
                    )
                    new_id = cur.fetchone()[0]
                return JsonResponse({'message': f'Order line item #{new_id} added.', 'id': new_id}, status=201)

            if table_name == 'deliveries':
                courier_val = data.get('courier_id')
                courier_id = int(courier_val) if courier_val not in (None, '', 'null', 0, '0') else None
                obj = Delivery.objects.create(
                    order_id=int(data['order_id']),
                    courier_id=courier_id,
                    status=data.get('status') or 'assigned',
                    estimated_delivery_minutes=max(1, int(data.get('estimated_delivery_minutes') or 30)),
                    pickup_time=_parse_dt(data.get('pickup_time')),
                    delivery_time=_parse_dt(data.get('delivery_time')),
                    notes=(data.get('notes') or '').strip() or None,
                    created_at=now,
                )
                return JsonResponse({'message': f'Delivery #{obj.id} created.', 'id': obj.id}, status=201)

            if table_name == 'reviews':
                order = Order.objects.get(id=int(data['order_id']))
                customer_id = int(data.get('customer_id') or order.customer_id)
                restaurant_id = int(data.get('restaurant_id') or order.restaurant_id)
                obj = Review.objects.create(
                    order=order,
                    customer_id=customer_id,
                    restaurant_id=restaurant_id,
                    rating=min(5, max(1, int(data.get('rating') or 5))),
                    comment=(data.get('comment') or '').strip() or None,
                    created_at=now,
                )
                return JsonResponse({'message': f'Review #{obj.id} created.', 'id': obj.id}, status=201)

    except (IntegrityError, DatabaseError, ValueError, KeyError, User.DoesNotExist, MenuItem.DoesNotExist, Order.DoesNotExist) as exc:
        return JsonResponse({'error': str(exc)}, status=400)


# ==============================================================================
# 4. UNIVERSAL ADMIN RECORD DETAIL ENDPOINT (PATCH / DELETE + FORCE CASCADE)
# ==============================================================================


@require_admin_access
@require_http_methods(['PATCH', 'DELETE'])
def api_admin_table_detail(request, table_name: str, record_id: int):
    model_map = {
        'users': User,
        'user_groups': UserGroup,
        'restaurants': Restaurant,
        'categories': Category,
        'menu_items': MenuItem,
        'addresses': Address,
        'orders': Order,
        'order_items': OrderItem,
        'deliveries': Delivery,
        'reviews': Review,
    }
    Model = model_map.get(table_name)
    if not Model:
        return JsonResponse({'error': f'Unknown table "{table_name}".'}, status=404)

    obj = Model.objects.filter(id=record_id).first()
    if not obj:
        return JsonResponse({'error': f'Record #{record_id} not found in {table_name}.'}, status=404)

    if request.method == 'DELETE':
        force = request.GET.get('force') in ('1', 'true') or _to_bool(_body(request).get('force'), False)
        if table_name == 'users' and obj.id == request.db_user.id:
            return JsonResponse({'error': 'You cannot delete your own active administrator session account.'}, status=400)

        try:
            with transaction.atomic():
                if force:
                    _cascade_cleanup(table_name, obj)
                obj.delete()
            return JsonResponse({'message': f'Deleted #{record_id} from {table_name}.'})
        except IntegrityError as exc:
            return JsonResponse(
                {
                    'error': f'Foreign key protection prevented deleting #{record_id} ({exc}). Confirm Force Cascade Delete to remove dependent records too.',
                    'can_force': True,
                },
                status=409,
            )

    # PATCH: Full unrestricted field-by-field tampering
    data = _body(request)
    now = timezone.now()

    try:
        with transaction.atomic():
            if table_name == 'user_groups':
                old_code = obj.code
                new_code = (data.get('code', obj.code) or obj.code).strip().lower()
                name = (data.get('name', obj.name) or obj.name).strip()
                desc = (data.get('description', obj.description) or '').strip() or None
                c_admin = _to_bool(data.get('can_access_admin'), obj.can_access_admin)
                c_rest = _to_bool(data.get('can_manage_restaurants'), obj.can_manage_restaurants)
                c_deliv = _to_bool(data.get('can_deliver'), obj.can_deliver)
                c_order = _to_bool(data.get('can_order'), obj.can_order)
                with connection.cursor() as cur:
                    cur.execute(
                        """
                        UPDATE user_groups
                        SET code=%s, name=%s, description=%s,
                            can_access_admin=%s, can_manage_restaurants=%s, can_deliver=%s, can_order=%s
                        WHERE id=%s
                        """,
                        [new_code, name, desc, c_admin, c_rest, c_deliv, c_order, obj.id],
                    )
                msg = f'User group "{name}" updated.'
                if old_code != new_code:
                    msg += f' (Cascaded role code {old_code} → {new_code})'
                return JsonResponse({'message': msg})

            if table_name == 'users':
                if 'username' in data and (data['username'] or '').strip():
                    obj.username = data['username'].strip().lower()
                if 'email' in data and (data['email'] or '').strip():
                    obj.email = data['email'].strip().lower()
                if 'full_name' in data and (data['full_name'] or '').strip():
                    obj.full_name = data['full_name'].strip()
                if 'phone' in data:
                    obj.phone = (data['phone'] or '').strip() or None
                if 'role' in data and data['role']:
                    obj.role = data['role']
                if 'is_active' in data:
                    if obj.id == request.db_user.id and not _to_bool(data['is_active'], True):
                        return JsonResponse({'error': 'Cannot deactivate your own active admin account.'}, status=400)
                    obj.is_active = _to_bool(data['is_active'], obj.is_active)
                if data.get('password'):
                    obj.password_hash = hash_user_password(data['password'])
                obj.updated_at = now
                obj.save()
                return JsonResponse({'message': f'User "{obj.full_name}" updated.'})

            if table_name == 'restaurants':
                if 'owner_id' in data and data['owner_id']:
                    new_owner = User.objects.get(id=int(data['owner_id']))
                    if _to_bool(data.get('auto_promote_owner'), True) and new_owner.role not in ('owner', 'admin'):
                        new_owner.role = 'owner'
                        new_owner.updated_at = now
                        new_owner.save(update_fields=['role', 'updated_at'])
                    obj.owner = new_owner
                for f in ('name', 'cuisine_type', 'address'):
                    if f in data and (data[f] or '').strip():
                        setattr(obj, f, data[f].strip())
                for opt_f in ('description', 'phone', 'email', 'image_url'):
                    if opt_f in data:
                        setattr(obj, opt_f, (data[opt_f] or '').strip() or None)
                if 'delivery_eta_mins' in data:
                    obj.delivery_eta_mins = max(1, int(data['delivery_eta_mins']))
                if 'delivery_fee' in data:
                    obj.delivery_fee = max(Decimal('0.00'), Decimal(str(data['delivery_fee'])))
                if 'min_order_amount' in data:
                    obj.min_order_amount = max(Decimal('0.00'), Decimal(str(data['min_order_amount'])))
                if 'rating' in data and data['rating'] not in (None, ''):
                    obj.rating = min(Decimal('5.00'), max(Decimal('1.00'), Decimal(str(data['rating']))))
                if 'is_active' in data:
                    obj.is_active = _to_bool(data['is_active'], obj.is_active)
                obj.save()
                return JsonResponse({'message': f'Restaurant "{obj.name}" updated.'})

            if table_name == 'categories':
                new_name = (data.get('name', obj.name) or obj.name).strip()
                icon = (data.get('icon', obj.icon) or '🍽️').strip()
                desc = (data.get('description', obj.description) or '').strip() or None
                sort_order = int(data.get('sort_order', obj.sort_order))
                is_active = _to_bool(data.get('is_active'), obj.is_active)
                with connection.cursor() as cur:
                    cur.execute(
                        'UPDATE categories SET name=%s, icon=%s, description=%s, sort_order=%s, is_active=%s WHERE id=%s',
                        [new_name, icon, desc, sort_order, is_active, obj.id],
                    )
                return JsonResponse({'message': f'Category "{new_name}" updated.'})

            if table_name == 'menu_items':
                if 'restaurant_id' in data and data['restaurant_id']:
                    obj.restaurant_id = int(data['restaurant_id'])
                if 'title' in data and (data['title'] or '').strip():
                    obj.title = data['title'].strip()
                if 'description' in data:
                    obj.description = (data['description'] or '').strip() or None
                if 'category' in data and data['category']:
                    obj.category = data['category'].strip()
                if 'price' in data and data['price'] not in (None, ''):
                    obj.price = max(Decimal('0.00'), Decimal(str(data['price'])))
                if 'calories' in data and data['calories'] not in (None, ''):
                    obj.calories = max(0, int(data['calories']))
                if 'prep_time_mins' in data and data['prep_time_mins'] not in (None, ''):
                    obj.prep_time_mins = max(1, int(data['prep_time_mins']))
                if 'image_url' in data:
                    obj.image_url = (data['image_url'] or '').strip() or None
                if 'is_featured' in data:
                    obj.is_featured = _to_bool(data['is_featured'], obj.is_featured)
                if 'is_available' in data:
                    obj.is_available = _to_bool(data['is_available'], obj.is_available)
                obj.save()
                return JsonResponse({'message': f'Menu item "{obj.title}" updated.'})

            if table_name == 'addresses':
                if 'user_id' in data and data['user_id']:
                    obj.user_id = int(data['user_id'])
                if 'title' in data and (data['title'] or '').strip():
                    obj.title = data['title'].strip()
                if 'street_address' in data and (data['street_address'] or '').strip():
                    obj.street_address = data['street_address'].strip()
                if 'city' in data and (data['city'] or '').strip():
                    obj.city = data['city'].strip()
                if 'postal_code' in data:
                    obj.postal_code = (data['postal_code'] or '').strip() or None
                if 'is_default' in data:
                    is_def = _to_bool(data['is_default'], obj.is_default)
                    if is_def:
                        Address.objects.filter(user_id=obj.user_id, is_default=True).exclude(id=obj.id).update(is_default=False)
                    obj.is_default = is_def
                obj.save()
                return JsonResponse({'message': f'Address #{obj.id} updated.'})

            if table_name == 'orders':
                for fk_field in ('customer_id', 'restaurant_id', 'address_id'):
                    if fk_field in data and data[fk_field]:
                        setattr(obj, fk_field, int(data[fk_field]))
                for dec_field in ('subtotal_amount', 'delivery_fee', 'discount_amount', 'total_amount'):
                    if dec_field in data and data[dec_field] not in (None, ''):
                        setattr(obj, dec_field, max(Decimal('0.00'), Decimal(str(data[dec_field]))))
                if _to_bool(data.get('auto_recalculate_total'), False):
                    obj.total_amount = max(Decimal('0.00'), obj.subtotal_amount + obj.delivery_fee - obj.discount_amount)
                for str_field in ('status', 'payment_method', 'payment_status'):
                    if str_field in data and data[str_field]:
                        setattr(obj, str_field, data[str_field])
                if 'special_instructions' in data:
                    obj.special_instructions = (data['special_instructions'] or '').strip() or None
                obj.updated_at = now
                obj.save()
                return JsonResponse({'message': f'Order #{obj.id} updated.'})

            if table_name == 'order_items':
                order_id = int(data.get('order_id') or obj.order_id)
                menu_item_id = int(data.get('menu_item_id') or obj.menu_item_id)
                qty = max(1, int(data.get('quantity') if data.get('quantity') is not None else obj.quantity))
                u_price = max(
                    Decimal('0.00'),
                    Decimal(str(data['unit_price'])) if data.get('unit_price') not in (None, '') else obj.unit_price,
                )
                with connection.cursor() as cur:
                    cur.execute(
                        'UPDATE order_items SET order_id=%s, menu_item_id=%s, quantity=%s, unit_price=%s WHERE id=%s',
                        [order_id, menu_item_id, qty, u_price, obj.id],
                    )
                return JsonResponse({'message': f'Order item #{obj.id} updated.'})

            if table_name == 'deliveries':
                if 'order_id' in data and data['order_id']:
                    obj.order_id = int(data['order_id'])
                if 'courier_id' in data:
                    cval = data['courier_id']
                    obj.courier_id = int(cval) if cval not in (None, '', 'null', 0, '0') else None
                if 'status' in data and data['status']:
                    obj.status = data['status']
                if 'estimated_delivery_minutes' in data and data['estimated_delivery_minutes'] not in (None, ''):
                    obj.estimated_delivery_minutes = max(1, int(data['estimated_delivery_minutes']))
                if 'pickup_time' in data:
                    obj.pickup_time = _parse_dt(data['pickup_time'])
                if 'delivery_time' in data:
                    obj.delivery_time = _parse_dt(data['delivery_time'])
                if 'notes' in data:
                    obj.notes = (data['notes'] or '').strip() or None
                obj.save()
                return JsonResponse({'message': f'Delivery #{obj.id} updated.'})

            if table_name == 'reviews':
                if 'order_id' in data and data['order_id']:
                    obj.order_id = int(data['order_id'])
                if 'customer_id' in data and data['customer_id']:
                    obj.customer_id = int(data['customer_id'])
                if 'restaurant_id' in data and data['restaurant_id']:
                    obj.restaurant_id = int(data['restaurant_id'])
                if 'rating' in data and data['rating'] not in (None, ''):
                    obj.rating = min(5, max(1, int(data['rating'])))
                if 'comment' in data:
                    obj.comment = (data['comment'] or '').strip() or None
                obj.save()
                return JsonResponse({'message': f'Review #{obj.id} updated (restaurant rating synced via trigger).'})

    except (IntegrityError, DatabaseError, ValueError, User.DoesNotExist) as exc:
        return JsonResponse({'error': str(exc)}, status=400)


def _cascade_cleanup(table_name: str, obj):
    """Allows the Admin to forcefully delete parent entities that have RESTRICT foreign keys."""
    if table_name == 'menu_items':
        OrderItem.objects.filter(menu_item_id=obj.id).delete()
    elif table_name == 'restaurants':
        Order.objects.filter(restaurant_id=obj.id).delete()
        OrderItem.objects.filter(menu_item__restaurant_id=obj.id).delete()
    elif table_name == 'addresses':
        Order.objects.filter(address_id=obj.id).delete()
    elif table_name == 'users':
        Order.objects.filter(customer_id=obj.id).delete()
        for rest in Restaurant.objects.filter(owner_id=obj.id):
            Order.objects.filter(restaurant_id=rest.id).delete()
            OrderItem.objects.filter(menu_item__restaurant_id=rest.id).delete()
            rest.delete()
        Order.objects.filter(address__user_id=obj.id).delete()
    elif table_name == 'categories':
        for item in MenuItem.objects.filter(category=obj.name):
            OrderItem.objects.filter(menu_item_id=item.id).delete()
            item.delete()
    elif table_name == 'user_groups':
        if obj.code in ('customer', 'admin'):
            raise ValueError(f'Core role group "{obj.code}" cannot be deleted.')
        User.objects.filter(role=obj.code).update(role='customer')


# ==============================================================================
# 5. ORDER LINE-ITEMS INSPECTOR ENDPOINT FOR ADMIN
# ==============================================================================


@require_admin_access
@require_http_methods(['GET'])
def api_admin_order_items(request, order_id: int):
    order = Order.objects.select_related('customer', 'restaurant').filter(id=order_id).first()
    if not order:
        return JsonResponse({'error': 'Order not found.'}, status=404)

    items = [
        {
            'id': oi.id,
            'menu_item_id': oi.menu_item_id,
            'dish_title': oi.menu_item.title,
            'quantity': oi.quantity,
            'unit_price': float(oi.unit_price),
            'subtotal': float(oi.subtotal) if oi.subtotal is not None else float(oi.quantity * oi.unit_price),
        }
        for oi in OrderItem.objects.filter(order=order).select_related('menu_item').order_by('id')
    ]
    return JsonResponse(
        {
            'order': {
                'id': order.id,
                'customer_name': order.customer.full_name,
                'restaurant_id': order.restaurant_id,
                'restaurant_name': order.restaurant.name,
                'subtotal_amount': float(order.subtotal_amount),
                'delivery_fee': float(order.delivery_fee),
                'discount_amount': float(order.discount_amount),
                'total_amount': float(order.total_amount),
                'status': order.status,
            },
            'items': items,
        }
    )


# ==============================================================================
# 6. LIVE STATISTICAL SQL QUERIES, VIEWS & PL/PGSQL EXECUTION LAB
# ==============================================================================


QUERY_METADATA = [
    (
        'Q1: Restaurant Revenue & Order Volume Breakdown',
        'Multi-table LEFT JOIN, COUNT, SUM, AVG, GROUP BY, ORDER BY',
    ),
    (
        'Q2: Top-Spending VIP Customers',
        'INNER JOIN, COUNT, SUM, AVG, GROUP BY, HAVING, ORDER BY, LIMIT',
    ),
    (
        'Q3: Best-Selling Menu Items by Units & Revenue',
        '4-Table INNER JOIN, COUNT, SUM, GROUP BY, ORDER BY',
    ),
    (
        'Q4: Restaurants Above System-Wide Average Rating',
        'Scalar Subquery with AVG(), INNER JOIN, GROUP BY, HAVING',
    ),
    (
        'Q5: Courier Delivery Performance & Speed Analysis',
        'LEFT JOIN, EXTRACT(EPOCH), CASE, COUNT, AVG, GROUP BY',
    ),
    (
        'Q6: Daily Sales & Order Pipeline Trend',
        'DATE_TRUNC, COUNT, CASE, SUM, AVG, GROUP BY, ORDER BY',
    ),
    (
        'Q7: Customer Order Frequency & Churn Segmentation',
        'Common Table Expression (WITH CTE), CASE, COUNT, SUM, AVG',
    ),
    (
        'Q8: Above-Average Order Outliers per Restaurant',
        'Correlated Subquery with AVG(), 3-Table INNER JOIN, ORDER BY',
    ),
]


@require_admin_access
@require_http_methods(['GET'])
def api_admin_sql_lab(request):
    queries_path = Path(__file__).resolve().parents[3] / 'queries' / 'Queries.sql'
    raw_sql = queries_path.read_text(encoding='utf-8')
    statements = [
        sqlparse.format(stmt, strip_comments=True).strip()
        for stmt in sqlparse.split(raw_sql)
        if sqlparse.format(stmt, strip_comments=True).strip()
    ]

    executed_queries = []
    with connection.cursor() as cur:
        for idx, sql in enumerate(statements):
            title, concepts = (
                QUERY_METADATA[idx]
                if idx < len(QUERY_METADATA)
                else (f'Query #{idx + 1}', 'Statistical SQL Query')
            )
            cur.execute(sql)
            cols = [c[0] for c in cur.description]
            rows = [[_clean_cell(v) for v in row] for row in cur.fetchall()]
            executed_queries.append(
                {
                    'index': idx + 1,
                    'title': title,
                    'concepts': concepts,
                    'sql': sql,
                    'columns': cols,
                    'rows': rows,
                }
            )

        views_output = []
        for view_name, desc in [
            ('vw_active_restaurant_menus', 'Flattens active restaurants with available menu dishes & category icons'),
            ('vw_detailed_order_history', 'Consolidates customer, restaurant, delivery, payment, and review records'),
            ('vw_courier_active_deliveries', 'Real-time dispatch board of pending pickup and in-transit deliveries'),
        ]:
            cur.execute(f'SELECT * FROM {view_name} LIMIT 30')
            cols = [c[0] for c in cur.description]
            rows = [[_clean_cell(v) for v in row] for row in cur.fetchall()]
            views_output.append(
                {
                    'view_name': view_name,
                    'description': desc,
                    'columns': cols,
                    'rows': rows,
                }
            )

    return JsonResponse({'queries': executed_queries, 'views': views_output})


@require_admin_access
@require_http_methods(['POST'])
def api_admin_execute_routine(request):
    data = _body(request)
    routine = data.get('routine')

    try:
        with transaction.atomic():
            with connection.cursor() as cur:
                if routine == 'fn_calculate_order_total':
                    oid = int(data.get('order_id') or 1)
                    cur.execute('SELECT fn_calculate_order_total(%s) AS computed_order_total', [oid])
                    val = _clean_cell(cur.fetchone()[0])
                    return JsonResponse(
                        {
                            'sql': f'SELECT fn_calculate_order_total({oid});',
                            'columns': ['order_id', 'computed_order_total'],
                            'rows': [[oid, val]],
                            'message': f'fn_calculate_order_total({oid}) returned ₺{val:.2f}',
                        }
                    )

                if routine == 'fn_get_restaurant_avg_rating':
                    rid = int(data.get('restaurant_id') or 1)
                    cur.execute('SELECT fn_get_restaurant_avg_rating(%s) AS avg_rating', [rid])
                    val = _clean_cell(cur.fetchone()[0])
                    return JsonResponse(
                        {
                            'sql': f'SELECT fn_get_restaurant_avg_rating({rid});',
                            'columns': ['restaurant_id', 'avg_rating'],
                            'rows': [[rid, val]],
                            'message': f'fn_get_restaurant_avg_rating({rid}) returned {val:.2f} ★',
                        }
                    )

                if routine == 'fn_get_customer_lifetime_stats':
                    uid = int(data.get('user_id') or 11)
                    cur.execute('SELECT * FROM fn_get_customer_lifetime_stats(%s)', [uid])
                    cols = [c[0] for c in cur.description]
                    rows = [[_clean_cell(v) for v in r] for r in cur.fetchall()]
                    return JsonResponse(
                        {
                            'sql': f'SELECT * FROM fn_get_customer_lifetime_stats({uid});',
                            'columns': cols,
                            'rows': rows,
                            'message': f'Executed fn_get_customer_lifetime_stats({uid}) successfully.',
                        }
                    )

                if routine == 'sp_apply_order_discount':
                    oid = int(data.get('order_id') or 1)
                    pct = Decimal(str(data.get('discount_percent') or '10'))
                    cur.execute('CALL sp_apply_order_discount(%s, %s)', [oid, pct])
                    cur.execute(
                        'SELECT id, subtotal_amount, delivery_fee, discount_amount, total_amount FROM orders WHERE id=%s',
                        [oid],
                    )
                    cols = [c[0] for c in cur.description]
                    rows = [[_clean_cell(v) for v in r] for r in cur.fetchall()]
                    return JsonResponse(
                        {
                            'sql': f'CALL sp_apply_order_discount({oid}, {pct});',
                            'columns': cols,
                            'rows': rows,
                            'message': f'Applied {pct}% discount to Order #{oid}!',
                        }
                    )

                if routine == 'sp_complete_delivery':
                    oid = int(data.get('order_id') or 1)
                    cid = int(data.get('courier_id')) if data.get('courier_id') else None
                    notes = (data.get('notes') or 'Completed from Admin PL/pgSQL Lab').strip()
                    cur.execute('CALL sp_complete_delivery(%s, %s, %s)', [oid, cid, notes])
                    cur.execute(
                        'SELECT order_id, courier_id, status, pickup_time, delivery_time, notes FROM deliveries WHERE order_id=%s',
                        [oid],
                    )
                    cols = [c[0] for c in cur.description]
                    rows = [[_clean_cell(v) for v in r] for r in cur.fetchall()]
                    return JsonResponse(
                        {
                            'sql': f"CALL sp_complete_delivery({oid}, {cid or 'NULL'}, '{notes}');",
                            'columns': cols,
                            'rows': rows,
                            'message': f'Completed delivery for Order #{oid} via sp_complete_delivery!',
                        }
                    )

                return JsonResponse({'error': f'Unsupported routine "{routine}".'}, status=400)
    except (DatabaseError, ValueError) as exc:
        return JsonResponse({'error': str(exc)}, status=400)
