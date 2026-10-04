import os

base_path = r'c:\Users\infow\Desktop\Github\Starbound Project\starbound\frontend\app\portal\staff'

pages = {
    'ops/page.tsx': ('Dispatch Control', 'Briefcase', 'operations_manager'),
    'ops/reporting/page.tsx': ('Reporting', 'BarChart', 'operations_manager'),
    'support/page.tsx': ('Support Tickets', 'Headset', 'customer_support'),
    'support/customers/page.tsx': ('Customers', 'Users', 'customer_support'),
    'warehouse/page.tsx': ('Inventory Management', 'Boxes', 'warehouse_staff'),
    'warehouse/shipments/page.tsx': ('Shipments', 'Package', 'warehouse_staff'),
    'admin/page.tsx': ('Admin Overview', 'Briefcase', 'admin_staff'),
}

template = """'use client';

import React from 'react';
import { {icon} } from 'lucide-react';

export default function {component_name}() {{
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-green-100 rounded-xl">
          <{icon} className="w-6 h-6 text-green-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
          <p className="text-gray-500 text-sm">Manage your {title_lower} tasks and workflows.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center min-h-[400px] flex flex-col items-center justify-center">
        <{icon} className="w-16 h-16 text-gray-200 mb-4" />
        <h3 className="text-xl font-bold text-gray-700">{title} Dashboard</h3>
        <p className="text-gray-500 mt-2 max-w-md">
          This module is currently being provisioned for your staff role. Your customized {title_lower} interface will appear here shortly.
        </p>
      </div>
    </div>
  );
}}
"""

for rel_path, (title, icon, role) in pages.items():
    full_path = os.path.join(base_path, rel_path)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    
    comp_name = title.replace(' ', '') + 'Page'
    content = template.format(title=title, icon=icon, component_name=comp_name, title_lower=title.lower())
    
    with open(full_path, 'w', encoding='utf-8') as f:
        f.write(content)
    print(f'Created {rel_path}')
