const fs = require('fs');
const path = require('path');

const projectRoot = __dirname; // frontend folder
const mockFile = path.join(projectRoot, 'helpers', 'mockProducts.ts');
const sourceDir = 'F:\\Neranjan\\My business\\Webdevix\\Subsidiaries\\Logivis\\Vehicles\\Honda\\Products';
const publicImgRoot = path.join(projectRoot, 'public', 'img', 'honda_products');

// Helper to slugify titles
function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// Load existing mockProducts array
let fileContent = fs.readFileSync(mockFile, 'utf8');
const exportMatch = fileContent.match(/export const mockProducts\s*[:=]\s*\[([\s\S]*?)\];/);
if (!exportMatch) {
  console.error('Could not find exported mockProducts array');
  process.exit(1);
}
let arrayLiteral = '[' + exportMatch[1] + ']';
// Clean trailing commas
arrayLiteral = arrayLiteral.replace(/,\s*([}\]])/g, '$1');
let products;
try {
  // Evaluate as JavaScript literal (allows single quotes, etc.)
  products = eval('(' + arrayLiteral + ')');
} catch (e) {
  console.error('Failed to evaluate products array', e);
  process.exit(1);
}

// Deduplicate by title, preserve first occurrence (which may have description)
const seen = new Set();
const deduped = [];
products.forEach(p => {
  if (!seen.has(p.title)) {
    seen.add(p.title);
    deduped.push(p);
  }
});

// Ensure each existing product has a description
function genDesc(title) {
  return `Experience the premium quality and performance of ${title}. Engineered to meet or exceed OEM specifications, this part delivers reliability and durability for your vehicle.`;
}

deduped.forEach(p => {
  if (!p.description || p.description.trim() === '') {
    p.description = genDesc(p.title);
    p.short_description = `High-quality ${p.title} for superior performance.`;
  }
});

// Process folders to add missing products and ensure images
const folders = fs.readdirSync(sourceDir, { withFileTypes: true }).filter(d => d.isDirectory());
let nextId = deduped.reduce((max, p) => Math.max(max, p.id), 0) + 1;
folders.forEach(dir => {
  const title = dir.name;
  const existing = deduped.find(p => p.title === title);
  const slug = slugify(title);
  const folderPath = path.join(sourceDir, title);
  const imageFiles = fs.readdirSync(folderPath).filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f));
  // Ensure images are copied to public folder
  if (imageFiles.length > 0) {
    const targetDir = path.join(publicImgRoot, slug);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
    imageFiles.forEach((file, idx) => {
      const src = path.join(folderPath, file);
      const dest = path.join(targetDir, file);
      fs.copyFileSync(src, dest);
    });
  }

  const imagesArray = imageFiles.map((file, idx) => {
    const imgUrl = `http://localhost:3000/img/honda_products/${slug}/${encodeURIComponent(file)}`;
    const id = parseInt(`${nextId}${idx}`);
    return {
      id,
      alt: `${title} - View ${idx + 1}`,
      image_path: imgUrl,
      object_id: nextId,
      order: idx + 1,
      post: 0,
      image: {
        id,
        alt: `${title} - View ${idx + 1}`,
        image_path: imgUrl,
        object_id: nextId,
        order: idx + 1
      }
    };
  });

  if (!existing) {
    // Create new product entry
    const price = Math.floor(Math.random() * 200) + 20;
    const newProduct = {
      id: nextId,
      title,
      slug,
      description: genDesc(title),
      short_description: `High-quality ${title} for superior performance.`,
      additional_info: '',
      sku: `HN-${slug.substring(0,5).toUpperCase()}-${nextId}`,
      status: 'Published',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      brand_id: 4,
      regular_price: price + 20,
      price,
      sale_price: null,
      stock_quantity: Math.floor(Math.random() * 50) + 10,
      average_rating: (Math.random() * 2 + 3).toFixed(1),
      reviews_count: Math.floor(Math.random() * 100),
      rating: Math.floor(Math.random() * 2) + 4,
      brand_name: 'Honda',
      model_name: 'Vezel / Fit',
      full_model_name: `Honda Vezel ${title}`,
      categories: [{ id: 20, name: 'Auto Parts', slug: 'auto-parts', description: '', parent: 0, content_type_id: 'product', children: [] }],
      images: imagesArray,
      author: { profile: { image_path: '', bio: '' }, id: 1, email: 'admin@starbound.com', first_name: 'Admin', last_name: 'User' }
    };
    deduped.push(newProduct);
    nextId++;
  } else {
    // If product exists but images missing, append missing images
    if (imagesArray.length > 0) {
      const existingImages = existing.images || [];
      const existingPaths = new Set(existingImages.map(i => i.image_path));
      const newImgs = imagesArray.filter(i => !existingPaths.has(i.image_path));
      existing.images = existingImages.concat(newImgs);
    }
  }
});

// Write back updated array
const newArrayStr = JSON.stringify(deduped, null, 2);
const newFileContent = fileContent.replace(/export const mockProducts\s*[:=]\s*\[[\s\S]*?\];/, `export const mockProducts = ${newArrayStr};`);
fs.writeFileSync(mockFile, newFileContent, 'utf8');
console.log(`Deduplication complete. Final product count: ${deduped.length}`);
