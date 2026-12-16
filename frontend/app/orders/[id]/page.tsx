'use client';

import React, { useState, useEffect } from 'react';
import { Package, Truck, CheckCircle, Clock, MapPin, AlertCircle, ShoppingBag, Box } from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useParams } from 'next/navigation';
import { formatCurrency } from '@/helpers/common';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

export default function OrderTrackingPage() {
  const params = useParams();
  const orderId = params.id as string;
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (orderId) {
      fetchOrderDetails();
    }
  }, [orderId]);

  const fetchOrderDetails = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/orders/product-orders/${orderId}/`);
      setOrder(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load order tracking details.');
    } finally {
      setLoading(false);
    }
  };

  const STATUS_STEPS = ['pending', 'processing', 'shipped', 'delivered'];
  const STATUS_LABELS: Record<string, string> = {
    'pending': 'Order Received',
    'processing': 'Processing',
    'shipped': 'In Transit',
    'delivered': 'Delivered',
    'cancelled': 'Cancelled'
  };

  const getCurrentStepIndex = (status: string) => {
    if (status === 'cancelled') return -1;
    return STATUS_STEPS.indexOf(status);
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
        <Skeleton height={200} className="rounded-3xl" />
        <Skeleton height={400} className="rounded-3xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center">
        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <AlertCircle className="w-10 h-10 text-slate-400" />
        </div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Order Not Found</h1>
        <p className="text-slate-500 mt-2 font-medium">We couldn't find an order with this ID. Please double check your tracking link.</p>
      </div>
    );
  }

  const stepIndex = getCurrentStepIndex(order.status);
  const isCancelled = order.status === 'cancelled';

  return (
    <div className="bg-slate-50 min-h-screen pb-20 pt-8">
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Header Summary */}
        <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200/60">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <ShoppingBag className="w-6 h-6 text-[#C2002F]" />
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">Track Your Order</h1>
              </div>
              <p className="text-slate-500 font-medium">
                Order ID: <span className="font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">#{order.id.toString().padStart(5, '0')}</span>
              </p>
            </div>

            <div className="text-left md:text-right">
              <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Total Amount</p>
              <p className="text-3xl font-black text-slate-900 tracking-tight">{formatCurrency(parseFloat(order.total_price))}</p>
            </div>
          </div>
        </div>

        {/* Tracking Timeline */}
        <div className="bg-white rounded-3xl p-6 md:p-10 shadow-sm border border-slate-200/60 overflow-hidden relative">
          <h2 className="text-xl font-bold text-slate-900 mb-8 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#C2002F]" /> 
            Delivery Status
          </h2>

          {isCancelled ? (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center">
              <XCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
              <h3 className="text-xl font-black text-rose-900">Order Cancelled</h3>
              <p className="text-rose-600 font-medium mt-1">This order has been cancelled and will not be fulfilled.</p>
            </div>
          ) : (
            <div className="relative">
              {/* Progress Line */}
              <div className="absolute top-6 left-8 right-8 h-1.5 bg-slate-100 rounded-full z-0 hidden md:block">
                <div 
                  className="absolute top-0 left-0 h-full bg-gradient-to-r from-orange-400 to-[#FF003E] rounded-full transition-all duration-700"
                  style={{ width: `${(Math.max(0, stepIndex) / (STATUS_STEPS.length - 1)) * 100}%` }}
                ></div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-8 md:gap-4 relative z-10">
                {STATUS_STEPS.map((step, idx) => {
                  const isCompleted = idx <= stepIndex;
                  const isCurrent = idx === stepIndex;
                  
                  let Icon = Clock;
                  if (step === 'pending') Icon = Package;
                  if (step === 'processing') Icon = Box;
                  if (step === 'shipped') Icon = Truck;
                  if (step === 'delivered') Icon = CheckCircle;

                  return (
                    <div key={step} className="flex md:flex-col items-center gap-4 md:gap-3 text-center group">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 ${
                        isCompleted 
                          ? 'bg-[#ff003eeb] text-white shadow-lg shadow-orange-500/30' 
                          : 'bg-slate-100 text-slate-400 border border-slate-200'
                      } ${isCurrent ? 'ring-4 ring-orange-500/20 scale-110' : ''}`}>
                        <Icon className={`w-5 h-5 ${isCurrent ? 'animate-bounce-subtle' : ''}`} />
                      </div>
                      <div className="text-left md:text-center">
                        <p className={`font-bold ${isCompleted ? 'text-slate-900' : 'text-slate-400'}`}>
                          {STATUS_LABELS[step]}
                        </p>
                        <p className="text-xs text-slate-500 font-medium mt-0.5 max-w-[140px] mx-auto hidden md:block">
                          {isCurrent ? 'Currently in this stage' : isCompleted ? 'Completed' : 'Pending'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Order Details & Items */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200/60">
            <h2 className="text-xl font-bold text-slate-900 mb-6">Items in Order</h2>
            <div className="space-y-4">
              {order.items?.map((item: any) => (
                <div key={item.id} className="flex items-center gap-4 p-4 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all">
                  <div className="w-16 h-16 bg-white rounded-xl border border-slate-200 flex items-center justify-center shrink-0">
                    <Package className="w-8 h-8 text-slate-300" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-slate-900 line-clamp-1">{item.product_title || `Product #${item.product}`}</h3>
                    <p className="text-sm font-medium text-slate-500">Qty: {item.quantity}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-slate-900">{formatCurrency(parseFloat(item.price))}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-8">
            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200/60">
              <h2 className="text-xl font-bold text-slate-900 mb-4">Delivery Address</h2>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <p className="text-slate-900 font-bold mb-1">{order.full_name}</p>
                <p className="text-slate-600 font-medium text-sm leading-relaxed">
                  {order.address}<br/>
                  {order.city}, {order.postal_code}<br/>
                  {order.country}
                </p>
                <div className="mt-3 pt-3 border-t border-slate-200/80 text-sm">
                  <span className="text-slate-500 font-bold">Phone:</span> <span className="text-slate-700">{order.phone}</span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 md:p-8 shadow-xl border border-slate-700 text-white">
              <h2 className="text-xl font-bold mb-4">Need Help?</h2>
              <p className="text-slate-400 text-sm font-medium mb-6">If you have any questions regarding your order, our support team is here to help.</p>
              <button className="w-full py-3 px-4 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-sm border border-white/20 transition-colors">
                Contact Support
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

// Missing icon import fallback for XCircle
function XCircle(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </svg>
  );
}
