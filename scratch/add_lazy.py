import os
import re

frontend_dir = r"f:\Web Server\GitHub\Starbound Project\starbound\frontend"

img_regex = re.compile(r'<img\b(?![^>]*loading=)[^>]*>', re.IGNORECASE)

def process_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    new_content = img_regex.sub(lambda m: m.group(0).replace('<img', '<img loading="lazy"'), content)

    if new_content != content:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated: {filepath}")

for root, _, files in os.walk(frontend_dir):
    for file in files:
        if file.endswith('.tsx') or file.endswith('.jsx'):
            process_file(os.path.join(root, file))
