const fs = require('fs');
const path = require('path');

const mockFile = path.join(__dirname, 'helpers', 'mockProducts.ts');
const sourceDir = 'F:\\Neranjan\\My business\\Webdevix\\Subsidiaries\\Logivis\\Vehicles\\Honda\\Products';

// Read mockProducts content
let content = fs.readFileSync(mockFile, 'utf8');
// Extract the array of products between the first '[' and the matching ']'
const arrayStart = content.indexOf('[');
const arrayEnd = content.lastIndexOf(']');
if (arrayStart === -1 || arrayEnd === -1) {
  console.error('Could not locate products array');
  process.exit(1);
}
const arrayStr = content.slice(arrayStart, arrayEnd + 1);
let products = [];
try {
  // Evaluate as JSON (strip trailing commas, comments if any)
  const jsonStr = arrayStr.replace(/\n/g, '').replace(/\s+/g, ' ');
  products = JSON.parse(jsonStr);
} catch (e) {
  console.error('Failed to parse products JSON', e);
  process.exit(1);
}

// Deduplicate by title, keep first occurrence (which likely has description)
const seen = new Set();
const deduped = [];
products.forEach(p => {
  if (!seen.has(p.title)) {
    seen.add(p.title);
    deduped.push(p);
  }
});

// Ensure each product has a description; if missing or empty, generate a simple AI-like description
function generateDescription(title) {
  return `Experience the premium quality and performance of ${title}. Engineered to meet or exceed OEM specifications, this part delivers reliability and durability for your vehicle.`;
}

deduped.forEach(p => {
  if (!p.description || p.description.trim() === '') {
    p.description = generateDescription(p.title);
    p.short_description = `High-quality ${p.title} for superior performance.`;
  }
});

// Write back to mockProducts.ts – replace the old array with new one
const newArrayStr = JSON.stringify(deduped, null, 2);
const newContent = content.slice(0, arrayStart) + newArrayStr + content.slice(arrayEnd + 1);
fs.writeFileSync(mockFile, newContent, 'utf8');
console.log(`Deduplicated and updated ${products.length} → ${deduped.length} products in mockProducts.ts`);
