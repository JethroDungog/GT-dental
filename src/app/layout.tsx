import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Toaster } from 'react-hot-toast'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'GT Dental Clinic',
  description: 'Book appointments, view your dental records, and message our clinic team online.',
  keywords: ['dental clinic', 'book appointment', 'GT Dental', 'dentist'],
  openGraph: {
    title: 'GT Dental Clinic',
    description: 'Your trusted dental care partner.',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1e293b',
              color: '#f1f5f9',
              border: '1px solid #334155',
              borderRadius: '12px',
            },
          }}
        />
      </body>
    </html>
  )
}
