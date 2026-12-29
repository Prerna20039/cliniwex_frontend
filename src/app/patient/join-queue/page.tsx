'use client'

import { apiFetch, listDoctors, PublicDoctor } from '@/src/app/lib/api'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/src/app/components/ui/button'
import { useRouter } from 'next/navigation'

export default function JoinQueuePage() {
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [patientName, setPatientName] = useState('')
  const [doctors, setDoctors] = useState<PublicDoctor[]>([])
  const [doctorId, setDoctorId] = useState<number | null>(null)
  const router = useRouter()
  // Same key for retries of one booking, so a lost response cannot book twice
  const bookingKey = useRef<{ doctorId: number | null; key: string } | null>(null)

  useEffect(() => {
    listDoctors()
      .then((list) => {
        setDoctors(list)
        setDoctorId((list.find((d) => d.isLive) ?? list[0])?.id ?? null)
      })
      .catch((e) => alert(e.message))
  }, [])

  // Check token on mount
  useEffect(() => {
    const token = localStorage.getItem('token')
    const name = localStorage.getItem('patientName')

    if (!token) {
      router.push('/patient/login') // Redirect if not logged in
      return
    }

    setPatientName(name || 'Patient')
  }, [router])

  const handleJoinQueue = async () => {
    try {
      setLoading(true)
      if (bookingKey.current?.doctorId !== doctorId) {
        bookingKey.current = { doctorId, key: crypto.randomUUID() }
      }
      const result = await apiFetch('patient', '/api/appointments/book', {
        method: 'POST',
        headers: { 'Idempotency-Key': bookingKey.current.key },
        body: JSON.stringify({ doctorId, reason }),
      })
      bookingKey.current = null
      alert(result.message)
      setReason('')
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-card border rounded-xl p-6">
        <h1 className="text-2xl font-bold mb-2">
          Join Today's Queue
        </h1>

        <p className="text-muted-foreground mb-6">
          Welcome, {patientName}. Appointments are only available for today.
        </p>

        <div className="space-y-4">
          <div>
            <label className="font-medium">Doctor</label>
            <select
              value={doctorId ?? ''}
              onChange={(e) => setDoctorId(Number(e.target.value))}
              className="w-full mt-2 p-3 border rounded-lg bg-muted"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.isLive ? '(live)' : '(offline)'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-medium">Reason for Visit</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder="Enter your symptoms..."
              className="w-full border rounded-lg p-3 mt-2"
              required
            />
          </div>

          <Button
            onClick={handleJoinQueue}
            disabled={loading || !reason.trim() || doctorId === null}
          >
            {loading ? "Joining..." : "Join Queue"}
          </Button>
        </div>
      </div>
    </div>
  )
}