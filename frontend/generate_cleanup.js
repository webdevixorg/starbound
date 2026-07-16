const fs = require('fs');
const path = require('path');

const mockFile = path.join(__dirname, 'helpers', 'mockProducts.ts');
const sourceDir = 'F:\\Neranjan\\My business\\Webdevix\\Subsidiaries\\Logivis\\Vehicles\\Honda\\Products';

// Read the mockProducts file
let content = fs.readFileSync(mockFile, 'utf8');

// Extract the exported products array (handles possible type annotation)
const arrayMatch = content.match(/export const mockProducts\s*[:=]\s*\[([\s\S]*?)\];/);
if (!arrayMatch) {
  console.error('Could not locate exported mockProducts array');
  process.exit(1);
}

const arrayLiteral = '[' + arrayMatch[1] + ']';

// Remove trailing commas to make it valid JSON
const cleanJson = arrayLiteral.replace(/,\s*([}\]])/g, '$1');
let products;
try {
  products = eval('(' + cleanJson + ')'); // evaluate as JS literal
} catch (e) {
  console.error('Failed to evaluate products array', e);
  process.exit(1);
}

// Deduplicate by title, keeping the first occurrence (preserves description if present)
const seen = new Set();
const deduped = [];
products.forEach(p => {
  if (!seen.has(p.title)) {
    seen.add(p.title);
    deduped.push(p);
  }
});

// Ensure each product has a description; if missing, generate a basic one
function generateDescription(title) {
  return `Experience the premium quality and performance of ${title}. Engineered to meet or exceed OEM specifications, this part delivers reliability and durability for your vehicle.`;
}

deduped.forEach(p => {
  if (!p.description || p.description.trim() === '') {
    p.description = generateDescription(p.title);
    p.short_description = `High-quality ${p.title} for superior performance.`;
  }
});

// Replace the old array with the new one (pretty printed)
const newArrayStr = JSON.stringify(deduped, null, 2);
const newContent = content.replace(/export const mockProducts\s*[:=]\s*\[[\s\S]*?\];/, `export const mockProducts = ${newArrayStr};`);

fs.writeFileSync(mockFile, newContent, 'utf8');
console.log(`Deduplicated ${products.length} → ${deduped.length} products and ensured descriptions.`);
