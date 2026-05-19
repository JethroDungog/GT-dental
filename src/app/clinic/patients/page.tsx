import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { UserPlus, Search } from 'lucide-react'

export default async function PatientsPage() {
  const supabase = await createClient()
  const { data: patients } = await supabase
    .from('patients')
    .select('id, first_name, last_name, phone, email, date_of_birth, sex')
    .order('last_name', { ascending: true })
    .limit(50)

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Patients</h1>
          <p className="text-slate-400 mt-1">{patients?.length || 0} patients registered</p>
        </div>
        <Link href="/clinic/patients/new" className="btn-primary">
          <UserPlus size={16} /> Add Patient
        </Link>
      </div>

      <div className="glass-card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Sex</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {!patients || patients.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-12 text-slate-500">
                  No patients yet. Add your first patient.
                </td>
              </tr>
            ) : (
              patients.map((p) => (
                <tr key={p.id}>
                  <td className="font-medium">{p.last_name}, {p.first_name}</td>
                  <td className="text-slate-400">{p.phone}</td>
                  <td className="text-slate-400">{p.email || '—'}</td>
                  <td className="text-slate-400 capitalize">{p.sex?.toLowerCase()}</td>
                  <td>
                    <Link href={`/clinic/patients/${p.id}`}
                      className="text-xs text-blue-400 hover:text-blue-300">
                      View →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
