const fs = require('fs');
const path = require('path');

const frontendDir = "f:\\Web Server\\GitHub\\Starbound Project\\starbound\\frontend";
const imgRegex = /<img\b(?![^>]*loading=)[^>]*>/gi;

function processFile(filepath) {
    const content = fs.readFileSync(filepath, 'utf8');
    const newContent = content.replace(imgRegex, match => match.replace('<img', '<img loading="lazy"'));

    if (newContent !== content) {
        fs.writeFileSync(filepath, newContent, 'utf8');
        console.log(`Updated: ${filepath}`);
    }
}

function walk(dir) {
    fs.readdirSync(dir).forEach(file => {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            if (file !== 'node_modules' && file !== '.next') walk(fullPath);
        } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.jsx')) {
            processFile(fullPath);
        }
    });
}

walk(frontendDir);
