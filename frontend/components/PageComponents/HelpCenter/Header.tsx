import React from 'react';
import Link from 'next/link';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const TABS = ['All Tickets', 'Started', 'Snoozed', 'Drafts', 'Deleted'] as const;

const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  return (
    <header className="flex justify-between items-center mb-5 bg-white p-4 rounded-lg shadow-md">
      <nav className="flex space-x-4" aria-label="Ticket views">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`pb-1 transition-colors ${
              activeTab === tab
                ? 'text-blue-600 font-semibold border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-blue-600 border-b-2 border-transparent hover:border-blue-600'
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>
      <Link
        href="/profile/contact-support/new"
        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
      >
        New Ticket
      </Link>
    </header>
  );
};

export default Header;
