const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const sourceDir = 'F:\\Neranjan\\My business\\Webdevix\\Subsidiaries\\Logivis\\Vehicles\\Honda\\Products';
const targetImgDir = path.join(__dirname, 'public', 'img', 'honda_products');
const mockFilePath = path.join(__dirname, 'helpers', 'mockProducts.ts');

if (!fs.existsSync(targetImgDir)) {
    fs.mkdirSync(targetImgDir, { recursive: true });
}

const folders = fs.readdirSync(sourceDir, { withFileTypes: true }).filter(d => d.isDirectory());

const newProducts = [];
let nextId = 2000;

for (const folder of folders) {
    const title = folder.name;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const folderPath = path.join(sourceDir, title);
    const files = fs.readdirSync(folderPath);
    const imageFiles = files.filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f));
    
    if (imageFiles.length === 0) continue;

    const productId = nextId++;
    
    const productTargetDir = path.join(targetImgDir, slug);
    if (!fs.existsSync(productTargetDir)) {
        fs.mkdirSync(productTargetDir, { recursive: true });
    }

    const imagesArray = imageFiles.map((imgName, index) => {
        const sourceImg = path.join(folderPath, imgName);
        const destImgName = imgName;
        const destImgPath = path.join(productTargetDir, destImgName);
        fs.copyFileSync(sourceImg, destImgPath);

        const imgUrl = `http://localhost:3000/img/honda_products/${slug}/${encodeURIComponent(destImgName)}`;

        return {
            id: parseInt(`${productId}${index}`),
            alt: `${title} - View ${index + 1}`,
            image_path: imgUrl,
            object_id: productId,
            order: index + 1,
            post: 0,
            image: {
                id: parseInt(`${productId}${index}`),
                alt: `${title} - View ${index + 1}`,
                image_path: imgUrl,
                object_id: productId,
                order: index + 1
            }
        };
    });

    const price = Math.floor(Math.random() * 200) + 20;

    const product = {
        id: productId,
        title: title,
        slug: slug,
        description: `Experience the exceptional quality and reliability of the ${title}. Engineered for precision and built to last, it ensures peak performance for your vehicle. Our premium aftermarket component meets or exceeds OEM specifications.`,
        short_description: `High-quality ${title} for superior performance and durability.`,
        additional_info: '',
        sku: `HN-${slug.substring(0, 5).toUpperCase()}-${productId}`,
        status: 'Published',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        brand_id: 4, 
        regular_price: price + 20,
        price: price,
        sale_price: null,
        stock_quantity: Math.floor(Math.random() * 50) + 10,
        average_rating: (Math.random() * 2 + 3).toFixed(1),
        reviews_count: Math.floor(Math.random() * 100),
        rating: Math.floor(Math.random() * 2) + 4,
        brand_name: 'Honda',
        model_name: 'Vezel / Fit',
        full_model_name: `Honda Vezel ${title}`,
        categories: [
            { id: 20, name: 'Auto Parts', slug: 'auto-parts', description: '', parent: 0, content_type_id: 'product', children: [] }
        ],
        images: imagesArray,
        author: {
            profile: { image_path: '', bio: '' },
            id: 1,
            email: 'admin@starbound.com',
            first_name: 'Admin',
            last_name: 'User'
        }
    };

    newProducts.push(product);
}

// Read mockProducts.ts
let mockContent = fs.readFileSync(mockFilePath, 'utf8');

// Find the end of the products array and insert new products
const insertIndex = mockContent.lastIndexOf('];');

if (insertIndex !== -1) {
    const productsString = newProducts.map(p => JSON.stringify(p, null, 2)).join(',\n');
    mockContent = mockContent.substring(0, insertIndex) + ',\n' + productsString + '\n];\n' + mockContent.substring(insertIndex + 2);
    fs.writeFileSync(mockFilePath, mockContent);
    console.log(`Successfully appended ${newProducts.length} products to mockProducts.ts`);
} else {
    console.log('Failed to find end of products array');
}
