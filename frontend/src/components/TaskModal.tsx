import { useState, useEffect } from 'react';
import { tasksApi } from '@/lib/api';
import type { Task, TaskPriority, TaskStatus } from '@/types';
import { Button, Input, Textarea, Select, Modal } from '@/components/ui';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  task?: Task | null;
  onSaved: (task: Task) => void;
}

const STATUS_OPTIONS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
];

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export function TaskModal({ isOpen, onClose, projectId, task, onSaved }: TaskModalProps) {
  const isEdit = !!task;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Populate form when editing
  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setStatus(task.status);
      setPriority(task.priority);
      setDueDate(task.due_date ? task.due_date.substring(0, 10) : '');
    } else {
      setTitle('');
      setDescription('');
      setStatus('todo');
      setPriority('medium');
      setDueDate('');
    }
    setErrors({});
  }, [task, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrors({ title: 'Title is required' });
      return;
    }
    setLoading(true);
    try {
      let saved: Task;
      if (isEdit && task) {
        saved = await tasksApi.update(task.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          status,
          priority,
          due_date: dueDate || undefined,
        });
      } else {
        saved = await tasksApi.create(projectId, {
          title: title.trim(),
          description: description.trim() || undefined,
          priority,
          due_date: dueDate || undefined,
        });
      }
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      const e = err as Error & { fields?: Record<string, string> };
      if (e.fields) setErrors(e.fields);
      else setErrors({ title: e.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Task' : 'New Task'}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Input
          label="Title *"
          placeholder="What needs to be done?"
          value={title}
          onChange={e => setTitle(e.target.value)}
          error={errors.title}
          autoFocus
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
            Description
          </label>
          <textarea
            placeholder="Add more details..."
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          {isEdit && (
            <Select
              label="Status"
              value={status}
              onChange={v => setStatus(v as TaskStatus)}
              options={STATUS_OPTIONS}
            />
          )}
          <Select
            label="Priority"
            value={priority}
            onChange={v => setPriority(v as TaskPriority)}
            options={PRIORITY_OPTIONS}
          />
          <Input
            label="Due Date"
            type="date"
            value={dueDate}
            onChange={e => setDueDate(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            {isEdit ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
