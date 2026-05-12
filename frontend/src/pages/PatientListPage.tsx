import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Plus, Phone, Calendar, ChevronRight } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { patientsApi } from '../api/client';
import { usePatientStore } from '../store/patientStore';

export function PatientListPage() {
  const { searchQuery, setSearchQuery } = usePatientStore();
  const [page, setPage] = useState(1);
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['patients', searchQuery, page],
    queryFn: () => patientsApi.list({ search: searchQuery || undefined, page, limit: 20 }),
    placeholderData: (prev) => prev,
  });

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="max-w-6xl mx-auto animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Patients</h1>
          <p className="page-subtitle">{data?.total ?? 0} patients registered</p>
        </div>
        <Link to="/patients/new" className="btn-primary" id="btn-new-patient">
          <Plus className="w-4 h-4" />
          New Patient
        </Link>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          id="patient-search"
          type="search"
          className="input pl-10"
          placeholder="Search by name or phone number..."
          value={searchQuery}
          onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
        />
      </div>

      {/* Table */}
      <div className="table-container">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Date of Birth</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Visits</th>
                <th>Registered</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data?.data?.map((p: any) => (
                <tr
                  key={p.id}
                  onClick={() => navigate(`/patients/${p.id}`)}
                  className="cursor-pointer"
                  id={`patient-row-${p.id}`}
                >
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-600/70 to-purple-600/70 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                        {p.firstName?.charAt(0)}{p.lastName?.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">
                          {p.lastName}, {p.firstName}
                        </p>
                        <p className="text-xs font-semibold text-slate-600 capitalize">{p.sex?.toLowerCase()}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-slate-800 font-medium">
                    {format(parseISO(p.dateOfBirth), 'MMM d, yyyy')}
                  </td>
                  <td>
                    <span className="flex items-center gap-1.5 text-slate-800 font-medium">
                      <Phone className="w-3.5 h-3.5" />
                      {p.phone}
                    </span>
                  </td>
                  <td className="text-slate-700 font-medium text-xs">{p.email ?? '—'}</td>
                  <td>
                    <span className="badge-blue">{p._count?.appointments ?? 0}</span>
                  </td>
                  <td className="text-slate-500 text-xs">
                    {format(parseISO(p.createdAt), 'MMM d, yyyy')}
                  </td>
                  <td>
                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400" />
                  </td>
                </tr>
              ))}
              {data?.data?.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-500">
                    {searchQuery ? 'No patients match your search.' : 'No patients registered yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-xs text-slate-500">
            Page {page} of {totalPages} · {data?.total} total
          </p>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn-secondary btn-sm"
              id="btn-prev-page"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn-secondary btn-sm"
              id="btn-next-page"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
