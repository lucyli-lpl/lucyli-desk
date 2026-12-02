import { createDefaultPlaybook, SEED_DECISIONS, SEED_PLAYBOOKS, SEED_PROJECTS } from '../data/seedData';
import type { DecisionLog, LaunchPlaybook, Project } from '../types';
import { isSupabaseConfigured, supabase } from './supabase';

const LS_PROJECTS = 'shiplog_projects_v1';
const LS_DECISIONS = 'shiplog_decisions_v1';
const LS_PLAYBOOKS = 'shiplog_playbooks_v1';

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export interface WorkspaceState {
  projects: Project[];
  decisions: DecisionLog[];
  playbooks: LaunchPlaybook[];
  source: 'supabase' | 'local';
}

export async function loadWorkspace(): Promise<WorkspaceState> {
  if (isSupabaseConfigured && supabase) {
    const [pRes, dRes, lRes] = await Promise.all([
      supabase.from('projects').select('*').order('updated_at', { ascending: false }),
      supabase.from('decision_logs').select('*').order('decided_at', { ascending: false }),
      supabase.from('launch_playbooks').select('*'),
    ]);

    if (!pRes.error && !dRes.error && !lRes.error) {
      return {
        projects: (pRes.data ?? []) as Project[],
        decisions: (dRes.data ?? []) as DecisionLog[],
        playbooks: (lRes.data ?? []) as LaunchPlaybook[],
        source: 'supabase',
      };
    }
    console.warn('Supabase read failed, falling back to localStorage:', pRes.error || dRes.error || lRes.error);
  }

  const projects = readLS<Project[]>(LS_PROJECTS, SEED_PROJECTS);
  const decisions = readLS<DecisionLog[]>(LS_DECISIONS, SEED_DECISIONS);
  const playbooks = readLS<LaunchPlaybook[]>(LS_PLAYBOOKS, SEED_PLAYBOOKS);
  return { projects, decisions, playbooks, source: 'local' };
}

export async function saveProject(project: Project, allProjects: Project[]): Promise<Project[]> {
  const exists = allProjects.some((p) => p.id === project.id);
  const updated: Project = { ...project, updated_at: new Date().toISOString() };
  const next = exists
    ? allProjects.map((p) => (p.id === project.id ? updated : p))
    : [updated, ...allProjects];

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('projects').upsert(updated);
    if (error) console.error('Supabase project upsert error:', error);
  } else {
    writeLS(LS_PROJECTS, next);
  }
  return next;
}

export async function deleteProject(projectId: string, allProjects: Project[]): Promise<Project[]> {
  const next = allProjects.filter((p) => p.id !== projectId);
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('projects').delete().eq('id', projectId);
    if (error) console.error('Supabase project delete error:', error);
  } else {
    writeLS(LS_PROJECTS, next);
  }
  return next;
}

export async function addDecision(
  decision: DecisionLog,
  allDecisions: DecisionLog[]
): Promise<DecisionLog[]> {
  const next = [decision, ...allDecisions];
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('decision_logs').insert(decision);
    if (error) console.error('Supabase decision insert error:', error);
  } else {
    writeLS(LS_DECISIONS, next);
  }
  return next;
}

export async function deleteDecision(
  decisionId: string,
  allDecisions: DecisionLog[]
): Promise<DecisionLog[]> {
  const next = allDecisions.filter((d) => d.id !== decisionId);
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('decision_logs').delete().eq('id', decisionId);
    if (error) console.error('Supabase decision delete error:', error);
  } else {
    writeLS(LS_DECISIONS, next);
  }
  return next;
}

export async function savePlaybook(
  playbook: LaunchPlaybook,
  allPlaybooks: LaunchPlaybook[]
): Promise<LaunchPlaybook[]> {
  const exists = allPlaybooks.some((p) => p.project_id === playbook.project_id);
  const next = exists
    ? allPlaybooks.map((p) => (p.project_id === playbook.project_id ? playbook : p))
    : [...allPlaybooks, playbook];

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('launch_playbooks')
      .upsert(playbook, { onConflict: 'project_id' });
    if (error) console.error('Supabase playbook upsert error:', error);
  } else {
    writeLS(LS_PLAYBOOKS, next);
  }
  return next;
}

export function getOrCreatePlaybook(
  project: Project,
  allPlaybooks: LaunchPlaybook[]
): LaunchPlaybook {
  return (
    allPlaybooks.find((p) => p.project_id === project.id) ??
    createDefaultPlaybook(project)
  );
}
