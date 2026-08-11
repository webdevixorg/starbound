# Abstract Carousel/Slider Navigation UI

## Overview
We frequently implement horizontal carousels or simulated sliders (e.g., in "From The Gallery" blog sections) using custom grid layouts and manually crafted SVG arrow buttons (`<button className="w-8 h-8 rounded-full border..."><svg>...</svg></button>`).

## Suggested Improvement
1. **Reusable Navigation Component**: We should abstract the left/right circular arrow navigation into a `<SliderNavigation onPrev={...} onNext={...} />` component.
2. **Standardization**: This ensures the circular button size, border thickness, hover states, and SVG arrow icons are completely uniform across all gallery, blog, and product carousel sections site-wide.
