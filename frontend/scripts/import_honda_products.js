const fs = require('fs');
const path = require('path');

const SOURCE_DIR = 'F:\\Neranjan\\My business\\Webdevix\\Subsidiaries\\Logivis\\Vehicles\\Honda\\Products';
const DEST_IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'products', 'honda');
const MOCK_FILE = path.join(__dirname, '..', 'helpers', 'mockProducts.ts');
const CONTENT_FILE = path.join(__dirname, 'honda_content.json');

async function importHondaProducts() {
  console.log('Starting Honda Products Import...');

  // 1. Ensure destination image directory exists
  if (!fs.existsSync(DEST_IMG_DIR)) {
    fs.mkdirSync(DEST_IMG_DIR, { recursive: true });
  }

  // 2. Read AI Content
  const aiContent = JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8'));
  console.log(`Loaded ${aiContent.length} product descriptions from AI content.`);

  // 3. Read current mockProducts.ts
  let mockContent = fs.readFileSync(MOCK_FILE, 'utf8');

  // Find highest ID to auto-increment
  let highestId = 1000;
  const idRegex = /"id":\s*(\d+)/g;
  let match;
  while ((match = idRegex.exec(mockContent)) !== null) {
    const id = parseInt(match[1]);
    if (id > highestId) highestId = id;
  }

  console.log(`Highest existing Product ID: ${highestId}`);

  // 4. Process each product folder
  const newProducts = [];
  let nextId = highestId + 1;

  const folders = fs.readdirSync(SOURCE_DIR, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name);

  for (const content of aiContent) {
    const folderName = content.folder_name;
    if (!folders.includes(folderName)) {
      console.warn(`Folder not found for: ${folderName}`);
      continue;
    }

    const folderPath = path.join(SOURCE_DIR, folderName);
    
    // Find all images in this folder
    const files = fs.readdirSync(folderPath);
    const images = files.filter(f => f.endsWith('.jpg') || f.endsWith('.png') || f.endsWith('.webp') || f.endsWith('.jpeg'));
    
    const productImages = [];
    
    images.forEach((img, idx) => {
      const srcPath = path.join(folderPath, img);
      
      // We'll normalize the image name
      const ext = path.extname(img);
      const newImgName = `${content.slug}-${idx + 1}${ext}`;
      const destPath = path.join(DEST_IMG_DIR, newImgName);
      
      // Copy the file
      fs.copyFileSync(srcPath, destPath);
      
      // Add to our product images array
      const imgId = nextId + idx + 100; // arbitrary ID for images
      productImages.push({
        id: imgId,
        alt: content.name,
        image_path: `/images/products/honda/${newImgName}`,
        object_id: nextId,
        order: idx + 1,
        post: 0,
        image: {
          id: imgId,
          alt: content.name,
          image_path: `/images/products/honda/${newImgName}`,
          object_id: nextId,
          order: idx + 1
        }
      });
    });

    if (productImages.length === 0) {
      console.warn(`No images found for ${folderName}`);
      // Fallback dummy image
      productImages.push({
        id: nextId + 100,
        alt: content.name,
        image_path: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/1-home_default/pilot-automotive-universal-fit-black-with-red-trim.jpg',
        object_id: nextId,
        order: 1,
        post: 0,
        image: {
          id: nextId + 100,
          alt: content.name,
          image_path: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/1-home_default/pilot-automotive-universal-fit-black-with-red-trim.jpg',
          object_id: nextId,
          order: 1
        }
      });
    }

    // Determine mock category
    let categoryObj = {
        id: 20,
        name: content.category,
        slug: content.category.toLowerCase().replace(/\\s+/g, '-'),
        description: "",
        parent: 0,
        content_type_id: "product",
        children: []
    };

    const newProduct = {
      id: nextId,
      title: content.name,
      slug: content.slug,
      description: content.description,
      short_description: content.short_description,
      additional_info: "",
      sku: `HONDA-${nextId}`,
      status: "Published",
      created_at: new Date().toISOString(),
      price: content.price,
      compare_price: Math.round(content.price * 1.2),
      stock_quantity: 50,
      in_stock: true,
      location_name: "Honda Warehouse",
      sublocation_name: "Aisle A",
      rating: 5.0,
      reviews_count: Math.floor(Math.random() * 20) + 1,
      brand_name: "Honda Genuine",
      model_name: "Vezel OEM",
      full_model_name: "Honda OEM Part",
      categories: [categoryObj],
      images: productImages,
      author: {
        profile: {
          image_path: "",
          bio: ""
        },
        id: 1,
        email: "admin@starbound.com",
        first_name: "Admin",
        last_name: "User"
      }
    };

    newProducts.push(newProduct);
    nextId++;
  }

  // 5. Inject into mockProducts.ts
  // We need to find the very last closing bracket of the array.
  // The file ends with:
  //   }
  // ];
  
  const insertIndex = mockContent.lastIndexOf('];');
  if (insertIndex === -1) {
    console.error("Could not find the end of the mockProducts array.");
    return;
  }

  // Convert new products to JSON string, but trim the outer brackets [ ]
  let newProductsJson = JSON.stringify(newProducts, null, 2);
  newProductsJson = newProductsJson.substring(1, newProductsJson.length - 1).trim();

  // If there are existing items, add a comma before injecting
  const beforeInject = mockContent.substring(0, insertIndex);
  
  // Find the last object closing brace to add a comma
  const lastBraceIndex = beforeInject.lastIndexOf('}');
  
  if (lastBraceIndex !== -1) {
      const part1 = beforeInject.substring(0, lastBraceIndex + 1);
      const part2 = beforeInject.substring(lastBraceIndex + 1);
      
      const newMockContent = part1 + ',\n  ' + newProductsJson + '\n' + part2 + '];';
      fs.writeFileSync(MOCK_FILE, newMockContent, 'utf8');
      console.log(`Successfully added ${newProducts.length} new Honda products to mockProducts.ts!`);
  } else {
      console.error("Could not parse existing array properly.");
  }
}

importHondaProducts().catch(console.error);
