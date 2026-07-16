export async function headerMenuItems() {
  const headerMenuItems = [
    {
      label: 'Home',
      href: '/',
      direct: true,
    },
    {
      label: 'Best Selling',
      href: '/shop?filter=on_sale',
      direct: true,
    },
    {
      label: 'Product Types',
      href: '/shop',
      megaMenu: true,
      items: [
        {
          title: 'Product Types',
          href: '/shop',
          items: [
            { label: 'Simple Product', href: '/shop' },
            { label: 'Grouped Product', href: '/shop' },
            { label: 'Variable Product', href: '/shop' },
            { label: 'Sale Product', href: '/shop' },
            { label: 'Upsell Products', href: '/shop' },
            { label: 'Cross Sell Product', href: '/shop' }
          ]
        },
        {
          title: 'Prestashop Pages',
          href: '/shop',
          items: [
            { label: 'Checkout Page', href: '/shop' },
            { label: 'Category Page', href: '/shop' },
            { label: 'Shopping Cart', href: '/shop' },
            { label: 'My account', href: '/profile/dashboard' },
            { label: 'Shop Ajax Filter', href: '/shop' },
            { label: 'Our Stores', href: '/shop' }
          ]
        },
        {
          title: 'Product Features',
          href: '/shop',
          items: [
            { label: 'Progress Bar', href: '/shop' },
            { label: 'Product Brand', href: '/shop' },
            { label: 'Countdown Timer', href: '/shop' },
            { label: 'Custom Tabs', href: '/shop' },
            { label: 'Product Gallery', href: '/shop' },
            { label: 'Stock Label', href: '/shop' }
          ]
        }
      ]
    },
    {
      label: 'New Collection',
      href: '/shop',
      megaMenu: true,
      items: [
        {
          title: 'Accessories',
          href: '/shop?category=accessories',
          items: [
            { label: 'Sensors', href: '/shop?category=sensors' },
            { label: 'Camshaft Sensors', href: '/shop?category=sensors' },
            { label: 'Coolant Sensors', href: '/shop?category=sensors' },
            { label: 'Airbag Sensors', href: '/shop?category=sensors' },
            { label: 'Proximity Sensor', href: '/shop?category=sensors' },
            { label: 'Gearbox Parts', href: '/shop?category=gearbox' },
            { label: 'Steering Parts', href: '/shop?category=steering' }
          ]
        },
        {
          title: 'Auto Parts',
          href: '/shop?category=auto-parts',
          items: [
            { label: 'Engine Blocks', href: '/shop?category=engine' },
            { label: 'Spark Plugs', href: '/shop?category=spark-plug' },
            { label: 'Transmission', href: '/shop?category=transmission' },
            { label: 'Brake Rotors', href: '/shop?category=brakes' },
            { label: 'Forged Wheels', href: '/shop?category=wheels' },
            { label: 'Alloy Wheels', href: '/shop?category=wheels' },
            { label: 'Steel Wheels', href: '/shop?category=wheels' }
          ]
        },
        {
          title: 'Body Parts',
          href: '/shop?category=body-parts',
          items: [
            { label: 'Calipers', href: '/shop?category=brakes' },
            { label: 'Gauges & Meters', href: '/shop?category=gauges' },
            { label: 'Fogs & Indicators', href: '/shop?category=lighting' },
            { label: 'Headlights', href: '/shop?category=lighting' },
            { label: 'Grills & Bumpers', href: '/shop?category=bumpers' }
          ]
        }
      ]
    },
    {
      label: 'Shop By',
      href: '/shop',
      subItems: [
        { label: 'Seat Covers', href: '/shop?category=seat-covers' },
        { label: 'Steering Wheels', href: '/shop?category=steering-wheels' },
        { label: 'Gear Shifters', href: '/shop?category=gear-shifters' },
        { label: 'Wheel Covers', href: '/shop?category=wheel-covers' },
        { label: 'Lighting System', href: '/shop?category=lighting' },
        { label: 'Engine Oils', href: '/shop?category=engine-oil' }
      ]
    },
    {
      label: 'Elements',
      href: '/posts',
      direct: true,
    }
  ];

  return headerMenuItems;
}
