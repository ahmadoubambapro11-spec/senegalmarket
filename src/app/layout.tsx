import type { Metadata } from 'next';
import { Outfit, Syne } from 'next/font/google';
import { SiteHeader } from '@/components/site-header';
import { WhatsAppButton } from '@/components/whatsapp-button';
import './globals.css';

const syne = Syne({
  subsets: ['latin'],
  weight: ['700', '800'],
  variable: '--font-syne',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-outfit',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: 'Senegal Market — La marketplace du Sénégal',
    template: '%s · Senegal Market',
  },
  description:
    'Achetez et vendez au Sénégal en toute sécurité. Paiement mobile money, livraison dans tout le pays.',
  openGraph: {
    type: 'website',
    locale: 'fr_SN',
    siteName: 'Senegal Market',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className={`${syne.variable} ${outfit.variable}`}>
        <SiteHeader />
        {children}
        <WhatsAppButton />
      </body>
    </html>
  );
}
