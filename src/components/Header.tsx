'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

interface HeaderProps {
  light?: boolean
}

export default function Header({ light = false }: HeaderProps) {
  return (
    <header className={`fixed top-0 left-0 right-0 z-50 ${light ? 'bg-white/80' : 'bg-slate-900/80'} backdrop-blur-sm`}>
      <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-4">
        <a 
          href="https://sukantratnakar.com" 
          className={`flex items-center gap-2 ${light ? 'text-stone-500 hover:text-stone-700' : 'text-white/60 hover:text-white'} transition text-sm`}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>sukantratnakar.com</span>
        </a>
        <span className={`${light ? 'text-stone-300' : 'text-white/30'}`}>|</span>
        <Link 
          href="/book" 
          className={`flex items-center gap-2 ${light ? 'text-stone-700 hover:text-stone-900' : 'text-white/80 hover:text-white'} transition text-sm font-medium`}
        >
          Book a Session
        </Link>
      </div>
    </header>
  )
}
