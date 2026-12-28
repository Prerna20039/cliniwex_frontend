export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'https://cliniwex-backend-1.onrender.com'

export type Role = 'patient' | 'doctor'

// Separate keys, so a doctor and a patient login never overwrite each other
export const TOKEN_KEY: Record<Role, string> = {
  patient: 'token',
  doctor: 'doctorToken',
}

/** Calls the backend with the role's token; sends the user to login on 401. */
export async function apiFetch<T = any>(
  role: Role,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY[role])
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  })

  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY[role])
    window.location.href = `/${role}/login`
    throw new Error('Please log in again')
  }

  const text = await res.text()
  let data: any = text
  try {
    data = JSON.parse(text)
  } catch {
    // some endpoints return plain text
  }

  if (!res.ok) {
    throw new Error(data?.message || data?.error || text || `Request failed (${res.status})`)
  }
  return data as T
}

export interface PublicDoctor {
  id: number
  name: string
  specialty: string | null
  isLive: boolean
}

export async function listDoctors(): Promise<PublicDoctor[]> {
  const res = await fetch(`${API_URL}/api/doctors/public`)
  if (!res.ok) throw new Error('Could not load doctors')
  return res.json()
}

/** Today's date in the clinic's time zone, as yyyy-mm-dd. */
export const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
