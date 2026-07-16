const fs = require('fs');
const path = require('path');

const mockFile = path.join(__dirname, 'helpers', 'mockProducts.ts');

let content = fs.readFileSync(mockFile, 'utf8');

// Find the start of the array after the export line
const exportLineIndex = content.indexOf('export const mockProducts');
if (exportLineIndex === -1) {
  console.error('Export line not found');
  process.exit(1);
}
const arrayStart = content.indexOf('[', exportLineIndex);
const arrayEnd = content.lastIndexOf(']');
if (arrayStart === -1 || arrayEnd === -1) {
  console.error('Array brackets not found');
  process.exit(1);
}

let arrayStr = content.slice(arrayStart, arrayEnd + 1);
// Remove trailing commas before closing brackets to make JSON valid
arrayStr = arrayStr.replace(/,\s*([}\]])/g, '$1');

let products;
try {
  // Evaluate as JavaScript (allow single quotes etc.)
  products = eval('(' + arrayStr + ')');
} catch (e) {
  console.error('Failed to evaluate product array', e);
  process.exit(1);
}

// Deduplicate by title (keep first occurrence which likely has description)
const seen = new Set();
const deduped = [];
for (const p of products) {
  if (!seen.has(p.title)) {
    seen.add(p.title);
    deduped.push(p);
  }
}

// Ensure each product has a description (simple generated if missing)
function genDesc(title) {
  return `Experience the premium quality and performance of ${title}. Engineered to meet or exceed OEM specifications, this part delivers reliability and durability for your vehicle.`;
}

deduped.forEach(p => {
  if (!p.description || p.description.trim() === '') {
    p.description = genDesc(p.title);
    p.short_description = `High-quality ${p.title} for superior performance.`;
  }
});

// Replace the old array with the new pretty-printed one
const newArrayStr = JSON.stringify(deduped, null, 2);
const newContent = content.slice(0, arrayStart) + newArrayStr + content.slice(arrayEnd + 1);
fs.writeFileSync(mockFile, newContent, 'utf8');
console.log(`Deduplicated ${products.length} → ${deduped.length} products and ensured descriptions.`);
