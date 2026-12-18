import { LinkedDetails } from '../panels/LinkedDetails';
import { useInitialLink, useLinkParam, useLinkGuard } from '../hooks/studio-links';
import { Button } from '@prompt-studio/ui/button';
import { Input } from '@prompt-studio/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@prompt-studio/ui/tabs';
import { useEffect, useState } from 'react';
import { CloseButton } from '../components/CloseButton';
import type { WorkspaceProjectController } from '../hooks/use-workspace-project';
import { GithubConnection } from './GithubConnection';
import { ProjectArchivePreview } from './ProjectArchivePreview';
import { CurrentProjectSummary, ProjectWelcome } from './ProjectIdentity';
import { ProjectRefresh } from './ProjectRefresh';
import { ProjectRecovery } from './ProjectRecovery';
import { downloadProjectJson } from './project-download';
import { listRecentProjects, type RecentProject, recentLimit } from './recent-projects';
import { listPromptVersions, type ProjectArchive } from './prompt-repo-client';

export type ProjectSection = 'project' | 'versions' | 'share';

export interface PromptRepoPanelProps {
  readonly draft?: { id: string; text: string };
  readonly section?: ProjectSection;
  readonly onSectionChange?: (section: ProjectSection) => void;
  readonly onSaveVersion?: () => void;
  readonly onClose: () => void;
  readonly presentation?: 'welcome' | 'drawer';
  readonly workspace?: WorkspaceProjectController;
}
const field = 'w-full rounded border border-input bg-background px-3 py-2 text-sm';
const button = 'rounded border border-input px-3 py-2 text-sm disabled:opacity-50';

export { downloadProjectJson } from './project-download';

/** Project actions share the editor's durable draft owner. There is no second text editor. */
export function PromptRepoPanel({
  onClose,
  workspace,
  draft,
  presentation = 'drawer',
  section,
  onSectionChange,
  onSaveVersion,
}: PromptRepoPanelProps): React.JSX.Element {
  const [tab, setTab] = useState<ProjectSection>('project');
  const [location, setLocation] = useState('');
  const [sourceBranch, setSourceBranch] = useState('');
  const [name, setName] = useState('My prompts');
  const [message, setMessage] = useState('Update prompts');
  const [branch, setBranch] = useState('prompt-studio/changes');
  const [title, setTitle] = useState('Update prompts');
  const [remote, setRemote] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [working, setBusy] = useState(false);
  const busy = working || workspace?.busy === true;
  const [pr, setPr] = useState('');
  const linkedVersions = useInitialLink('versions');
  const linkedDocument = useInitialLink('versionDocument');
  const [showVersions, setShowVersions] = useState(linkedVersions === 'automatic' || linkedVersions === 'named');
  const [automatic, setAutomatic] = useState(linkedVersions === 'automatic');
  const showingHistory = (section ?? tab) === 'versions' && showVersions;
  const [historyPath, setHistoryPath] = useState(() =>
    showingHistory ? (workspace?.project?.documents.find((doc) => doc.id === linkedDocument)?.path ?? '') : '',
  );
  useLinkParam('versions', showingHistory ? (automatic ? 'automatic' : 'named') : undefined);
  useLinkParam(
    'versionDocument',
    showingHistory ? workspace?.project?.documents.find((doc) => doc.path === historyPath)?.id : undefined,
  );
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [versions, setVersions] = useState<readonly { commit: string; message: string }[]>([]);
  const [imported, setImported] = useState<ProjectArchive | null>(null);
  useLinkGuard(
    busy ||
      !!(imported || location || sourceBranch || remote) ||
      name !== 'My prompts' ||
      branch !== 'prompt-studio/changes' ||
      title !== 'Update prompts' ||
      message !== 'Update prompts',
  );
  const [recent, setRecent] = useState<readonly RecentProject[]>([]);
  const projectId = workspace?.project?.projectId;
  useEffect(() => {
    if (!workspace?.enabled) return;
    let active = true;
    void listRecentProjects(projectId)
      .then((projects) => {
        if (active) setRecent(projects);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [workspace?.enabled, projectId]);
  const revision = workspace?.project?.revision;
  const [historyProject, setHistoryProject] = useState(projectId);
  if (historyProject !== projectId) {
    setHistoryProject(projectId);
    setHistoryPath('');
  }
  useEffect(() => {
    setVersions([]);
    setHistoryLoaded(false);
    if (!projectId || revision === undefined || !historyPath) return;
    let cancelled = false;
    listPromptVersions({ projectId, revision }, historyPath, automatic)
      .then((result) => {
        if (!cancelled) {
          setVersions(result.versions);
          setHistoryLoaded(true);
        }
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [historyPath, projectId, revision, automatic]);
  async function run(action: () => Promise<void>): Promise<void> {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }
  function projectButton(item: RecentProject) {
    const current = item.projectId === projectId;
    return (
      <Button
        variant="outline"
        className={`${button} h-auto w-full justify-start gap-3 text-left`}
        type="button"
        key={item.projectId}
        disabled={busy}
        aria-current={current || undefined}
        onClick={() => {
          if (current) onClose();
          else if (workspace) void run(() => workspace.switchProject('resume', { projectId: item.projectId }));
        }}
      >
        <span className="min-w-0 flex-1 truncate">{item.name}</span>
        {current && <span className="text-xs text-muted-foreground">Current</span>}
        <span className="max-w-36 truncate font-mono text-xs text-muted-foreground">{item.projectId}</span>
      </Button>
    );
  }
  async function inspectImport(file: File): Promise<void> {
    if (file.size > 64 * 1024 * 1024) throw new Error('Project file is too large (maximum 64 MB).');
    const value = JSON.parse(await file.text()) as ProjectArchive;
    if (
      !value ||
      typeof value !== 'object' ||
      value.format !== 'prompt-studio-project-files@1' ||
      !Array.isArray(value.files) ||
      typeof value.name !== 'string' ||
      value.files.some((file) => !file || typeof file.path !== 'string' || typeof file.base64 !== 'string')
    )
      throw new Error('Choose an exported Prompt Studio project JSON file.');
    setImported(value);
  }
  return (
    <section
      aria-label="Your prompts"
      className={
        presentation === 'welcome'
          ? 'studio mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-6 py-12'
          : 'studio fixed inset-y-0 right-0 z-40 flex w-[32rem] max-w-full flex-col gap-4 overflow-x-hidden overflow-y-auto border-l border-border bg-card p-4 shadow-xl'
      }
    >
      {presentation === 'welcome' && <ProjectWelcome />}
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {workspace?.project ? `Project · ${workspace.project.name}` : 'Open or create a project'}
        </h2>
        {presentation !== 'welcome' && <CloseButton onClick={onClose} />}
      </header>
      {workspace?.project && (
        <CurrentProjectSummary project={workspace.project} pending={workspace.pending} error={workspace.error} />
      )}
      {(workspace?.pending ?? 0) > 0 && <p role="status">Saving changes…</p>}
      <ProjectRecovery workspace={workspace} error={error} busy={busy} run={run} />
      {!workspace?.enabled ? (
        <p>Project repositories are available in the standalone Prompt Studio application.</p>
      ) : (
        <Tabs value={section ?? tab} onValueChange={(value) => (onSectionChange ?? setTab)(value as ProjectSection)}>
          <TabsList aria-label="Project sections" className={workspace.project ? undefined : 'hidden'}>
            <TabsTrigger value="project">Project</TabsTrigger>
            {workspace.project && (
              <>
                <TabsTrigger value="versions">Versions</TabsTrigger>
                <TabsTrigger value="share">Share</TabsTrigger>
              </>
            )}
          </TabsList>
          <TabsContent value="project" className="space-y-5" aria-label="Open or create project">
            {workspace.project?.refresh && (
              <ProjectRefresh
                key={workspace.project.projectId}
                workspace={workspace}
                draft={draft}
                busy={busy}
                run={run}
              />
            )}
            {recent.length > 0 && (
              <div className="space-y-2">
                <section aria-label="Recent projects" className="grid gap-1">
                  <h3 className="font-medium">Recent projects</h3>
                  {recent.slice(0, recentLimit).map(projectButton)}
                </section>
                {recent.length > recentLimit && (
                  <LinkedDetails param="otherProjects">
                    <summary className="cursor-pointer text-sm font-medium">
                      Other saved projects ({recent.length - recentLimit})
                    </summary>
                    <div className="mt-2 grid gap-1">{recent.slice(recentLimit).map(projectButton)}</div>
                  </LinkedDetails>
                )}
              </div>
            )}
            <div className={presentation === 'welcome' ? 'grid items-start gap-5 md:grid-cols-2' : 'grid gap-5'}>
              <form
                aria-label="Create a project"
                className="grid gap-3 rounded-xl border border-border bg-background p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    await workspace.switchProject('new', { name });
                    setNotice('Project created. Close this panel to create your first prompt.');
                  });
                }}
              >
                <div>
                  <h3 className="text-base font-semibold">Start fresh</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Keep a collection of prompts and their definitions together.
                  </p>
                </div>
                <label htmlFor="project-name">
                  Project name
                  <Input
                    id="project-name"
                    className={field}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </label>
                <Button variant="outline" className={button} disabled={busy} type="submit">
                  Create project
                </Button>
              </form>
              <form
                aria-label="Open an existing project"
                className="grid gap-3 rounded-xl border border-border bg-background p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    const previewStartup =
                      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'startup';
                    await workspace.switchProject(previewStartup ? 'preview-startup' : 'open', {
                      ...(/^https:\/\//i.test(location) ? { url: location } : { path: location }),
                      ...(sourceBranch.trim() ? { branch: sourceBranch.trim() } : {}),
                    });
                    setNotice('Project opened.');
                  });
                }}
              >
                <div>
                  <h3 className="text-base font-semibold">Bring a project</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Open a Git repository from this computer or GitHub. Preview a Claude Code setup to import its
                    instructions and skills.
                  </p>
                </div>
                <label htmlFor="project-location">
                  Repository URL or filesystem path
                  <Input
                    id="project-location"
                    className={field}
                    placeholder="https://github.com/team/prompts or /path/to/repository"
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    required
                  />
                </label>
                <label htmlFor="source-branch">
                  Source branch (optional)
                  <Input
                    id="source-branch"
                    className={field}
                    value={sourceBranch}
                    onChange={(event) => setSourceBranch(event.target.value)}
                    placeholder="Use the default branch"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className={button} disabled={busy} type="submit">
                    Open project
                  </Button>
                  <Button className={button} disabled={busy} type="submit" value="startup">
                    Preview Claude Code import
                  </Button>
                </div>
              </form>
            </div>
            <LinkedDetails param="githubAccess">
              <summary className="cursor-pointer text-sm font-medium">GitHub access for private repositories</summary>
              <div className="pt-3">
                <GithubConnection />
              </div>
            </LinkedDetails>
            <label htmlFor="project-import" className="grid gap-2">
              Import project archive (JSON)
              <Input
                id="project-import"
                type="file"
                accept=".json,application/json"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void run(() => inspectImport(file));
                }}
              />
            </label>
            {!imported && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
                <div className="min-w-48 flex-1">
                  <h3 className="text-sm font-semibold">Explore Prompt Studio’s MCP skill</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Edit a copy of the skill that guides agents through Studio. Inspect its workflow, notes and checks.
                  </p>
                </div>
                <Button
                  variant="outline"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const { skillExample } = await import('./skill-example');
                      setImported(skillExample());
                    })
                  }
                >
                  Preview example
                </Button>
              </div>
            )}
            {imported && (
              <ProjectArchivePreview
                archive={imported}
                busy={busy}
                onCancel={() => setImported(null)}
                onImport={() =>
                  void run(async () => {
                    await workspace.switchProject('import', imported);
                    setImported(null);
                    setNotice('Imported project.');
                  })
                }
              />
            )}
          </TabsContent>
          {workspace.project && (
            <>
              <TabsContent value="versions" className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Studio keeps automatic checkpoints of applied changes locally. Save a named version to mark a
                  milestone. A checkpoint covers the project. Restoring it changes one selected prompt.
                </p>
                <form
                  className="grid gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void run(async () => {
                      await workspace.save(message);
                      onSaveVersion?.();
                      setNotice('Saved a version of your project.');
                    });
                  }}
                >
                  <label htmlFor="version-message">
                    Version message
                    <Input
                      id="version-message"
                      className={field}
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      required
                    />
                  </label>
                  <Button variant="outline" className={button} disabled={busy} type="submit">
                    Save version
                  </Button>
                </form>
                <details open={showVersions} onToggle={(event) => setShowVersions(event.currentTarget.open)}>
                  <summary className="cursor-pointer font-medium">Saved versions</summary>
                  <fieldset className="mt-4 flex flex-wrap gap-3 text-sm">
                    <legend className="mb-2 font-semibold">Restore a prompt</legend>
                    {[false, true].map((value) => (
                      <label key={String(value)} className="flex items-center gap-1.5">
                        <input
                          type="radio"
                          name="version-source"
                          checked={automatic === value}
                          onChange={() => {
                            setVersions([]);
                            setAutomatic(value);
                          }}
                        />
                        {value ? 'Automatic checkpoints' : 'Named versions'}
                      </label>
                    ))}
                  </fieldset>
                  <p className="my-2 text-xs leading-5 text-muted-foreground">
                    Restore the selected prompt, its design and comments. Other prompts stay as they are.
                    {automatic
                      ? ' A restore creates a new local checkpoint. Automatic history stays on this computer.'
                      : ' A restore creates a new commit. Evaluation Git tags are created separately in Compare.'}
                  </p>
                  <label>
                    Prompt
                    <select
                      className={field}
                      value={historyPath}
                      onChange={(event) => setHistoryPath(event.target.value)}
                    >
                      <option value="">Choose a prompt</option>
                      {workspace.project.documents.map((document) => (
                        <option key={document.path} value={document.path}>
                          {document.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  {historyLoaded && historyPath && !versions.length && (
                    <p role="status" className="my-3 text-sm text-muted-foreground">
                      {automatic
                        ? 'No automatic checkpoints for this prompt yet.'
                        : 'No named versions for this prompt yet.'}
                    </p>
                  )}
                  {versions.map((version) => (
                    <div key={version.commit} className="my-2 flex flex-wrap items-center gap-2">
                      <span>
                        {version.message} ({version.commit.slice(0, 7)})
                      </span>
                      <Button
                        variant="outline"
                        className={button}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            if (
                              automatic &&
                              !window.confirm(
                                'Restore this prompt, including its design and comments? Your current version will remain in automatic history.',
                              )
                            )
                              return;
                            await workspace.restore(historyPath, version.commit);
                            setNotice(
                              `Restored ${workspace.project?.documents.find((document) => document.path === historyPath)?.title ?? historyPath} from the selected checkpoint.`,
                            );
                          })
                        }
                      >
                        {automatic ? 'Restore checkpoint' : 'Restore this version'}
                      </Button>
                    </div>
                  ))}
                </details>
              </TabsContent>
              <TabsContent value="share" className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Connect GitHub and publish a new branch for review. Local saving never shares your work.
                </p>
                <GithubConnection />
                <LinkedDetails param="publishBranch" initiallyOpen>
                  <summary className="cursor-pointer font-medium">Publish a branch and open a pull request</summary>
                  <form
                    className="mt-3 grid gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void run(async () => {
                        const result = await workspace.publish({
                          branch,
                          title,
                          ...(remote.trim() ? { url: remote.trim() } : {}),
                        });
                        setPr(result.url);
                        setNotice('Pull request opened.');
                      });
                    }}
                  >
                    {!workspace.project.remote && (
                      <label htmlFor="publish-url">
                        GitHub repository URL
                        <Input
                          id="publish-url"
                          className={field}
                          type="url"
                          value={remote}
                          onChange={(event) => setRemote(event.target.value)}
                          required
                        />
                      </label>
                    )}
                    <label htmlFor="publish-branch">
                      New branch
                      <Input
                        id="publish-branch"
                        className={field}
                        value={branch}
                        onChange={(event) => setBranch(event.target.value)}
                        required
                      />
                    </label>
                    <label htmlFor="publish-title">
                      Pull request title
                      <Input
                        id="publish-title"
                        className={field}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        required
                      />
                    </label>
                    <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs leading-5">
                      <p className="font-medium">Publication summary</p>
                      <p className="break-all">
                        Repository: {workspace.project.remote ?? (remote || 'Choose a repository')}
                      </p>
                      <p>
                        Base branch: {workspace.project.branch} · New branch: {branch || 'Choose a branch'}
                      </p>
                      <p>
                        Your saved project files will be committed to this branch and shared on GitHub. Local saving
                        alone never publishes.
                      </p>
                    </div>
                    <Button variant="outline" className={button} disabled={busy} type="submit">
                      Publish branch and open PR
                    </Button>
                  </form>
                </LinkedDetails>
              </TabsContent>
              <Button
                variant="outline"
                type="button"
                className={button}
                disabled={busy}
                onClick={() =>
                  void run(async () =>
                    downloadProjectJson(await workspace.exportProject(), 'prompt-studio-project.json'),
                  )
                }
              >
                Export project
              </Button>
            </>
          )}
        </Tabs>
      )}
      {notice && <p role="status">{notice}</p>}
      {pr && (
        <a href={pr} target="_blank" rel="noreferrer" className="underline">
          Open pull request
        </a>
      )}
    </section>
  );
}
