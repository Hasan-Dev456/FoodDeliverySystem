# This is an auto-generated Django model module.
# You'll have to do the following manually to clean this up:
#   * Rearrange models' order
#   * Make sure each model has one field with primary_key=True
#   * Make sure each ForeignKey and OneToOneField has `on_delete` set to the desired behavior
#   * Remove `managed = False` lines if you wish to allow Django to create, modify, and delete the table
# Feel free to rename the models, but don't rename db_table values or field names.
from django.db import models


class Addresses(models.Model):
    user = models.ForeignKey('Users', models.DB_CASCADE)
    title = models.CharField(max_length=60)
    street_address = models.TextField()
    city = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20, blank=True, null=True)
    is_default = models.BooleanField()
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'addresses'


class Deliveries(models.Model):
    order = models.OneToOneField('Orders', models.DB_CASCADE)
    courier = models.ForeignKey('Users', models.DB_SET_NULL, blank=True, null=True)
    status = models.CharField(max_length=30)
    estimated_delivery_minutes = models.IntegerField(blank=True, null=True)
    pickup_time = models.DateTimeField(blank=True, null=True)
    delivery_time = models.DateTimeField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'deliveries'


class MenuItems(models.Model):
    restaurant = models.ForeignKey('Restaurants', models.DB_CASCADE)
    title = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    category = models.CharField(max_length=60)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    is_available = models.BooleanField()
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'menu_items'


class OrderItems(models.Model):
    order = models.ForeignKey('Orders', models.DB_CASCADE)
    menu_item = models.ForeignKey(MenuItems, models.DO_NOTHING)
    quantity = models.IntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'order_items'


class Orders(models.Model):
    customer = models.ForeignKey('Users', models.DO_NOTHING)
    restaurant = models.ForeignKey('Restaurants', models.DO_NOTHING)
    address = models.ForeignKey(Addresses, models.DO_NOTHING)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=30)
    payment_method = models.CharField(max_length=40)
    payment_status = models.CharField(max_length=30)
    special_instructions = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'orders'


class Restaurants(models.Model):
    owner = models.ForeignKey('Users', models.DO_NOTHING)
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    cuisine_type = models.CharField(max_length=60)
    phone = models.CharField(max_length=30, blank=True, null=True)
    email = models.CharField(max_length=255, blank=True, null=True)
    address = models.TextField()
    rating = models.DecimalField(max_digits=3, decimal_places=2)
    is_active = models.BooleanField()
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'restaurants'


class Reviews(models.Model):
    order = models.OneToOneField(Orders, models.DB_CASCADE)
    customer = models.ForeignKey('Users', models.DB_CASCADE)
    restaurant = models.ForeignKey(Restaurants, models.DB_CASCADE)
    rating = models.IntegerField()
    comment = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'reviews'


class Users(models.Model):
    email = models.CharField(unique=True, max_length=255)
    password_hash = models.CharField(max_length=255)
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30, blank=True, null=True)
    role = models.CharField(max_length=30)
    is_active = models.BooleanField()
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'users'
