import { readSession, writeSession } from '@prompt-studio/prompt-graph-ui';
import { studioJson } from './prompt-repo-client';

export interface RecentProject {
  projectId: string;
  name: string;
}

export const recentLimit = 5;
const key = 'recent-projects';

async function readIds() {
  const value = await readSession<unknown>(key);
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
}

/** Remember visits only. The project list and all document data still belong to the server. */
export async function rememberProject(projectId: string) {
  const ids = await readIds();
  await writeSession(key, [projectId, ...ids.filter((id) => id !== projectId)].slice(0, recentLimit));
}

export async function listRecentProjects(currentId?: string) {
  const [{ projects = [] }, ids] = await Promise.all([
    studioJson<{ projects?: readonly RecentProject[] }>('/__studio/prompt-repo/recent'),
    readIds(),
  ]);
  // The server returns creation order. Fill any gaps with the newest saved projects.
  const available = new Map(projects.map((project) => [project.projectId, project]));
  const ordered: RecentProject[] = [];
  for (const id of currentId ? [currentId, ...ids] : ids) {
    const project = available.get(id);
    if (project) {
      ordered.push(project);
      available.delete(id);
    }
  }
  return [...ordered, ...Array.from(available.values()).reverse()];
}
