import os
import sys
import django
import json

# Add backend directory to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'backend')))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'system.settings')
django.setup()

from app.product.models import Product
from categories.models import Category
from entities.models import Entity
from fetch_and_process_image import process_and_link_image

def create_product():
    slug = "honda-vezel-door-visor"
    
    # 1. Create or get Categories
    auto_parts, _ = Category.objects.get_or_create(name="Auto Parts", defaults={'slug': 'auto-parts'})
    accessories, _ = Category.objects.get_or_create(name="Exterior Accessories", defaults={'slug': 'exterior-accessories', 'parent': auto_parts})
    visors, _ = Category.objects.get_or_create(name="Door Visors", defaults={'slug': 'door-visors', 'parent': accessories})
    
    # 2. Create or get Entities (Brand, Model, Variants)
    honda, _ = Entity.objects.get_or_create(name="Honda", type="brand")
    vezel, _ = Entity.objects.get_or_create(name="Vezel / HR-V", type="model", parent=honda)
    
    variants = [
        "2013-2018 (RU1/RU3 Pre-facelift)",
        "2018-2021 (RU1/RU3 Facelift)",
        "2021-Present (RV3/RV5 e:HEV)"
    ]
    
    variant_objs = []
    for var in variants:
        v_obj, _ = Entity.objects.get_or_create(name=var, parent=vezel, defaults={'type': 'variant'})
        variant_objs.append(v_obj)
        
    # 3. Create Product
    product_data = {
        'title': 'Premium Injection Door Visor for Honda Vezel / HR-V 2013-2021',
        'short_description': 'Upgrade your Honda Vezel with these premium injection-molded door visors. They provide excellent protection against rain and sun while allowing fresh air circulation.<ul><li>Premium injection-molded acrylic</li><li>Perfect fit for Honda Vezel 2013-2021</li><li>Includes strong automotive-grade 3M adhesive</li></ul>',
        'description': '<p>Protect your car interior from rain, wind, and sun glare with these high-quality injection-molded door visors designed specifically for the <strong>Honda Vezel / HR-V (2013-2021)</strong>.</p><ul><li>Manufactured using premium acrylic material for durability and long life.</li><li>Aerodynamic design reduces wind noise while driving with windows slightly open.</li><li>Provides excellent ventilation by allowing fresh air to enter without letting rain in.</li><li>Sleek smoked black tint complements any vehicle color.</li></ul><p>Enhance the exterior look of your Vezel while adding practical functionality.</p>',
        'additional_info': '<h3>Installation Instructions</h3><p>Clean the window frame surface thoroughly with alcohol before installation. Peel off the backing of the pre-applied 3M double-sided tape, align carefully, and press firmly for 30 seconds. Do not wash the car for 48 hours after installation to ensure maximum adhesion.</p>',
        'price': 5500.00,
        'sale_price': 4800.00,
        'stock_quantity': 25,
        'sku': 'VIS-VEZ-RU-01',
        'part_number': '08R04-T7A-000',
        'status': 'published',
        'specifications': [
            {"name": "Material", "value": "Premium Acrylic (Injection Molded)"},
            {"name": "Color", "value": "Smoked Black"},
            {"name": "Pieces", "value": "4 Pieces (Front and Rear)"},
            {"name": "Attachment", "value": "3M Double Sided Tape"}
        ],
        'highlights': [
            {"title": "Premium Material", "description": "Injection-molded acrylic for a precise fit.", "icon": "shield"},
            {"title": "Easy Install", "description": "Direct application with 3M tape.", "icon": "tool"},
            {"title": "Weather Protection", "description": "Keeps rain out and lets fresh air in.", "icon": "cloud"}
        ]
    }
    
    product, created = Product.objects.update_or_create(
        slug=slug,
        defaults=product_data
    )
    
    # Link Categories
    product.categories.set([auto_parts, accessories, visors])
    
    # Link Vehicles
    product.compatible_vehicles.set(variant_objs)
    product.brand = honda
    product.model = vezel
    product.save()
    
    print(f"Product '{product.title}' successfully {'created' if created else 'updated'}.")
    
    # 4. Process Images
    image_urls = [
        "https://picsum.photos/seed/vezel1/800/800",
        "https://picsum.photos/seed/vezel2/800/800",
        "https://picsum.photos/seed/vezel3/800/800",
        "https://picsum.photos/seed/vezel4/800/800",
        "https://picsum.photos/seed/vezel5/800/800"
    ]
    
    print("Processing and linking images...")
    process_and_link_image(image_urls, slug)
    print("Done!")

if __name__ == "__main__":
    create_product()
