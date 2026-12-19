from functools import wraps

from django.contrib.auth.hashers import check_password, make_password
from django.db.models import Q
from django.http import JsonResponse
from django.shortcuts import redirect
from django.utils import timezone

from fds.app.models import User, UserGroup

SESSION_USER_KEY = 'cb_user_id'


def hash_user_password(raw_password: str) -> str:
    return make_password(raw_password)


def verify_user_password(raw_password: str, stored_hash: str) -> bool:
    if not raw_password or not stored_hash:
        return False
    if stored_hash.startswith(('pbkdf2_', 'argon2', 'bcrypt', 'scrypt')):
        return check_password(raw_password, stored_hash)
    # Fallback if an administrator manually inserted a plain-text password via raw SQL
    return raw_password == stored_hash


def authenticate_db_user(identifier: str, raw_password: str):
    ident = (identifier or '').strip()
    if not ident or not raw_password:
        return None, 'Please enter both username/email and password.'

    user = User.objects.filter(
        Q(username__iexact=ident) | Q(email__iexact=ident)
    ).first()
    if not user:
        return None, 'Invalid username/email or password.'
    if not user.is_active:
        return None, 'This account has been deactivated. Contact an administrator.'
    if not verify_user_password(raw_password, user.password_hash):
        return None, 'Invalid username/email or password.'

    # Upgrade legacy plain-text passwords automatically on successful login
    now = timezone.now()
    if not user.password_hash.startswith('pbkdf2_'):
        user.password_hash = hash_user_password(raw_password)
        user.last_login = now
        user.updated_at = now
        user.save(update_fields=['password_hash', 'last_login', 'updated_at'])
    else:
        user.last_login = now
        user.save(update_fields=['last_login'])

    return user, None


def login_db_user(request, user: User):
    request.session[SESSION_USER_KEY] = user.id
    request.session.modified = True
    request.db_user = user
    request.db_group = UserGroup.objects.filter(code=user.role).first()


def logout_db_user(request):
    request.session.flush()
    request.db_user = None
    request.db_group = None


def get_user_permissions(user: User, group: UserGroup | None = None) -> dict:
    if not user:
        return {
            'is_admin': False,
            'can_access_admin': False,
            'can_tamper_admin': False,
            'can_manage_restaurants': False,
            'can_deliver': False,
            'can_order': False,
        }
    if group is None:
        group = UserGroup.objects.filter(code=user.role).first()

    is_super_admin = user.role == 'admin'
    can_access_admin = is_super_admin or bool(group and group.can_access_admin)
    can_manage_restaurants = is_super_admin or user.role == 'owner' or bool(group and group.can_manage_restaurants)
    can_deliver = is_super_admin or user.role == 'courier' or bool(group and group.can_deliver)
    can_order = True if group is None else bool(group.can_order or is_super_admin)

    return {
        'is_admin': is_super_admin,
        'can_access_admin': can_access_admin,
        'can_tamper_admin': is_super_admin or can_access_admin,
        'can_manage_restaurants': can_manage_restaurants,
        'can_deliver': can_deliver,
        'can_order': can_order,
    }


class DatabaseUserMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        user = None
        group = None
        uid = request.session.get(SESSION_USER_KEY)
        if uid:
            user = User.objects.filter(id=uid, is_active=True).first()
            if user:
                group = UserGroup.objects.filter(code=user.role).first()
            else:
                request.session.pop(SESSION_USER_KEY, None)
        request.db_user = user
        request.db_group = group
        request.db_perms = get_user_permissions(user, group)
        return self.get_response(request)


def current_user_context(request):
    return {
        'current_user': getattr(request, 'db_user', None),
        'current_group': getattr(request, 'db_group', None),
        'user_perms': getattr(request, 'db_perms', get_user_permissions(None)),
    }


def _is_api_request(request) -> bool:
    return request.path.startswith('/api/') or 'application/json' in request.headers.get('Accept', '')


def require_login(view_func):
    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        if not getattr(request, 'db_user', None):
            if _is_api_request(request):
                return JsonResponse({'error': 'Authentication required.'}, status=401)
            return redirect(f'/login/?next={request.path}')
        return view_func(request, *args, **kwargs)

    return _wrapped


def require_admin_access(view_func):
    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        user = getattr(request, 'db_user', None)
        if not user:
            if _is_api_request(request):
                return JsonResponse({'error': 'Authentication required.'}, status=401)
            return redirect(f'/login/?next={request.path}')
        if not request.db_perms.get('can_access_admin'):
            if _is_api_request(request):
                return JsonResponse({'error': 'Administrator permission required.'}, status=403)
            return redirect('home')
        return view_func(request, *args, **kwargs)

    return _wrapped
