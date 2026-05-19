'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  collection,
  addDoc,
  onSnapshot,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import { useAuth } from '@/lib/auth-context';

/* ─── Types ────────────────────────────────────────────────── */
type Priority = 'high' | 'medium' | 'low';
type Filter   = 'all' | 'active' | 'completed' | Priority;

interface Task {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: Priority;
  completed: boolean;
  createdAt: Date | null;
}

interface FormData {
  title: string;
  description: string;
  category: string;
  priority: Priority;
}

/* ─── Toast ─────────────────────────────────────────────────── */
interface ToastItem { id: number; msg: string; type: 'success' | 'error'; }

function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const show = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3000);
  }, []);
  return { toasts, show };
}

/* ─── Drawer (Create / Edit) ─────────────────────────────────── */
function TaskDrawer({
  initial, onSave, onClose, loading,
}: {
  initial?: Task | null;
  onSave: (data: FormData) => Promise<void>;
  onClose: () => void;
  loading: boolean;
}) {
  const [form, setForm] = useState<FormData>({
    title:       initial?.title       ?? '',
    description: initial?.description ?? '',
    category:    initial?.category    ?? '',
    priority:    initial?.priority    ?? 'medium',
  });
  const [errors, setErrors] = useState<Partial<FormData>>({});

  const set = (key: keyof FormData, val: string) => {
    setForm(f => ({ ...f, [key]: val }));
    setErrors(e => ({ ...e, [key]: '' }));
  };

  const validate = () => {
    const e: Partial<FormData> = {};
    if (!form.title.trim())    e.title    = 'Title is required';
    if (!form.category.trim()) e.category = 'Category is required';
    return e;
  };

  const handleSubmit = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    await onSave(form);
  };

  return (
    <div className="overlay" onClick={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <div className="drawer">
        <div className="drawer-header">
          <h2>{initial ? '✏️ Edit Task' : '✨ New Task'}</h2>
          <button className="btn-close" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="drawer-body">
          {/* Title */}
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input
              id="task-title"
              className="form-input"
              placeholder="What needs to be done?"
              value={form.title}
              onChange={e => set('title', e.target.value)}
            />
            {errors.title && <span className="form-error">{errors.title}</span>}
          </div>

          {/* Description */}
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              id="task-desc"
              className="form-textarea"
              placeholder="Add more details…"
              value={form.description}
              onChange={e => set('description', e.target.value)}
            />
          </div>

          {/* Category */}
          <div className="form-group">
            <label className="form-label">Category *</label>
            <input
              id="task-category"
              className="form-input"
              placeholder="e.g. Design, Dev, Marketing…"
              value={form.category}
              onChange={e => set('category', e.target.value)}
            />
            {errors.category && <span className="form-error">{errors.category}</span>}
          </div>

          {/* Priority */}
          <div className="form-group">
            <label className="form-label">Priority</label>
            <div className="priority-selector">
              {(['high', 'medium', 'low'] as Priority[]).map(p => (
                <div key={p}>
                  <input
                    id={`p-${p}`}
                    type="radio"
                    name="priority"
                    className="priority-option"
                    value={p}
                    checked={form.priority === p}
                    onChange={() => set('priority', p)}
                  />
                  <label htmlFor={`p-${p}`} className={`priority-label ${p}`}>
                    <span>{p === 'high' ? '🔴' : p === 'medium' ? '🟠' : '🟢'}</span>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="drawer-footer">
          <button className="btn-cancel" onClick={onClose}>Cancel</button>
          <button id="btn-save-task" className="btn-save" onClick={handleSubmit} disabled={loading}>
            {loading
              ? <><div className="spinner" /> Saving…</>
              : initial ? 'Update Task' : 'Create Task'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Task Card ─────────────────────────────────────────────── */
function TaskCard({
  task, onEdit, onDelete, onToggle,
}: {
  task: Task;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onToggle: (id: string, completed: boolean) => void;
}) {
  const dateStr = task.createdAt
    ? task.createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';

  return (
    <article className={`task-card priority-${task.priority} ${task.completed ? 'completed' : ''}`}>
      <div className="card-header">
        <input
          type="checkbox"
          className="task-checkbox"
          checked={task.completed}
          onChange={() => onToggle(task.id, !task.completed)}
          aria-label="Toggle completed"
        />
        <div className="card-title-area">
          <div className="task-title">{task.title}</div>
          {task.category && <span className="task-category">{task.category}</span>}
        </div>
      </div>

      {task.description && <p className="task-desc">{task.description}</p>}

      <div className="card-footer">
        <span className={`priority-badge ${task.priority}`}>{task.priority.toUpperCase()}</span>
        {dateStr && <span className="task-date">{dateStr}</span>}
        <div className="card-actions">
          <button className="btn-icon edit"   onClick={() => onEdit(task)}   aria-label="Edit task">✏️</button>
          <button className="btn-icon delete" onClick={() => onDelete(task)} aria-label="Delete task">🗑️</button>
        </div>
      </div>
    </article>
  );
}

/* ─── Skeleton ──────────────────────────────────────────────── */
function Skeleton() {
  return (
    <div className="skeleton-grid">
      {[1, 2, 3].map(i => (
        <div key={i} className="skeleton-card">
          <div className="skeleton-line sk-title"  />
          <div className="skeleton-line sk-badge"  />
          <div className="skeleton-line sk-body"   />
          <div className="skeleton-line sk-footer" />
        </div>
      ))}
    </div>
  );
}

/* ─── Setup Screen ──────────────────────────────────────────── */
function SetupScreen() {
  return (
    <div className="page-wrapper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ maxWidth: 540, width: '100%', margin: '0 24px', animation: 'fadeUp 0.5s ease' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: '3.5rem', marginBottom: 16, animation: 'float 4s ease-in-out infinite' }}>🔥</div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, background: 'linear-gradient(135deg, #8b5cf6, #22d3ee)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: 10 }}>Connect Firebase</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.7 }}>Add your Firebase credentials to <code style={{ background: 'rgba(255,255,255,0.08)', padding: '2px 8px', borderRadius: 5, color: 'var(--cyan)', fontFamily: 'monospace' }}>.env.local</code> to start using the app.</p>
        </div>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 28 }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 14, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>Steps</p>
          {[
            ['1', 'Go to', 'https://console.firebase.google.com', 'Firebase Console'],
            ['2', 'Create a project → Add Web App → copy config', '', ''],
            ['3', 'Create Firestore Database (test mode)', '', ''],
            ['4', 'Paste keys in .env (shown below)', '', ''],
            ['5', 'Restart dev server: Ctrl+C → npm run dev', '', ''],
          ].map(([n, text, href, label]) => (
            <div key={n} style={{ display: 'flex', gap: 12, marginBottom: 14, alignItems: 'flex-start' }}>
              <span style={{ width: 24, height: 24, background: 'linear-gradient(135deg,#8b5cf6,#7c3aed)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 700, flexShrink: 0 }}>{n}</span>
              <span style={{ fontSize: '0.88rem', color: 'var(--text-sub)', lineHeight: 1.6 }}>{text} {href && <a href={href} target="_blank" rel="noreferrer" style={{ color: 'var(--violet-light)' }}>{label}</a>}</span>
            </div>
          ))}
          <div style={{ marginTop: 20, background: '#0a0d18', border: '1px solid var(--border)', borderRadius: 10, padding: '16px 18px' }}>
            <pre style={{ fontSize: '0.78rem', color: 'var(--cyan)', lineHeight: 1.9, margin: 0, overflowX: 'auto', fontFamily: 'monospace' }}>{`NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123:web:abc...`}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Page ─────────────────────────────────────────────── */
export default function HomePage() {
  const router = useRouter();
  const { user, loading: authLoading, signOut } = useAuth();

  const [tasks,        setTasks]        = useState<Task[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [deleting,     setDeleting]     = useState(false);
  const [search,       setSearch]       = useState('');
  const [filter,       setFilter]       = useState<Filter>('all');
  const [drawerOpen,   setDrawerOpen]   = useState(false);
  const [editTarget,   setEditTarget]   = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const { toasts, show } = useToast();

  /* ─ Route Guard ─ */
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/signin');
    }
  }, [user, authLoading, router]);

  /* ─ Subscribe to Firestore ─ */
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) return;
    
    // Isolation: only query tasks belonging to the current user
    const q = query(
      collection(db, 'tasks'),
      where('userId', '==', user.uid)
    );

    const unsub = onSnapshot(
      q,
      snap => {
        const tasksData = snap.docs.map(d => {
          const data = d.data();
          return {
            id: d.id,
            title: data.title || 'Untitled Task',
            description: data.description || '',
            category: data.category || 'General',
            priority: (data.priority || 'medium') as Priority,
            completed: !!data.completed,
            createdAt: data.createdAt?.toDate() ?? null,
          };
        });

        // Client-side sort by createdAt descending to avoid index creation errors
        tasksData.sort((a, b) => {
          const timeA = a.createdAt ? a.createdAt.getTime() : 0;
          const timeB = b.createdAt ? b.createdAt.getTime() : 0;
          return timeB - timeA;
        });

        setTasks(tasksData);
        setLoading(false);
      },
      () => {
        setLoading(false);
        show('Failed to load tasks — check Firestore rules or configuration', 'error');
      }
    );
    return unsub;
  }, [user, show]);

  if (!isFirebaseConfigured) return <SetupScreen />;
  if (authLoading || !user) {
    return (
      <div className="page-wrapper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="spinner" style={{ width: 40, height: 40, borderWidth: 4 }} />
      </div>
    );
  }

  /* ─ Create ─ */
  const handleCreate = async (form: FormData) => {
    setSaving(true);
    try {
      await addDoc(collection(db!, 'tasks'), {
        ...form,
        completed: false,
        createdAt: new Date(),
        userId: user.uid,
      });
      show('Task created ✅');
      setDrawerOpen(false);
    } catch {
      show('Failed to create task', 'error');
    } finally {
      setSaving(false);
    }
  };

  /* ─ Update ─ */
  const handleUpdate = async (form: FormData) => {
    if (!editTarget) return;
    setSaving(true);
    try {
      await updateDoc(doc(db!, 'tasks', editTarget.id), { ...form });
      show('Task updated ✅');
      setEditTarget(null);
      setDrawerOpen(false);
    } catch {
      show('Failed to update task', 'error');
    } finally {
      setSaving(false);
    }
  };

  /* ─ Toggle completed ─ */
  const handleToggle = async (id: string, completed: boolean) => {
    try {
      await updateDoc(doc(db!, 'tasks', id), { completed });
    } catch {
      show('Failed to update task', 'error');
    }
  };

  /* ─ Delete ─ */
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db!, 'tasks', deleteTarget.id));
      show('Task deleted 🗑️');
      setDeleteTarget(null);
    } catch {
      show('Failed to delete task', 'error');
    } finally {
      setDeleting(false);
    }
  };

  /* ─ Filtered view ─ */
  const filtered = tasks.filter(t => {
    const q = search.toLowerCase();
    const matchSearch =
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q);
    const matchFilter =
      filter === 'all'       ? true :
      filter === 'active'    ? !t.completed :
      filter === 'completed' ? t.completed :
      t.priority === filter;
    return matchSearch && matchFilter;
  });

  /* ─ Stats ─ */
  const total     = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const highCount = tasks.filter(t => t.priority === 'high' && !t.completed).length;

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all',       label: `All (${total})` },
    { key: 'active',    label: 'Active' },
    { key: 'completed', label: 'Done' },
    { key: 'high',      label: '🔴 High' },
    { key: 'medium',    label: '🟠 Medium' },
    { key: 'low',       label: '🟢 Low' },
  ];

  const handleSignOut = async () => {
    try {
      await signOut();
      show('Logged out successfully');
      router.push('/signin');
    } catch {
      show('Failed to log out', 'error');
    }
  };

  return (
    <div className="page-wrapper">
      {/* Header */}
      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <div className="logo-icon">⚡</div>
            <span className="logo-text">TaskFlow</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div className="header-stats">
              <div className="stat-chip"><span className="stat-dot violet" />{total} Total</div>
              <div className="stat-chip"><span className="stat-dot green"  />{completed} Done</div>
              {highCount > 0 && (
                <div className="stat-chip"><span className="stat-dot orange" />{highCount} Urgent</div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="user-profile-chip">
                {user.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.photoURL} alt={user.displayName || 'User'} className="user-avatar" />
                ) : (
                  <div className="user-avatar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 'bold' }}>
                    {user.displayName ? user.displayName.slice(0, 2).toUpperCase() : 'U'}
                  </div>
                )}
                <span>{user.displayName || user.email}</span>
              </div>
              
              <button className="btn-signout" onClick={handleSignOut} title="Sign Out">
                🚪 <span>Exit</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="main">
        {/* Toolbar */}
        <div className="toolbar">
          <div className="search-wrap">
            <span className="search-icon">🔍</span>
            <input
              id="search-tasks"
              type="search"
              className="search-input"
              placeholder="Search tasks…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="filter-tabs">
            {FILTERS.map(f => (
              <button
                key={f.key}
                id={`filter-${f.key}`}
                className={`filter-tab ${filter === f.key ? 'active' : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            id="btn-add-task"
            className="btn-add"
            onClick={() => { setEditTarget(null); setDrawerOpen(true); }}
          >
            + New Task
          </button>
        </div>

        {/* Task grid */}
        {loading ? (
          <Skeleton />
        ) : filtered.length === 0 ? (
          <div className="task-grid">
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <h3>{search ? 'No tasks match your search' : 'No tasks yet'}</h3>
              <p>{search ? 'Try a different keyword' : 'Click "+ New Task" to get started!'}</p>
            </div>
          </div>
        ) : (
          <div className="task-grid">
            {filtered.map((t, i) => (
              <div key={t.id} style={{ animationDelay: `${i * 0.06}s` }}>
                <TaskCard
                  task={t}
                  onEdit={task => { setEditTarget(task); setDrawerOpen(true); }}
                  onDelete={task => setDeleteTarget(task)}
                  onToggle={handleToggle}
                />
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create / Edit Drawer */}
      {drawerOpen && (
        <TaskDrawer
          initial={editTarget}
          onSave={editTarget ? handleUpdate : handleCreate}
          onClose={() => { setDrawerOpen(false); setEditTarget(null); }}
          loading={saving}
        />
      )}

      {/* Delete Confirm */}
      {deleteTarget && (
        <div className="confirm-overlay">
          <div className="confirm-card">
            <div className="confirm-icon">🗑️</div>
            <h3>Delete Task?</h3>
            <p>
              <strong>&quot;{deleteTarget.title}&quot;</strong> will be permanently removed.
              This action cannot be undone.
            </p>
            <div className="confirm-actions">
              <button className="btn-no" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button
                id="btn-confirm-delete"
                className="btn-yes"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? <><div className="spinner" /> Deleting…</> : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </div>
  );
}
