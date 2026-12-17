import { type BlockLink, type PromptDesign, parsePromptDesign } from '@prompt-studio/prompts';
import { Button } from '@prompt-studio/ui/button';
import { useMemo, useState } from 'react';
import { blockCoverage, linkOptions, refKey } from '../../verification/block-coverage';

type Block = ReturnType<typeof blockCoverage>['blocks'][number];

export function BlockCoveragePanel({
  design,
  text,
  scope,
  disabled,
  onSave,
  onLocate,
}: {
  design: PromptDesign;
  text: string;
  scope?: string;
  disabled: boolean;
  onSave?: (design: PromptDesign) => Promise<void>;
  onLocate: (block: Block) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const report = useMemo(() => (open ? blockCoverage(design, text, scope) : null), [open, design, text, scope]);
  async function save(id: string, next?: BlockLink) {
    if (!onSave || disabled || saving) return;
    setSaving(true);
    setError('');
    try {
      const links = (design.blockLinks ?? []).filter((link) => link.annotationId !== id);
      if (next) links.push(next);
      await onSave(
        parsePromptDesign(
          JSON.stringify({ ...design, version: design.version + 1, blockLinks: links.length ? links : undefined }),
        ),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save coverage.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <details className="mt-3 border-t pt-3 text-sm" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-medium">Paragraph coverage</summary>
      {report && (
        <>
          <p className="mt-2 text-xs text-muted-foreground">
            Link a reasoning note to a saved behavioral criterion and any required text. Coverage tracks these links. It
            does not run an AI review.
          </p>
          <div className="my-3 flex flex-wrap items-center justify-between gap-2">
            <span>
              {report.blocks.filter((block) => block.status === 'covered').length} of {report.blocks.length} covered
            </span>
            <select
              className="rounded border bg-background p-1.5 text-xs"
              aria-label="Filter paragraph coverage"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All blocks</option>
              <option value="uncovered">Uncovered</option>
              <option value="changed">Changed</option>
              <option value="detached">Detached ({report.detached.length})</option>
              <option value="covered">Covered</option>
            </select>
          </div>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <div
            className="max-h-80 divide-y overflow-auto [overflow-wrap:anywhere]"
            aria-label="Paragraph coverage results"
            role="region"
          >
            {report.blocks
              .filter((block) => filter === 'all' || filter === block.status)
              .map((block) => {
                const { criteria, checks } = linkOptions(design, block.sectionId);
                return (
                  <details key={block.start} className="py-2">
                    <summary className="cursor-pointer">
                      <span className="font-medium">
                        Line {block.line} · {block.status}
                      </span>
                      <span className="mt-1 line-clamp-2 text-xs text-muted-foreground">{block.text}</span>
                    </summary>
                    <Button
                      type="button"
                      className="my-2"
                      size="sm"
                      variant="outline"
                      disabled={disabled}
                      onClick={() => onLocate(block)}
                    >
                      Show in source
                    </Button>
                    {!block.annotations.length && (
                      <p className="text-xs">
                        Select a passage within this block in Write, choose Annotate and apply the note.
                      </p>
                    )}
                    {block.annotations.map((note) => (
                      <form
                        key={note.annotationId + ':' + design.version}
                        onSubmit={(event) => {
                          event.preventDefault();
                          const data = new FormData(event.currentTarget);
                          const criterion = criteria.find((item) => refKey(item) === data.get('criterion'));
                          if (!criterion) return;
                          const selected = data.getAll('check');
                          void save(note.annotationId, {
                            annotationId: note.annotationId,
                            baseline: block.text,
                            criterion: { id: criterion.id, profileId: criterion.profileId },
                            checks: checks
                              .filter((item) => selected.includes(refKey(item)))
                              .map(({ id, profileId }) => ({ id, profileId })),
                          });
                        }}
                      >
                        <fieldset
                          disabled={disabled || saving || !onSave}
                          className="my-2 min-w-0 space-y-2 rounded-md bg-muted/50 p-3 text-xs"
                        >
                          <blockquote className="border-l-2 pl-2 font-mono">{note.quote}</blockquote>
                          <p>{note.reasoning}</p>
                          {note.status === 'changed' && (
                            <p role="status">
                              Review this link. The passage changed or a linked requirement is missing.
                            </p>
                          )}
                          {criteria.length ? (
                            <label className="block">
                              Behavioral criterion
                              <select
                                required
                                name="criterion"
                                className="mt-1 block w-full rounded border bg-background p-2"
                                defaultValue={note.criterion ? refKey(note.criterion) : ''}
                              >
                                <option value="">Choose a criterion</option>
                                {criteria.map((option) => (
                                  <option key={refKey(option)} value={refKey(option)}>
                                    {option.label} · {option.profileId}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ) : (
                            <p>Add a behavioral criterion under Checks &amp; criteria first.</p>
                          )}
                          {checks.length > 0 && <p className="font-medium">Required text</p>}
                          {checks.map((option) => (
                            <label key={refKey(option)} className="flex items-start gap-2">
                              <input
                                type="checkbox"
                                name="check"
                                value={refKey(option)}
                                defaultChecked={note.checks?.some((item) => refKey(item) === refKey(option))}
                              />
                              <span>
                                {option.label}
                                {!block.text.includes(option.label) && ' · missing here'}
                              </span>
                            </label>
                          ))}
                          <div className="flex flex-wrap gap-2">
                            {criteria.length > 0 && (
                              <Button size="sm" type="submit">
                                Save link
                              </Button>
                            )}
                            {note.criterion && (
                              <Button
                                size="sm"
                                variant="outline"
                                type="button"
                                onClick={() => void save(note.annotationId)}
                              >
                                Remove link
                              </Button>
                            )}
                          </div>
                        </fieldset>
                      </form>
                    ))}
                  </details>
                );
              })}
            {(filter === 'all' || filter === 'detached') &&
              report.detached.map((note) => (
                <div key={note.annotationId} className="space-y-2 py-2">
                  <p>Detached · {note.quote}</p>
                  <p className="text-xs text-muted-foreground">
                    No single block contains this note. Check the passage in Write → Notes.
                  </p>
                  {design.blockLinks?.some((link) => link.annotationId === note.annotationId) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={disabled || saving || !onSave}
                      onClick={() => void save(note.annotationId)}
                    >
                      Remove link
                    </Button>
                  )}
                </div>
              ))}
            {!report.blocks.some((block) => filter === 'all' || filter === block.status) &&
              (!(filter === 'all' || filter === 'detached') || !report.detached.length) && <p>No matching blocks.</p>}
          </div>
        </>
      )}
    </details>
  );
}
