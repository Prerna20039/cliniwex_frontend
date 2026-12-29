'use client'

import { API_URL, apiFetch, today } from '@/src/app/lib/api'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Button } from '@/src/app/components/ui/button'
import { StatCard } from '@/src/app/components/common/stats-card'
import { StatusBadge } from '@/src/app/components/common/status-badge'
import { useRouter } from 'next/navigation'
import AgentBot from '@/src/app/components/common/chatbot'
import FloatingAIChat from '@/src/app/components/common/floatingchatbot'
import SockJS from 'sockjs-client'
import { Client } from '@stomp/stompjs'


type AppointmentStatus =
  'pending' | 'confirmed' | 'completed' | 'cancelled' | 'in-progress' | 'waiting'

interface StatsResponse {
  yourToken: number
  currentToken: number
  patientsAhead: number
  estimatedWaitMinutes: number
}

interface Appointment {
  id: number
  doctor: string
  date: string
  time: string
  status: AppointmentStatus
  type: string
}

const statsConfig = [
  { key: 'yourToken' as const, label: 'Your Token', description: 'Today', icon: '🎟️', prefix: '#' },
  { key: 'currentToken' as const, label: 'Current Token', description: 'Now Serving', icon: '👨‍⚕️', prefix: '#' },
  { key: 'patientsAhead' as const, label: 'Patients Ahead', description: 'In Queue', icon: '👥', prefix: '' },
  { key: 'estimatedWaitMinutes' as const, label: 'Estimated Wait', description: 'Approximate', icon: '⏱️', suffix: ' mins' },
]



export default function PatientDashboard() {
  const [patientName, setPatientName] = useState<string>('Patient')
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cancellingId, setCancellingId] = useState<number | null>(null)

  const router = useRouter()
  const getPatientId = () => localStorage.getItem('patientId')

  const fetchStats = () => apiFetch<StatsResponse>('patient', '/api/patient/stats')

  const fetchAppointments = async (): Promise<Appointment[]> => {
    const data = await apiFetch<any[]>('patient', '/api/appointments/my')
    return data
      .filter((a) => a.appointmentDate === today())
      .map((a) => ({
        id: a.appointmentId,
        doctor: `Doctor ${a.doctorId}`,
        date: a.appointmentDate,
        time: a.appointmentTime,
        status: a.status,
        type: 'Consultation',
      }))
  }

  const handleCancel = async (appointmentId: number) => {
    if (!window.confirm('Cancel this appointment? You will lose your place in the queue.')) return

    try {
      setCancellingId(appointmentId)
      await apiFetch('patient', `/api/appointments/${appointmentId}/cancel`, { method: 'PUT' })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not cancel')
    } finally {
      // Refresh either way: the doctor may have changed the status meanwhile
      try {
        setAppointments(await fetchAppointments())
        setStats(await fetchStats())
      } catch (err) {
        console.error('Refresh failed:', err)
      }
      setCancellingId(null)
    }
  }

useEffect(() => {
  const loadDashboard = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const storedName = localStorage.getItem('patientName')
      if (storedName) setPatientName(storedName)

      const statsData = await fetchStats()
      const aptData = await fetchAppointments()

      setStats(statsData)
      setAppointments(aptData)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load dashboard'
      )
    } finally {
      setIsLoading(false)
    }
  }

  if (!localStorage.getItem('token')) {
    router.replace('/patient/login')
    return
  }

  loadDashboard()
}, [router])

useEffect(() => {

  const patientId = localStorage.getItem('patientId')

  if (!patientId) return

  const client = new Client({
    webSocketFactory: () => new SockJS(`${API_URL}/ws`),
    connectHeaders: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    reconnectDelay: 5000,
  })

  client.onConnect = () => {
    client.subscribe(`/topic/stats/${patientId}`, (message) => {
      setStats(JSON.parse(message.body))
    })
    // Catch up on anything missed while disconnected
    apiFetch<StatsResponse>('patient', '/api/patient/stats').then(setStats).catch(console.error)
  }

  client.onStompError = (frame) => {
    console.error('STOMP Error', frame)
  }

  client.onWebSocketError = (error) => {
    console.error('WebSocket Error', error)
  }

  client.activate()

  return () => {
    client.deactivate()
  }

}, [])

  const statCards = stats
    ? statsConfig.map((config) => ({
        icon: config.icon,
        label: config.label,
        value: `${config.prefix || ''}${stats[config.key]}${config.suffix || ''}`,
        description: config.description,
      }))
    : []

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (error || !stats) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 text-center">
        <p className="text-red-500">{error || 'Failed to load data'}</p>
        <Button onClick={() => window.location.reload()} className="mt-4">
          Retry
        </Button>
      </div>
    )
  }

  const handleLogout = () => {
  localStorage.clear()
  router.push('/patient/login')
}

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 space-y-8">

      {/* Hero */}
      <div className="rounded-3xl bg-primary text-white p-8 shadow-lg">
        <h1 className="text-3xl font-bold">
          Welcome, {patientName} 
        </h1>

        <div className="mt-6 flex flex-wrap gap-6">
          <div>
            <p className="text-sm text-white/70">Your Token</p>
            <p className="text-3xl font-bold">#{stats.yourToken}</p>
          </div>

          <div>
            <p className="text-sm text-white/70">Now Serving</p>
            <p className="text-3xl font-bold">#{stats.currentToken}</p>
          </div>

          <div>
            <p className="text-sm text-white/70">Wait Time</p>
            <p className="text-3xl font-bold">
              {stats.estimatedWaitMinutes} mins
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
  <Link href="/patient/queue-status">
    <Button variant="secondary">
      View Live Queue
    </Button>
  </Link>

  <Link href="/patient/profile">
    <Button
      variant="outline"
      className="bg-white text-primary hover:bg-gray-100"
    >
      Edit Profile
    </Button>
  </Link>

  <Button
    variant="destructive"
    className="bg-white text-primary hover:bg-gray-100"
    onClick={handleLogout}
  >
    Logout
  </Button>
</div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {statCards.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      {/* Appointments */}
      <div className="bg-card border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold mb-6">Today's Appointment</h2>

        {appointments.length > 0 ? (
          appointments.map((apt) => (
            <div
              key={apt.id}
              className="border rounded-xl p-4 flex justify-between"
            >
              <div>
                <p className="font-semibold">{apt.doctor}</p>
                <p className="text-sm text-muted-foreground">
                  {apt.date} • {apt.time}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={apt.status} />
                {['PENDING', 'ACCEPTED'].includes(apt.status.toUpperCase()) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={cancellingId === apt.id}
                    onClick={() => handleCancel(apt.id)}
                  >
                    {cancellingId === apt.id ? 'Cancelling...' : 'Cancel'}
                  </Button>
                )}
              </div>
            </div>
          ))
        ) : (
          <p className="text-muted-foreground">No appointments today</p>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-3">
        <Button onClick={() => router.push('/patient/join-queue')}>Join Queue</Button>
      </div>
      <FloatingAIChat />
    </div>
  )
}