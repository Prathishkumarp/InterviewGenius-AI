import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlayCircle, Search, Trash2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteInterviewWithResponses,
  formatFirestoreDate,
  getUserInterviews,
} from '../services/firestoreService';
import type { Interview, InterviewType } from '../types/interview';

const PAGE_SIZE = 10;

export function InterviewHistoryPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | InterviewType>('all');
  const [page, setPage] = useState(1);

  const [pendingDelete, setPendingDelete] = useState<Interview | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    setError('');

    getUserInterviews(user.uid, 100)
      .then((rows) => {
        if (!active) return;
        setInterviews(rows);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load interview history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return interviews.filter((item) => {
      if (typeFilter !== 'all' && item.interviewType !== typeFilter) return false;
      if (q && !item.jobRole.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [interviews, searchQuery, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleConfirmDelete = async () => {
    if (!user || !pendingDelete) return;
    setDeleting(true);
    try {
      await deleteInterviewWithResponses(pendingDelete.interviewId, user.uid);
      setInterviews((prev) =>
        prev.filter((item) => item.interviewId !== pendingDelete.interviewId)
      );
      showToast('Interview record deleted.', 'success');
      setPendingDelete(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete interview record.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      title="Interview History"
      subtitle="Review past reports, resume unfinished sessions, or manage records."
      actions={
        <Link
          to="/interview/new"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap"
        >
          <PlayCircle className="w-4 h-4" />
          <span>New Interview</span>
        </Link>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by job role..."
            className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'technical', label: 'Technical' },
              { id: 'hr', label: 'HR' },
              { id: 'mixed', label: 'Mixed' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setTypeFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                typeFilter === tab.id
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-14 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">No interview records found</p>
          <p className="text-sm text-slate-500">
            {interviews.length === 0
              ? 'Start your first mock interview to build your performance history.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
          {interviews.length === 0 && (
            <div className="pt-2">
              <Link
                to="/interview/new"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Start Interview</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Job Role</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Difficulty</th>
                  <th className="py-3 px-4 text-right">Questions</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pagedRows.map((item) => (
                  <tr key={item.interviewId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                      {formatFirestoreDate(item.startedAt)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 max-w-[200px] truncate">
                      {item.jobRole}
                    </td>
                    <td className="py-3 px-4 text-slate-600 uppercase text-xs font-medium">
                      {item.interviewType}
                    </td>
                    <td className="py-3 px-4 text-slate-600 capitalize">{item.difficulty}</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                      {item.completedQuestions}/{item.questionCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-950 tabular-nums">
                      {item.status === 'completed' ? `${item.overallScore}/100` : '—'}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium capitalize text-slate-700">
                      {item.status.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <Link
                          to={
                            item.status === 'in_progress'
                              ? `/interview/${item.interviewId}`
                              : `/results/${item.interviewId}`
                          }
                          className="text-xs font-semibold text-indigo-700 hover:text-indigo-800"
                        >
                          {item.status === 'in_progress' ? 'Resume' : 'View Report'}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(item)}
                          className="text-slate-400 hover:text-red-600 p-1 transition-colors"
                          aria-label={`Delete ${item.jobRole} interview`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span className="tabular-nums">
                Page {currentPage} of {totalPages} ({filtered.length} records)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete interview record?"
        description={`This will permanently delete the "${pendingDelete?.jobRole}" interview and all its evaluated responses from your history.`}
        confirmLabel="Delete Record"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </AppLayout>
  );
}
