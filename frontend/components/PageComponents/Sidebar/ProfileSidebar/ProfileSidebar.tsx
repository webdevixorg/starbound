import { createContext, useState, ReactNode } from 'react';
import MenuIcon from '@/components/UI/Icons/Menu';
import Link from 'next/link';

interface SidebarContext {
  expanded: boolean;
  setExpanded: React.Dispatch<React.SetStateAction<boolean>>;
}

export const SidebarContext = createContext<SidebarContext>({
  expanded: true,
  setExpanded: () => {},
});

interface SidebarProps {
  children: ReactNode;
}

export default function Sidebar({ children }: SidebarProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <aside className={`h-full transition-all duration-300 ${expanded ? 'w-64' : 'w-20'} shrink-0`}>
      <nav className="h-full flex flex-col bg-white/80 backdrop-blur-2xl border-r border-white/60 shadow-[4px_0_24px_rgba(0,0,0,0.02)] relative z-20">
        
        {/* Top Branding Section */}
        <div className="p-4 flex items-center justify-between border-b border-gray-100/50 min-h-[72px]">
          <Link 
            href="/" 
            className={`font-bold text-xl tracking-tight text-gray-900 transition-all duration-300 overflow-hidden ${expanded ? 'w-auto opacity-100' : 'w-0 opacity-0 hidden'}`}
          >
            Starbound<span className="text-[#e05c0b]">.</span>
          </Link>
          <button
            onClick={() => setExpanded((curr) => !curr)}
            className="p-2 rounded-xl bg-gray-50 hover:bg-gray-100/80 text-gray-600 hover:text-black transition-all border border-gray-100 flex-shrink-0 focus:outline-none"
            aria-label="Toggle Sidebar"
          >
            <MenuIcon />
          </button>
        </div>

        {/* Navigation Links */}
        <SidebarContext.Provider value={{ expanded, setExpanded }}>
          <ul className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-gray-300 transition-colors">
            {children}
          </ul>
        </SidebarContext.Provider>

        {/* Footer profile snippet could go here in the future */}
      </nav>
    </aside>
  );
}
