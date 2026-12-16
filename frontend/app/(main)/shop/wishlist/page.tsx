import Link from 'next/link';

export default function WishlistPage() {
  return (
    <main className="container mx-auto px-4 py-16 flex flex-col items-center justify-center min-h-[60vh]">
      <div className="bg-white p-12 rounded-2xl shadow-xl flex flex-col items-center text-center max-w-lg w-full border border-gray-100">
        <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        </div>
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Your wishlist is empty</h1>
        <p className="text-gray-500 mb-8 leading-relaxed">
          Looks like you haven't added anything to your wishlist yet. Discover our premium auto services and parts to add some.
        </p>
        <Link 
          href="/shop"
          className="inline-flex items-center justify-center px-8 py-3.5 text-base font-semibold text-white bg-[#ff003eeb] rounded-full hover:bg-[#C2002F] hover:scale-105 transition-all duration-300 ease-out shadow-md hover:shadow-lg w-full sm:w-auto"
        >
          Continue Shopping
        </Link>
      </div>
    </main>
  );
}
