import React, { useMemo } from 'react';
import { useCart } from '@/context/CartContext';
import { useRouter } from 'next/navigation';
import SafeImage from '@/components/UI/SafeImage';
import { useModal } from '@/context/ModalAlertContext';
import { formatCurrency } from '@/helpers/common';
import { getPublicImageUrl } from '@/helpers/media';

interface SidebarCartProps {
  isOpen: boolean;
  onClose: () => void;
}

const SidebarCart: React.FC<SidebarCartProps> = ({ isOpen, onClose }) => {
  const { state, dispatch } = useCart();
  const router = useRouter();

  const { showModal } = useModal();

  const handleShowModal = () => {
    showModal('CONFIRM_ACTION', handleClearCart);
  };

  const handleIncrement = (id: number) => {
    dispatch({ type: 'INCREMENT_QUANTITY', payload: { id } });
  };

  const handleDecrement = (id: number) => {
    dispatch({ type: 'DECREMENT_QUANTITY', payload: { id } });
  };

  const handleRemove = (id: number) => {
    dispatch({ type: 'REMOVE_FROM_CART', payload: { id } });
  };

  const totalPrice = useMemo(
    () =>
      state.items.reduce(
        (total, item) => total + item.price * item.quantity,
        0
      ),
    [state.items]
  );

  const handleClearCart = () => {
    localStorage.removeItem('cart');
    dispatch({
      type: 'CLEAR_CART',
      payload: {}, // Pass an empty object as the payload
    });
  };

  return (
    <div
      className={`fixed top-0 right-0 h-full w-80 bg-white shadow-lg transform transition-transform ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      } z-[100]`}
    >
      <div className="flex justify-between items-center p-4 border-b">
        <h2 className="text-lg font-bold">Your Cart</h2>
        <button onClick={onClose} className="text-gray-600 hover:text-gray-900">
          &times;
        </button>
      </div>
      <div className="p-4">
        {state.items.length === 0 ? (
          <div className="text-center text-gray-600">
            <p>Your cart is empty.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col space-y-4">
              {state.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between border-b pb-2"
                >
                  <div className="flex items-center">
                    <SafeImage
                      alt={getPublicImageUrl('products', item.id, item.image)}
                      className="h-12 w-12 rounded object-cover mb-6 mr-6"
                      images={[
                        {
                          image_path: getPublicImageUrl(
                            'products',
                            item.id,
                            item.image
                          ),
                        },
                      ]}
                      width={400}
                      height={200}
                    />

                    <div className="ml-3">
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-sm text-gray-500">
                        {formatCurrency(item.price)} x {item.quantity}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      className="text-gray-500 hover:text-gray-800"
                      onClick={() => handleDecrement(item.id)}
                    >
                      -
                    </button>
                    <p>{item.quantity}</p>
                    <button
                      className="text-gray-500 hover:text-gray-800"
                      onClick={() => handleIncrement(item.id)}
                    >
                      +
                    </button>
                    <button
                      className="text-red-500 hover:text-red-700"
                      onClick={() => handleRemove(item.id)}
                    >
                      &times;
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <div className="flex justify-between">
                <span className="text-gray-600">Total</span>
                <span className="font-bold">{formatCurrency(totalPrice)}</span>
              </div>

              <div className="actions-wrapper flex justify-between my-2">
                <a
                  onClick={handleShowModal}
                  className="mb-4 text-[#C2002F] underline hover:text-[#990025] cursor-pointer"
                >
                  Clear All
                </a>
              </div>

              <div className="flex justify-between gap-2">
                <div className="flex justify-center flex-1">
                  <button
                    onClick={() => router.push('/shop/cart')}
                    className="bg-white border border-[#ff003eeb] text-[#C2002F] hover:bg-[#FFF0F3] font-semibold text-sm text-center py-2 px-4 rounded mt-4 w-full transition-colors"
                  >
                    View Cart
                  </button>
                </div>
                <div className="flex justify-center flex-1">
                  <button
                    onClick={() => router.push('/shop/checkout')}
                    className="bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white font-semibold text-sm text-center py-2 px-4 rounded mt-4 w-full transition-colors"
                  >
                    Proceed to Checkout
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default SidebarCart;
