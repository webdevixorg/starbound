const fs = require('fs');
const path = require('path');

const projectRoot = __dirname;
const mockFile = path.join(projectRoot, 'helpers', 'mockProducts.ts');
const sourceDir = 'F:\\Neranjan\\My business\\Webdevix\\Subsidiaries\\Logivis\\Vehicles\\Honda\\Products';
const publicImgRoot = path.join(projectRoot, 'public', 'img', 'honda_products');

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
function genDesc(title) {
  return `Experience the premium quality and performance of ${title}. Engineered to meet or exceed OEM specifications, this part delivers reliability and durability for your vehicle.`;
}

// Load file content
let fileContent = fs.readFileSync(mockFile, 'utf8');
// Locate the start of the array (first '[' after export line)
const exportIdx = fileContent.indexOf('export const mockProducts');
if (exportIdx === -1) { console.error('Export line not found'); process.exit(1); }
const arrayStart = fileContent.indexOf('[', exportIdx);
const arrayEnd = fileContent.lastIndexOf(']');
if (arrayStart === -1 || arrayEnd === -1) { console.error('Array brackets not found'); process.exit(1); }
let arrayStr = fileContent.slice(arrayStart, arrayEnd + 1);
// Remove trailing commas before closing brackets to make eval safe
arrayStr = arrayStr.replace(/,\s*([}\]])/g, '$1');
let products;
try { products = eval('(' + arrayStr + ')'); } catch (e) { console.error('Eval failed', e); process.exit(1); }

// Deduplicate by title (keep first)
const seen = new Set();
let deduped = [];
for (const p of products) {
  if (!seen.has(p.title)) { seen.add(p.title); deduped.push(p); }
}

// Ensure each product has description & short_description
for (const p of deduped) {
  if (!p.description || !p.description.trim()) {
    p.description = genDesc(p.title);
    p.short_description = `High-quality ${p.title} for superior performance.`;
  }
}

// Process source folder to add missing products / images
if (!fs.existsSync(sourceDir)) { console.error('Source directory missing'); process.exit(1); }
const folders = fs.readdirSync(sourceDir, { withFileTypes: true }).filter(d => d.isDirectory());
let nextId = deduped.reduce((max, p) => Math.max(max, p.id), 0) + 1;
for (const dir of folders) {
  const title = dir.name;
  const existing = deduped.find(p => p.title === title);
  const slug = slugify(title);
  const dirPath = path.join(sourceDir, title);
  const imageFiles = fs.readdirSync(dirPath).filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f));
  // copy images
  if (imageFiles.length) {
    const targetDir = path.join(publicImgRoot, slug);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
    for (const img of imageFiles) {
      const src = path.join(dirPath, img);
      const dst = path.join(targetDir, img);
      fs.copyFileSync(src, dst);
    }
  }
  const imagesArray = imageFiles.map((img, idx) => {
    const url = `http://localhost:3000/img/honda_products/${slug}/${encodeURIComponent(img)}`;
    const id = parseInt(`${nextId}${idx}`);
    return { id, alt: `${title} - View ${idx+1}`, image_path: url, object_id: nextId, order: idx+1, post:0, image: { id, alt: `${title} - View ${idx+1}`, image_path: url, object_id: nextId, order: idx+1 } };
  });
  if (!existing) {
    const price = Math.floor(Math.random()*200)+20;
    const newProd = {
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
      regular_price: price+20,
      price,
      sale_price: null,
      stock_quantity: Math.floor(Math.random()*50)+10,
      average_rating: (Math.random()*2+3).toFixed(1),
      reviews_count: Math.floor(Math.random()*100),
      rating: Math.floor(Math.random()*2)+4,
      brand_name: 'Honda',
      model_name: 'Vezel / Fit',
      full_model_name: `Honda Vezel ${title}`,
      categories: [{ id:20, name:'Auto Parts', slug:'auto-parts', description:'', parent:0, content_type_id:'product', children: [] }],
      images: imagesArray,
      author: { profile:{image_path:'', bio:''}, id:1, email:'admin@starbound.com', first_name:'Admin', last_name:'User' }
    };
    deduped.push(newProd);
    nextId++;
  } else {
    // add missing images if any
    if (imagesArray.length) {
      const existingImgs = existing.images || [];
      const existingUrls = new Set(existingImgs.map(i=>i.image_path));
      const newImgs = imagesArray.filter(i=>!existingUrls.has(i.image_path));
      existing.images = existingImgs.concat(newImgs);
    }
  }
}

// Write back updated array
const newArrayStr = JSON.stringify(deduped, null, 2);
const newFileContent = fileContent.slice(0, arrayStart) + newArrayStr + fileContent.slice(arrayEnd + 1);
fs.writeFileSync(mockFile, newFileContent, 'utf8');
console.log(`Cleanup complete. Products count: ${deduped.length}`);
