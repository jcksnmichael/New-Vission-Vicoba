import React from 'react';
import Header from './Header';
import Footer from './Footer';

export default function Layout({ children, user }: { children: React.ReactNode, user: any }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} />
      <main className="flex-grow container mx-auto p-4">{children}</main>
      <Footer />
    </div>
  );
}
