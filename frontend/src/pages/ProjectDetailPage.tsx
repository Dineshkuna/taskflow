import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { projectsApi, tasksApi } from '@/lib/api';
import type { Project, Task, TaskStatus } from '@/types';
import { Button, StatusBadge, PriorityBadge, Modal, Input, EmptyState, Spinner, Card } from '@/components/ui';
import { TaskModal } from '@/components/TaskModal';
import { useToast } from '@/context/ToastContext';
import {
  Plus, ArrowLeft, Pencil, Trash2, Filter,
  ClipboardList, Calendar, BarChart2, ChevronDown
} from 'lucide-react';
import { format } from 'date-fns';

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To Do' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'done', label: 'Done' },
];

const COLUMN_COLORS: Record<TaskStatus, string> = {
  todo: 'var(--status-todo)',
  in_progress: 'var(--accent)',
  done: 'var(--success)',
};

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [taskModal, setTaskModal] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });
  const [editProjectModal, setEditProjectModal] = useState(false);
  const [statsModal, setStatsModal] = useState(false);

  const fetchProject = useCallback(async () => {
    if (!id) return;
    try {
      const data = await projectsApi.get(id);
      setProject(data);
      setTasks(data.tasks || []);
    } catch {
      toast('Failed to load project', 'error');
      navigate('/projects');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => { fetchProject(); }, [fetchProject]);

  const filteredTasks = statusFilter === 'all'
    ? tasks
    : tasks.filter(t => t.status === statusFilter);

  const tasksByStatus = (status: TaskStatus) =>
    filteredTasks.filter(t => t.status === status);

  // Optimistic status update
  const handleStatusChange = async (task: Task, newStatus: TaskStatus) => {
    const prev = tasks;
    setTasks(t => t.map(x => x.id === task.id ? { ...x, status: newStatus } : x));
    try {
      const updated = await tasksApi.update(task.id, { status: newStatus });
      setTasks(t => t.map(x => x.id === updated.id ? updated : x));
    } catch {
      setTasks(prev);
      toast('Failed to update status', 'error');
    }
  };

  const handleTaskSaved = (saved: Task) => {
    setTasks(prev => {
      const exists = prev.find(t => t.id === saved.id);
      return exists
        ? prev.map(t => t.id === saved.id ? saved : t)
        : [saved, ...prev];
    });
    toast(taskModal.task ? 'Task updated!' : 'Task created!', 'success');
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('Delete this task?')) return;
    setTasks(prev => prev.filter(t => t.id !== taskId));
    try {
      await tasksApi.delete(taskId);
      toast('Task deleted', 'success');
    } catch {
      fetchProject();
      toast('Failed to delete task', 'error');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 'calc(100vh - 56px)', color: 'var(--text-secondary)' }}>
        <Spinner size={28} />
      </div>
    );
  }

  if (!project) return null;

  return (
    <div style={{ height: 'calc(100vh - 56px)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Page header */}
      <div style={{
        padding: '20px 24px',
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-card)',
        flexShrink: 0,
      }}>
        <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
          {/* Breadcrumb */}
          <Link
            to="/projects"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px' }}
          >
            <ArrowLeft size={13} /> Projects
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h1 style={{ fontSize: '20px', fontWeight: 700, letterSpacing: '-0.4px' }}>{project.name}</h1>
              {project.description && (
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>{project.description}</p>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <Button variant="ghost" size="sm" onClick={() => setStatsModal(true)}>
                <BarChart2 size={14} /> Stats
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setEditProjectModal(true)}>
                <Pencil size={13} /> Edit
              </Button>
              <Button size="sm" onClick={() => setTaskModal({ open: true, task: null })}>
                <Plus size={14} /> Add Task
              </Button>
            </div>
          </div>

          {/* Filters */}
          <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '13px' }}>
              <Filter size={12} /> Filter:
            </div>
            {[
              { value: 'all', label: `All (${tasks.length})` },
              ...COLUMNS.map(c => ({ value: c.status, label: `${c.label} (${tasks.filter(t => t.status === c.status).length})` })),
            ].map(f => (
              <button
                key={f.value}
                onClick={() => setStatusFilter(f.value)}
                style={{
                  padding: '4px 12px', borderRadius: '99px',
                  border: `1px solid ${statusFilter === f.value ? 'var(--accent)' : 'var(--border)'}`,
                  background: statusFilter === f.value ? 'var(--accent-dim)' : 'transparent',
                  color: statusFilter === f.value ? 'var(--accent)' : 'var(--text-secondary)',
                  fontSize: '12px', fontWeight: statusFilter === f.value ? 600 : 400,
                  cursor: 'pointer', transition: 'all 0.15s',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Kanban columns */}
      <div style={{
        flex: 1, overflow: 'auto',
        padding: '20px 24px',
        display: 'flex', gap: '16px',
        alignItems: 'flex-start',
        maxWidth: '1400px', width: '100%', margin: '0 auto',
        boxSizing: 'border-box',
      }}>
        {COLUMNS.map(col => {
          const colTasks = tasksByStatus(col.status);
          return (
            <div
              key={col.status}
              style={{
                flex: '1 1 300px', minWidth: '280px',
                display: 'flex', flexDirection: 'column', gap: '10px',
              }}
            >
              {/* Column header */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '8px 12px',
                background: 'var(--bg-card)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: COLUMN_COLORS[col.status],
                    flexShrink: 0,
                  }} />
                  <span style={{ fontSize: '13px', fontWeight: 600 }}>{col.label}</span>
                  <span style={{
                    padding: '1px 7px', borderRadius: '99px',
                    background: 'var(--bg)', fontSize: '11px', fontWeight: 600,
                    color: 'var(--text-secondary)',
                  }}>
                    {colTasks.length}
                  </span>
                </div>
                <button
                  onClick={() => setTaskModal({ open: true, task: null })}
                  style={{ color: 'var(--text-muted)', cursor: 'pointer', background: 'none', border: 'none', display: 'flex', alignItems: 'center', padding: '2px' }}
                >
                  <Plus size={14} />
                </button>
              </div>

              {/* Tasks */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {colTasks.length === 0 ? (
                  <div style={{
                    padding: '24px 16px', textAlign: 'center',
                    border: '1px dashed var(--border)', borderRadius: 'var(--radius)',
                    color: 'var(--text-muted)', fontSize: '13px',
                  }}>
                    No tasks
                  </div>
                ) : (
                  colTasks.map(task => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onEdit={() => setTaskModal({ open: true, task })}
                      onDelete={() => handleDeleteTask(task.id)}
                      onStatusChange={handleStatusChange}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Task create/edit modal */}
      <TaskModal
        isOpen={taskModal.open}
        onClose={() => setTaskModal({ open: false, task: null })}
        projectId={project.id}
        task={taskModal.task}
        onSaved={handleTaskSaved}
      />

      {/* Edit project modal */}
      <EditProjectModal
        isOpen={editProjectModal}
        onClose={() => setEditProjectModal(false)}
        project={project}
        onUpdated={updated => {
          setProject(updated);
          setEditProjectModal(false);
          toast('Project updated!', 'success');
        }}
      />

      {/* Stats modal */}
      <StatsModal
        isOpen={statsModal}
        onClose={() => setStatsModal(false)}
        projectId={project.id}
        tasks={tasks}
      />
    </div>
  );
}

// ── Task Card ─────────────────────────────────────────────────────────────────

function TaskCard({ task, onEdit, onDelete, onStatusChange }: {
  task: Task;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [statusDropdown, setStatusDropdown] = useState(false);

  const nextStatuses = COLUMNS
    .map(c => c.status)
    .filter(s => s !== task.status);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); setStatusDropdown(false); }}
      className="animate-fadeIn"
      style={{
        background: hovered ? 'var(--bg-hover)' : 'var(--bg-card)',
        border: `1px solid ${hovered ? 'var(--border-2)' : 'var(--border)'}`,
        borderRadius: 'var(--radius)',
        padding: '14px',
        cursor: 'default',
        transition: 'all 0.15s ease',
        position: 'relative',
      }}
    >
      {/* Action buttons */}
      <div style={{
        position: 'absolute', top: '10px', right: '10px',
        display: 'flex', gap: '4px',
        opacity: hovered ? 1 : 0, transition: 'opacity 0.15s',
      }}>
        <button
          onClick={onEdit}
          style={{
            padding: '4px', borderRadius: '5px',
            border: 'none', background: 'var(--bg)',
            color: 'var(--text-secondary)', cursor: 'pointer',
            display: 'flex', alignItems: 'center',
          }}
        >
          <Pencil size={12} />
        </button>
        <button
          onClick={onDelete}
          style={{
            padding: '4px', borderRadius: '5px',
            border: 'none', background: 'var(--danger-dim)',
            color: 'var(--danger)', cursor: 'pointer',
            display: 'flex', alignItems: 'center',
          }}
        >
          <Trash2 size={12} />
        </button>
      </div>

      {/* Title */}
      <p style={{
        fontSize: '13px', fontWeight: 500, lineHeight: 1.4,
        marginBottom: '10px', paddingRight: hovered ? '52px' : '0',
        transition: 'padding 0.15s',
      }}>
        {task.title}
      </p>

      {/* Description */}
      {task.description && (
        <p style={{
          fontSize: '12px', color: 'var(--text-secondary)',
          marginBottom: '10px', lineHeight: 1.4,
          display: '-webkit-box', WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>
          {task.description}
        </p>
      )}

      {/* Meta */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
        <PriorityBadge priority={task.priority} />

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {task.due_date && (
            <span style={{
              display: 'flex', alignItems: 'center', gap: '4px',
              fontSize: '11px', color: 'var(--text-muted)',
            }}>
              <Calendar size={10} />
              {format(new Date(task.due_date), 'MMM d')}
            </span>
          )}

          {/* Status quick-change */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setStatusDropdown(!statusDropdown)}
              style={{
                display: 'flex', alignItems: 'center', gap: '3px',
                padding: '2px 6px', borderRadius: '5px',
                border: '1px solid var(--border)', background: 'var(--bg)',
                color: 'var(--text-secondary)', fontSize: '11px',
                cursor: 'pointer',
              }}
            >
              <ChevronDown size={10} />
              Move
            </button>
            {statusDropdown && (
              <div style={{
                position: 'absolute', bottom: '100%', right: 0,
                marginBottom: '4px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-2)',
                borderRadius: 'var(--radius-sm)',
                boxShadow: 'var(--shadow)',
                overflow: 'hidden', zIndex: 10,
                minWidth: '120px',
              }}>
                {nextStatuses.map(s => (
                  <button
                    key={s}
                    onClick={() => { onStatusChange(task, s); setStatusDropdown(false); }}
                    style={{
                      display: 'block', width: '100%', textAlign: 'left',
                      padding: '7px 12px', border: 'none', background: 'none',
                      color: 'var(--text-primary)', fontSize: '12px', cursor: 'pointer',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                  >
                    → {COLUMNS.find(c => c.status === s)?.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Edit Project Modal ────────────────────────────────────────────────────────

function EditProjectModal({ isOpen, onClose, project, onUpdated }: {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  onUpdated: (p: Project) => void;
}) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(project.name);
      setDescription(project.description || '');
      setError('');
    }
  }, [isOpen, project]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Name is required'); return; }
    setLoading(true);
    try {
      const updated = await projectsApi.update(project.id, name.trim(), description.trim() || undefined);
      onUpdated(updated);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Project">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Input
          label="Project Name *"
          value={name}
          onChange={e => setName(e.target.value)}
          error={error}
          autoFocus
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>Description</label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={3}
            style={{
              padding: '9px 12px', background: 'var(--bg)',
              border: '1px solid var(--border-2)', borderRadius: 'var(--radius-sm)',
              color: 'var(--text-primary)', fontSize: '14px', outline: 'none',
              resize: 'vertical', fontFamily: 'var(--font-sans)',
            }}
          />
        </div>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Save Changes</Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Stats Modal ───────────────────────────────────────────────────────────────

function StatsModal({ isOpen, onClose, projectId, tasks }: {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  tasks: Task[];
}) {
  const [stats, setStats] = useState<{ by_status: Record<string, number>; by_assignee: Record<string, { name: string; count: number }> } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    projectsApi.stats(projectId)
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen, projectId]);

  const total = tasks.length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Project Stats">
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '32px' }}>
          <Spinner />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Status breakdown */}
          <div>
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              By Status
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {COLUMNS.map(col => {
                const count = stats?.by_status[col.status] || 0;
                const pct = total > 0 ? (count / total) * 100 : 0;
                return (
                  <div key={col.status}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                      <span>{col.label}</span>
                      <span style={{ color: 'var(--text-secondary)' }}>{count} / {total}</span>
                    </div>
                    <div style={{ height: '6px', background: 'var(--bg)', borderRadius: '99px', overflow: 'hidden' }}>
                      <div style={{
                        height: '100%', borderRadius: '99px',
                        background: COLUMN_COLORS[col.status],
                        width: `${pct}%`,
                        transition: 'width 0.5s ease',
                      }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Assignee breakdown */}
          {stats && Object.keys(stats.by_assignee).length > 0 && (
            <div>
              <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                By Assignee
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {Object.entries(stats.by_assignee).map(([uid, { name, count }]) => (
                  <div key={uid} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                      <div style={{
                        width: 24, height: 24, borderRadius: '50%',
                        background: 'var(--accent-dim)', border: '1px solid var(--accent)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '11px', fontWeight: 600, color: 'var(--accent)',
                      }}>
                        {name.charAt(0).toUpperCase()}
                      </div>
                      {name}
                    </div>
                    <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      {count} task{count !== 1 ? 's' : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
