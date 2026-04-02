'use client'

import { useState, useEffect } from 'react'
import { Save, Check } from 'lucide-react'

interface Settings {
  businessName: string
  businessEmail: string
  businessPhone: string
  timezone: string
  maxBookingsPerDay: number
  minAdvanceHours: number
  maxAdvanceDays: number
  bufferMinutes: number
  defaultReminderMinutes: number
  studioAddress: string
  stripeSecretKey: string | null
  stripePublishableKey: string | null
  telegramBotToken: string | null
  emailFromAddress: string | null
  emailApiKey: string | null
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  // Form state
  const [businessName, setBusinessName] = useState('')
  const [businessEmail, setBusinessEmail] = useState('')
  const [businessPhone, setBusinessPhone] = useState('')
  const [maxBookingsPerDay, setMaxBookingsPerDay] = useState('3')
  const [minAdvanceHours, setMinAdvanceHours] = useState('6')
  const [maxAdvanceDays, setMaxAdvanceDays] = useState('60')
  const [bufferMinutes, setBufferMinutes] = useState('60')
  const [studioAddress, setStudioAddress] = useState('')
  
  // API Keys
  const [stripeSecretKey, setStripeSecretKey] = useState('')
  const [stripePublishableKey, setStripePublishableKey] = useState('')
  const [telegramBotToken, setTelegramBotToken] = useState('')
  const [emailApiKey, setEmailApiKey] = useState('')
  const [emailFromAddress, setEmailFromAddress] = useState('')

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const res = await fetch('/api/settings')
      const data = await res.json()
      setSettings(data)
      
      // Populate form
      setBusinessName(data.businessName || '')
      setBusinessEmail(data.businessEmail || '')
      setBusinessPhone(data.businessPhone || '')
      setMaxBookingsPerDay(data.maxBookingsPerDay?.toString() || '3')
      setMinAdvanceHours(data.minAdvanceHours?.toString() || '6')
      setMaxAdvanceDays(data.maxAdvanceDays?.toString() || '60')
      setBufferMinutes(data.bufferMinutes?.toString() || '60')
      setStudioAddress(data.studioAddress || '')
      setEmailFromAddress(data.emailFromAddress || '')
    } catch (err) {
      console.error('Failed to load settings:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    setSaved(false)
    
    try {
      const updateData: Record<string, unknown> = {
        businessName,
        businessEmail,
        businessPhone,
        maxBookingsPerDay: parseInt(maxBookingsPerDay),
        minAdvanceHours: parseInt(minAdvanceHours),
        maxAdvanceDays: parseInt(maxAdvanceDays),
        bufferMinutes: parseInt(bufferMinutes),
        studioAddress,
        emailFromAddress
      }

      // Only update API keys if changed (not placeholder)
      if (stripeSecretKey && stripeSecretKey !== '***configured***') {
        updateData.stripeSecretKey = stripeSecretKey
      }
      if (stripePublishableKey && stripePublishableKey !== '***configured***') {
        updateData.stripePublishableKey = stripePublishableKey
      }
      if (telegramBotToken && telegramBotToken !== '***configured***') {
        updateData.telegramBotToken = telegramBotToken
      }
      if (emailApiKey && emailApiKey !== '***configured***') {
        updateData.emailApiKey = emailApiKey
      }

      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      })

      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err) {
      console.error('Failed to save settings:', err)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition
            ${saved 
              ? 'bg-green-600 text-white' 
              : 'bg-blue-600 text-white hover:bg-blue-700'} 
            disabled:opacity-50`}
        >
          {saved ? (
            <>
              <Check className="w-5 h-5" />
              Saved!
            </>
          ) : saving ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Save Changes
            </>
          )}
        </button>
      </div>

      <div className="space-y-8">
        {/* Business Info */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">Business Information</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Business Name
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Business Email
              </label>
              <input
                type="email"
                value={businessEmail}
                onChange={(e) => setBusinessEmail(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Business Phone
              </label>
              <input
                type="tel"
                value={businessPhone}
                onChange={(e) => setBusinessPhone(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Studio Address
              </label>
              <input
                type="text"
                value={studioAddress}
                onChange={(e) => setStudioAddress(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Booking Rules */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">Booking Rules</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Max Bookings/Day (per client)
              </label>
              <input
                type="number"
                value={maxBookingsPerDay}
                onChange={(e) => setMaxBookingsPerDay(e.target.value)}
                min="1"
                max="10"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Minimum Advance (hours)
              </label>
              <input
                type="number"
                value={minAdvanceHours}
                onChange={(e) => setMinAdvanceHours(e.target.value)}
                min="1"
                max="72"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Max Advance (days)
              </label>
              <input
                type="number"
                value={maxAdvanceDays}
                onChange={(e) => setMaxAdvanceDays(e.target.value)}
                min="7"
                max="365"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Buffer Between Meetings (min)
              </label>
              <input
                type="number"
                value={bufferMinutes}
                onChange={(e) => setBufferMinutes(e.target.value)}
                min="0"
                max="120"
                step="15"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Integrations */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Integrations</h2>
          <p className="text-gray-500 text-sm mb-6">Configure payment and notification services</p>
          
          <div className="space-y-6">
            {/* Stripe */}
            <div className="border-b pb-6">
              <h3 className="font-medium text-gray-900 mb-4">Stripe (Payments)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Publishable Key
                  </label>
                  <input
                    type="text"
                    value={stripePublishableKey}
                    onChange={(e) => setStripePublishableKey(e.target.value)}
                    placeholder={settings?.stripePublishableKey || 'pk_...'}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Secret Key
                  </label>
                  <input
                    type="password"
                    value={stripeSecretKey}
                    onChange={(e) => setStripeSecretKey(e.target.value)}
                    placeholder={settings?.stripeSecretKey || 'sk_...'}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Email */}
            <div className="border-b pb-6">
              <h3 className="font-medium text-gray-900 mb-4">Email (Resend)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    From Email Address
                  </label>
                  <input
                    type="email"
                    value={emailFromAddress}
                    onChange={(e) => setEmailFromAddress(e.target.value)}
                    placeholder="bookings@yourdomain.com"
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    API Key
                  </label>
                  <input
                    type="password"
                    value={emailApiKey}
                    onChange={(e) => setEmailApiKey(e.target.value)}
                    placeholder={settings?.emailApiKey || 're_...'}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Telegram */}
            <div>
              <h3 className="font-medium text-gray-900 mb-4">Telegram (Notifications)</h3>
              <div className="max-w-md">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Bot Token
                </label>
                <input
                  type="password"
                  value={telegramBotToken}
                  onChange={(e) => setTelegramBotToken(e.target.value)}
                  placeholder={settings?.telegramBotToken || 'Enter bot token from @BotFather'}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
