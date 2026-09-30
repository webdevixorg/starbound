When I provide a link or name for a product:

### 1. Information Extraction
Visit the link and search the internet to extract all relevant details about the product. Ensure you have enough information to fulfill all required fields for the application's Add Product page.

### 2. Product Generation Format
You MUST generate comprehensive product details in the following required format. Do not leave any required fields blank.

**Product Data Structure:**
- **title** (Required): The full product title (e.g., "Genuine Toyota Engine Air Filter").
- **short_description** (Required): A punchy, SEO-friendly 1-2 sentence summary of the product, followed by a bulleted list of 2 or 3 key features using HTML `<ul>` and `<li>` tags (max 500 chars total).
- **description** (Required): A comprehensive, SEO-friendly HTML formatted description (e.g., using `<p>`, `<ul>`, `<strong>`).
- **additional_info** (Required): Additional HTML formatted information, such as installation instructions or shipping info. **IMPORTANT**: Do NOT mention anything about warranties.
- **price** (Required): Realistic market price (e.g., in LKR or USD, as a number).
- **sale_price** (Optional): Discounted price if applicable.
- **stock_quantity** (Required): Number in stock (e.g., 100).
- **sku** (Required): A unique Stock Keeping Unit (e.g., `AF-TOY-001`).
- **part_number** (Required): The manufacturer part number (e.g., `17801-21050`).
- **specifications** (Required): A JSON array of key-value pairs. Example: 
  ```json
  [{"name": "Material", "value": "Synthetic Paper"}, {"name": "Weight", "value": "200g"}]
  ```
- **highlights** (Required): A JSON array of exactly 3 highlights with icons. Example:
  ```json
  [
    {"title": "OEM Quality", "description": "Genuine replacement part.", "icon": "shield"},
    {"title": "Easy Install", "description": "Direct fit design.", "icon": "tool"},
    {"title": "Long Life", "description": "Lasts up to 20,000 km.", "icon": "clock"}
  ]
  ```
- **categories** (Required): Identify the correct top-level and sub-categories (e.g., `["Auto Parts", "Engine", "Air Filters"]`).
- **compatible_vehicles** (Required): A JSON array defining the exact hierarchy (Brand, Model, and optionally Variant) for each compatible vehicle. If a vehicle has a specific year variant, include the year directly in the variant name. Example:
  ```json
[
  {
    "brand": "Toyota",
    "model": "Allion",
    "variants": [
      "2001-2007 (T240)",
      "2007-2011 (T260 Pre-facelift)",
      "2011-2017 (T260 Facelift 1)",
      "2017-2021 (T260 Facelift 2)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Aqua / Prius c",
    "variants": [
      "2011-2021 (NHP10)",
      "2021-Present (MXPK10)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Auris",
    "variants": [
      "2006-2012 (E150)",
      "2012-2018 (E180)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "C-HR",
    "variants": [
      "2016-2023 (AX10/AX50)",
      "2023-Present (AX20)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Camry",
    "variants": [
      "2006-2011 (XV40)",
      "2011-2017 (XV50)",
      "2017-2023 (XV70)",
      "2024-Present (XV80)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Corolla Axio",
    "variants": [
      "2006-2012 (E140)",
      "2012-2018 (E160 Pre-facelift/Facelift 1)",
      "2018-Present (E160 Facelift 2)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Corolla Fielder",
    "variants": [
      "2006-2012 (E140 Wagon)",
      "2012-2018 (E160 Wagon Pre-facelift/Facelift 1)",
      "2018-Present (E160 Wagon Facelift 2)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Premio",
    "variants": [
      "2001-2007 (T240)",
      "2007-2011 (T260 Pre-facelift)",
      "2011-2017 (T260 Facelift 1)",
      "2017-2021 (T260 Facelift 2)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Prius",
    "variants": [
      "2003-2009 (XW20)",
      "2009-2015 (XW30)",
      "2015-2022 (XW50)",
      "2023-Present (XW60)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Raize",
    "variants": [
      "2019-Present (A200/A210)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Vitz",
    "variants": [
      "1999-2005 (XP10)",
      "2005-2010 (XP90)",
      "2010-2019 (XP130)"
    ]
  },
  {
    "brand": "Toyota",
    "model": "Yaris / Yaris Cross",
    "variants": [
      "2007-2011 (XP90)",
      "2011-2017 (XP130)",
      "2020-Present (XP210 Hatchback)",
      "2020-Present (XP210 Yaris Cross)"
    ]
  },
  {
    "brand": "Honda",
    "model": "Civic",
    "variants": [
      "2005-2011 (FD/FA)",
      "2011-2015 (FB)",
      "2015-2021 (FC/FK)",
      "2021-Present (FE/FL)"
    ]
  },
  {
    "brand": "Honda",
    "model": "CR-V",
    "variants": [
      "2006-2011 (RE)",
      "2011-2016 (RM)",
      "2016-2022 (RW/RT)",
      "2022-Present (RS)"
    ]
  },
  {
    "brand": "Honda",
    "model": "Fit / Jazz",
    "variants": [
      "2001-2007 (GD)",
      "2007-2013 (GE)",
      "2013-2020 (GK/GP5/GP6 Hybrid)",
      "2020-Present (GR/GS)"
    ]
  },
  {
    "brand": "Honda",
    "model": "Grace",
    "variants": [
      "2014-2017 (GM4/GM5 Pre-facelift)",
      "2017-2020 (GM4/GM5 Facelift)"
    ]
  },
  {
    "brand": "Honda",
    "model": "Insight",
    "variants": [
      "2009-2014 (ZE2/ZE3)",
      "2018-2022 (ZE4)"
    ]
  },
  {
    "brand": "Honda",
    "model": "Vezel / HR-V",
    "variants": [
      "2013-2018 (RU1/RU3 Pre-facelift)",
      "2018-2021 (RU1/RU3 Facelift)",
      "2021-Present (RV3/RV5 e:HEV)"
    ]
  },
  {
    "brand": "Suzuki",
    "model": "Alto",
    "variants": [
      "2009-2014 (HA25 JDM / A-Star)",
      "2012-2022 (Alto 800 Maruti)",
      "2014-2021 (HA36 JDM)",
      "2021-Present (HA37/HA97 JDM)",
      "2022-Present (Alto K10 Maruti)"
    ]
  },
  {
    "brand": "Suzuki",
    "model": "Baleno",
    "variants": [
      "2015-2019 (WB32/WB42 Pre-facelift)",
      "2019-2022 (WB Facelift)",
      "2022-Present (New Generation)"
    ]
  },
  {
    "brand": "Suzuki",
    "model": "Hustler",
    "variants": [
      "2014-2019 (MR31S/MR41S)",
      "2020-Present (MR52S/MR92S)"
    ]
  },
  {
    "brand": "Suzuki",
    "model": "Spacia",
    "variants": [
      "2013-2017 (MK32S/MK42S)",
      "2017-2023 (MK53S Custom/Gear)",
      "2023-Present (MK54S/MK94S)"
    ]
  },
  {
    "brand": "Suzuki",
    "model": "Swift",
    "variants": [
      "2004-2010 (ZC11S/ZC21S/ZC31S)",
      "2010-2017 (ZC72S/ZC82S/ZC32S)",
      "2017-2023 (ZC13S/ZC53S/ZC83S/ZC33S)",
      "2023-Present (ZCD11S/ZED11S)"
    ]
  },
  {
    "brand": "Suzuki",
    "model": "Wagon R",
    "variants": [
      "2008-2012 (MH23S JDM)",
      "2012-2017 (MH34S/MH44S JDM)",
      "2017-Present (MH35S/MH55S/MH95S JDM)",
      "2019-Present (1.0L/1.2L Maruti)"
    ]
  }
]
  ```

### 3. Image Sourcing & Processing
- Download exactly 5 different angle images of the product from the internet. 
- **CRITICAL**: AVOID using Partsouq.com for sourcing images. Find high-quality product photos from other sources.
- **CRITICAL**: DO NOT use AI image generation under any circumstances.
- Process each image using Python (Pillow): pad to a 1:1 square aspect ratio on a white background, and compress/optimize for the web.

### 4. Database Insertion (Adding New Products)
- Write and execute a Python/Django script to **create** this product and its structured data in the database.
- **Crucial Step**: Use Django's `slugify` to generate a slug from the title. You must ensure this product is ENTIRELY NEW. Check if a product with this slug already exists using `Product.objects.filter(slug=slug).exists()`. If it already exists, ABORT the script and throw an error. DO NOT use `get_or_create` or `update_or_create` to modify existing products.
- Match the `categories` and `compatible_vehicles` to existing entities in the database. Auto-create them if they do not exist.
- Upload and link all 5 processed images to the product's image gallery in the database via the `ImageOptimizer` utility.
- Provide a summary report when the new product is successfully added and live!