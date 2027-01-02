import React from 'react';
import { MenuItem } from './sidebarMenuItems';

import DashBoardIcon from '@/components/UI/Icons/DashBoard';
import Cart from '@/components/UI/Icons/Cart';
import HistoryIcon from '@/components/UI/Icons/History';
import ArticleIcon from '@/components/UI/Icons/Article';
import ProductIcon from '@/components/UI/Icons/Product';
import User from '@/components/UI/Icons/User';
import CogWheelIcon from '@/components/UI/Icons/CogWheel';
import ImageIcon from '@/components/UI/Icons/Image';
import { Megaphone, Landmark, KeyRound, Workflow, Mail, Activity } from 'lucide-react';
const adminMenuItems: MenuItem[] = [
  {
    href: '/admin',
    icon: <DashBoardIcon size={20} />,
    text: 'Admin Dashboard',
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '/admin/orders',
    icon: <Cart size={20} />,
    text: 'All Orders',
    alert: true,
    type: ['admin', 'staff'],
  },
  {
    href: '/admin/mail',
    icon: <Mail size={20} />,
    text: 'Mail',
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '/admin/accounting',
    icon: <Landmark size={20} />,
    text: 'Accounting',
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '/admin/workflows',
    icon: <Workflow size={20} />,
    text: 'Workflows',
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '/admin/diagnostics',
    icon: <Activity size={20} />,
    text: 'Diagnostic Advisory',
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '/admin/reviews',
    icon: <HistoryIcon size={20} />,
    text: 'All Reviews',
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '#',
    icon: <ArticleIcon size={20} />,
    text: 'Posts',
    subLinks: [
      { href: '/admin/posts', icon: '', label: 'All Posts' },
      { href: '/admin/posts/add-post', icon: '', label: 'Add Post' },
      {
        href: '/admin/categories?type=post',
        icon: '',
        label: 'Post Categories',
      },
    ],
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '#',
    icon: <ProductIcon size={20} />,
    text: 'Products',
    subLinks: [
      {
        href: '/admin/products',
        icon: '',
        label: 'All Products',
      },
      {
        href: '/admin/products/add-product',
        icon: '',
        label: 'Add Products',
      },
      {
        href: '/admin/categories?type=product',
        icon: '',
        label: 'Product Categories',
      },
      {
        href: '/admin/entities',
        icon: '',
        label: 'Vehicle Makers',
      },
    ],
    alert: false,
    type: ['admin'],
  },
  {
    href: '#',
    icon: <ProductIcon size={20} />,
    text: 'Service Operations',
    subLinks: [
      {
        href: '/admin/service-centers',
        icon: '',
        label: 'Service Centers',
      },
      {
        href: '/admin/service-types',
        icon: '',
        label: 'Service Types',
      },
    ],
    alert: false,
    type: ['admin'],
  },
  {
    href: '/admin/social-marketing',
    icon: <Megaphone size={20} />,
    text: 'Social Marketing',
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '/admin/media',
    icon: <ImageIcon size={20} />,
    text: 'Media Library',
    alert: false,
    type: ['admin', 'staff'],
  },
  {
    href: '/admin/staff',
    icon: <User size={20} />,
    text: 'Platform Staff',
    alert: false,
    type: ['admin'],
  },
  {
    href: '/admin/profile',
    icon: <User size={20} />,
    text: 'Admin Profile',
    alert: false,
    type: ['admin'],
  },
  {
    href: '/staff/profile',
    icon: <User size={20} />,
    text: 'Staff Profile',
    alert: false,
    type: ['staff'],
  },
  {
    href: '#',
    icon: <CogWheelIcon size={20} />,
    text: 'Site Settings',
    subLinks: [
      {
        href: '/admin/front-page',
        icon: '',
        label: 'Front Page Settings',
      },
      {
        href: '/admin/footer-settings',
        icon: '',
        label: 'Footer Settings',
      },
      {
        href: '/admin/main-menu',
        icon: '',
        label: 'Main Menu Settings',
      },
    ],
    alert: false,
    type: ['admin'],
  },
  {
    href: '/admin/integrations',
    icon: <KeyRound size={20} />,
    text: 'Integrations & Keys',
    alert: false,
    type: ['admin'],
  },
  {
    href: '/admin/company-details',
    icon: <CogWheelIcon size={20} />,
    text: 'Company Details',
    alert: false,
    type: ['admin'],
  },
];

export default adminMenuItems;
