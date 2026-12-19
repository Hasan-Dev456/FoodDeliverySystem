from django.db import models
from django.utils import timezone


class UserGroup(models.Model):
    code = models.CharField(unique=True, max_length=40)
    name = models.CharField(max_length=80)
    description = models.TextField(blank=True, null=True)
    can_access_admin = models.BooleanField(default=False)
    can_manage_restaurants = models.BooleanField(default=False)
    can_deliver = models.BooleanField(default=False)
    can_order = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'user_groups'
        ordering = ['id']

    def __str__(self):
        return f'{self.name} ({self.code})'


class User(models.Model):
    username = models.CharField(unique=True, max_length=100)
    email = models.CharField(unique=True, max_length=255)
    password_hash = models.CharField(max_length=255)
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30, blank=True, null=True)
    role = models.CharField(max_length=40, default='customer')
    is_active = models.BooleanField(default=True)
    last_login = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'users'
        ordering = ['id']

    def __str__(self):
        return f'{self.full_name} (@{self.username} · {self.role})'


class Address(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='addresses')
    title = models.CharField(max_length=60, default='Home')
    street_address = models.TextField()
    city = models.CharField(max_length=100, default='Nicosia')
    postal_code = models.CharField(max_length=20, blank=True, null=True)
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'addresses'
        ordering = ['-is_default', 'id']

    def __str__(self):
        return f'{self.title} — {self.street_address}, {self.city}'


class Category(models.Model):
    name = models.CharField(unique=True, max_length=60)
    icon = models.CharField(max_length=20, default='🍽️')
    description = models.TextField(blank=True, null=True)
    sort_order = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'categories'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f'{self.icon} {self.name}'


class Restaurant(models.Model):
    owner = models.ForeignKey(User, on_delete=models.RESTRICT, related_name='owned_restaurants')
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    cuisine_type = models.CharField(max_length=60, default='Fast Food')
    phone = models.CharField(max_length=30, blank=True, null=True)
    email = models.CharField(max_length=255, blank=True, null=True)
    address = models.TextField()
    image_url = models.TextField(blank=True, null=True)
    delivery_eta_mins = models.IntegerField(default=25)
    delivery_fee = models.DecimalField(max_digits=10, decimal_places=2, default=25.00)
    min_order_amount = models.DecimalField(max_digits=10, decimal_places=2, default=100.00)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=5.00)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'restaurants'
        ordering = ['id']

    def __str__(self):
        return self.name


class MenuItem(models.Model):
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='menu_items')
    title = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    category = models.CharField(max_length=60, default='Burgers')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    calories = models.IntegerField(default=450)
    prep_time_mins = models.IntegerField(default=15)
    image_url = models.TextField(blank=True, null=True)
    is_featured = models.BooleanField(default=False)
    is_available = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'menu_items'
        ordering = ['restaurant_id', 'id']

    def __str__(self):
        return f'{self.title} ({self.restaurant.name})'


class Order(models.Model):
    customer = models.ForeignKey(User, on_delete=models.RESTRICT, related_name='customer_orders')
    restaurant = models.ForeignKey(Restaurant, on_delete=models.RESTRICT, related_name='orders')
    address = models.ForeignKey(Address, on_delete=models.RESTRICT, related_name='orders')
    subtotal_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    delivery_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    status = models.CharField(max_length=30, default='pending')
    payment_method = models.CharField(max_length=40, default='credit_card')
    payment_status = models.CharField(max_length=30, default='paid')
    special_instructions = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'orders'
        ordering = ['-created_at', '-id']

    def __str__(self):
        return f'Order #{self.id} — {self.customer.full_name}'


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    menu_item = models.ForeignKey(MenuItem, on_delete=models.RESTRICT, related_name='order_items')
    quantity = models.IntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    subtotal = models.GeneratedField(
        expression=models.F('quantity') * models.F('unit_price'),
        output_field=models.DecimalField(max_digits=10, decimal_places=2),
        db_persist=True,
    )

    class Meta:
        managed = False
        db_table = 'order_items'
        ordering = ['id']

    def __str__(self):
        return f'{self.quantity}x {self.menu_item.title} (Order #{self.order_id})'


class Delivery(models.Model):
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name='delivery')
    courier = models.ForeignKey(User, on_delete=models.SET_NULL, blank=True, null=True, related_name='assigned_deliveries')
    status = models.CharField(max_length=30, default='assigned')
    estimated_delivery_minutes = models.IntegerField(default=30, blank=True, null=True)
    pickup_time = models.DateTimeField(blank=True, null=True)
    delivery_time = models.DateTimeField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'deliveries'
        ordering = ['-id']

    def __str__(self):
        return f'Delivery #{self.id} for Order #{self.order_id}'


class Review(models.Model):
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name='review')
    customer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='reviews')
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='reviews')
    rating = models.IntegerField()
    comment = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = 'reviews'
        ordering = ['-created_at', '-id']

    def __str__(self):
        return f'Review #{self.id} ({self.rating}★)'
