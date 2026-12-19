from django.urls import path

from fds.app import admin_api, views

urlpatterns = [
    # HTML Screens (7 Distinct Windows)
    path('', views.home, name='home'),
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', views.logout_view, name='logout'),
    path('orders/', views.orders_page, name='orders_page'),
    path('profile/', views.profile_page, name='profile_page'),
    path('portal/', views.operations_page, name='operations_page'),
    path('admin/', views.admin_dashboard, name='admin_dashboard'),
    path('dashboard/', views.admin_dashboard, name='dashboard_alias'),

    # Live Storefront & Customer JSON API
    path('api/catalog/', views.api_catalog, name='api_catalog'),
    path('api/customer/orders/', views.api_customer_orders, name='api_customer_orders'),
    path('api/customer/orders/<int:order_id>/cancel/', views.api_customer_cancel_order, name='api_customer_cancel_order'),
    path('api/customer/reviews/', views.api_customer_create_review, name='api_customer_create_review'),
    path('api/customer/reviews/<int:review_id>/', views.api_customer_review_detail, name='api_customer_review_detail'),
    path('api/customer/addresses/', views.api_customer_addresses, name='api_customer_addresses'),
    path('api/customer/addresses/<int:addr_id>/', views.api_customer_address_detail, name='api_customer_address_detail'),
    path('api/customer/profile/', views.api_customer_profile, name='api_customer_profile'),

    # Owner Kitchen & Courier Dispatch JSON API
    path('api/operations/owner/', views.api_owner_overview, name='api_owner_overview'),
    path('api/operations/owner/restaurants/<int:rest_id>/', views.api_owner_update_restaurant, name='api_owner_update_restaurant'),
    path('api/operations/owner/menu/', views.api_owner_create_item, name='api_owner_create_item'),
    path('api/operations/owner/menu/<int:item_id>/', views.api_owner_item_detail, name='api_owner_item_detail'),
    path('api/operations/owner/orders/<int:order_id>/', views.api_owner_order_status, name='api_owner_order_status'),
    path('api/operations/courier/', views.api_courier_overview, name='api_courier_overview'),
    path('api/operations/courier/deliveries/<int:deliv_id>/', views.api_courier_update_delivery, name='api_courier_update_delivery'),

    # Brand-New Full-Control Admin Dashboard REST & SQL Lab API
    path('api/admin/overview/', admin_api.api_admin_overview, name='api_admin_overview'),
    path('api/admin/tables/<str:table_name>/', admin_api.api_admin_table_collection, name='api_admin_table_collection'),
    path('api/admin/tables/<str:table_name>/<int:record_id>/', admin_api.api_admin_table_detail, name='api_admin_table_detail'),
    path('api/admin/orders/<int:order_id>/items/', admin_api.api_admin_order_items, name='api_admin_order_items'),
    path('api/admin/sql-lab/', admin_api.api_admin_sql_lab, name='api_admin_sql_lab'),
    path('api/admin/sql-lab/execute-routine/', admin_api.api_admin_execute_routine, name='api_admin_execute_routine'),
]
