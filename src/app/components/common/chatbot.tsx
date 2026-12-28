'use client'

import { useEffect, useState } from 'react'
import { apiFetch, listDoctors, PublicDoctor } from '@/src/app/lib/api'

// Rule-based auto-booking. It is deliberately not labelled as AI.
export default function AutoJoinBox() {
  const [doctors, setDoctors] = useState<PublicDoctor[]>([])
  const [doctorId, setDoctorId] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    listDoctors()
      .then((list) => {
        setDoctors(list)
        setDoctorId(list[0]?.id ?? null)
      })
      .catch((e) => setMessage(e.message))
  }, [])

  const request = async () => {
    setLoading(true)
    try {
      setMessage(
        await apiFetch<string>('patient', '/api/agent/join-when-live', {
          method: 'POST',
          body: JSON.stringify({ doctorId }),
        })
      )
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md border rounded-2xl shadow-lg bg-white overflow-hidden">
      <div className="p-3 border-b font-bold text-center bg-blue-600 text-white">
        Auto-join queue
      </div>
      <div className="p-4 space-y-3 text-sm text-black">
        <p>Book me automatically if this doctor goes live today.</p>
        <select
          value={doctorId ?? ''}
          onChange={(e) => setDoctorId(Number(e.target.value))}
          className="w-full border rounded-lg p-2"
        >
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <button
          onClick={request}
          disabled={loading || doctorId === null}
          className="w-full bg-blue-600 text-white rounded-lg py-2 disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Book me when live'}
        </button>
        {message && <p className="text-gray-700">{message}</p>}
      </div>
    </div>
  )
}
