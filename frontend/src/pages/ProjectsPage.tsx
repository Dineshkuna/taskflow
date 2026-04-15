import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectsApi } from '@/lib/api';
import type { Project } from '@/types';
import { Button, Input, Textarea, Modal, Card, EmptyState, Spinner } from '@/components/ui';
import { useToast } from '@/context/ToastContext';
import { FolderOpen, Plus, Trash2, ChevronRight, Calendar } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const fetchProjects = useCallback(async () => {
    try {
      const data = await projectsApi.list();
      setProjects(data.projects);
    } catch {
      setError('Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Delete this project and all its tasks?')) return;
    try {
      await projectsApi.delete(id);
      setProjects(prev => prev.filter(p => p.id !== id));
      toast('Project deleted', 'success');
    } catch {
      toast('Failed to delete project', 'error');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 'calc(100vh - 56px)', color: 'var(--text-secondary)' }}>
        <Spinner size={28} />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '32px 24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '-0.4px' }}>Projects</h1>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {projects.length} {projects.length === 1 ? 'project' : 'projects'}
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus size={15} /> New Project
        </Button>
      </div>

      {error && (
        <div style={{
          padding: '12px 16px', marginBottom: '20px',
          background: 'var(--danger-dim)', border: '1px solid var(--danger)',
          borderRadius: 'var(--radius)', color: 'var(--danger)', fontSize: '14px',
        }}>
          {error}
        </div>
      )}

      {/* Project grid */}
      {projects.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen size={40} strokeWidth={1.2} />}
            title="No projects yet"
            description="Create your first project to start organizing tasks."
            action={<Button onClick={() => setShowCreate(true)}><Plus size={15} /> New Project</Button>}
          />
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
          {projects.map(project => (
            <ProjectCard
              key={project.id}
              project={project}
              onClick={() => navigate(`/projects/${project.id}`)}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* Create project modal */}
      <CreateProjectModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={p => {
          setProjects(prev => [p, ...prev]);
          setShowCreate(false);
          toast('Project created!', 'success');
        }}
      />
    </div>
  );
}

function ProjectCard({ project, onClick, onDelete }: {
  project: Project;
  onClick: () => void;
  onDelete: (e: React.MouseEvent, id: string) => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="animate-fadeIn"
      style={{
        background: hovered ? 'var(--bg-hover)' : 'var(--bg-card)',
        border: `1px solid ${hovered ? 'var(--border-2)' : 'var(--border)'}`,
        borderRadius: 'var(--radius)',
        padding: '20px',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* Top */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
        <div style={{
          width: 36, height: 36, borderRadius: '9px',
          background: 'var(--accent-dim)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <FolderOpen size={16} color="var(--accent)" />
        </div>
        <div style={{ display: 'flex', gap: '4px', opacity: hovered ? 1 : 0, transition: 'opacity 0.15s' }}>
          <button
            onClick={e => onDelete(e, project.id)}
            style={{
              padding: '4px', borderRadius: '6px',
              border: 'none', background: 'var(--danger-dim)',
              color: 'var(--danger)', cursor: 'pointer',
              display: 'flex', alignItems: 'center',
            }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1 }}>
        <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '4px', letterSpacing: '-0.2px' }}>
          {project.name}
        </h3>
        {project.description && (
          <p style={{
            fontSize: '13px', color: 'var(--text-secondary)',
            display: '-webkit-box', WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {project.description}
          </p>
        )}
      </div>

      {/* Footer */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        paddingTop: '12px', borderTop: '1px solid var(--border)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--text-muted)', fontSize: '12px' }}>
          <Calendar size={11} />
          {formatDistanceToNow(new Date(project.created_at), { addSuffix: true })}
        </div>
        <ChevronRight size={14} color="var(--text-muted)" />
      </div>
    </div>
  );
}

function CreateProjectModal({ isOpen, onClose, onCreated }: {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (p: Project) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrors({ name: 'Project name is required' });
      return;
    }
    setLoading(true);
    try {
      const project = await projectsApi.create(name.trim(), description.trim() || undefined);
      setName('');
      setDescription('');
      setErrors({});
      onCreated(project);
    } catch (err: unknown) {
      const e = err as Error & { fields?: Record<string, string> };
      if (e.fields) setErrors(e.fields);
      else setErrors({ name: e.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New Project">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Input
          label="Project Name *"
          placeholder="e.g. Website Redesign"
          value={name}
          onChange={e => setName(e.target.value)}
          error={errors.name}
          autoFocus
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
            Description
          </label>
          <textarea
            placeholder="What's this project about?"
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
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Create Project</Button>
        </div>
      </form>
    </Modal>
  );
}
