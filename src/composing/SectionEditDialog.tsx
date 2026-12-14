import { FragmentEditDialog, type FragmentEditDialogProps } from '@prompt-studio/prompt-graph-ui';
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { useState } from 'react';
import { moveAnnotations, sameAnnotations } from '../design/annotations';
import { PromptComposer } from './PromptComposer';

type Notes = readonly PromptAnnotation[];

/** Mounted for one section edit. The preview can unmount the composer without losing staged notes. */
export function SectionEditDialog({
  annotations,
  restoredNotes,
  annotationSessionKey,
  onStage,
  onApply,
  ...props
}: FragmentEditDialogProps & {
  annotations?: Notes;
  restoredNotes?: Notes;
  annotationSessionKey?: string;
  onStage: (text: string, notes?: Notes) => void;
  onApply: (text: string, notes?: Notes) => void;
}) {
  const [notes, setNotes] = useState(restoredNotes ?? annotations ?? []);
  const [anchors, setAnchors] = useState({ text: props.restoredText ?? props.initialText, notes });
  if (!annotations) return <FragmentEditDialog {...props} onDraftChange={onStage} onApply={onApply} />;
  return (
    <FragmentEditDialog
      {...props}
      metadataChanged={!sameAnnotations(annotations, notes)}
      onApply={(text) => onApply(text, notes)}
      renderRawEditor={(text, change, modeToggle) => (
        <PromptComposer
          annotationSessionKey={annotationSessionKey}
          sectionEditor={{ ariaLabel: `${props.title} markdown`, modeToggle }}
          text={text}
          variables={props.knownVariables ?? []}
          tools={props.toolNames ?? []}
          annotations={notes}
          onAnnotationsChange={(next) => {
            onStage(text, next);
            setNotes(next);
            setAnchors({ text, notes: next });
          }}
          onChange={(next, caret) => {
            const moved = next === anchors.text ? anchors.notes : moveAnnotations(notes, text, next, caret);
            onStage(next, moved);
            setNotes(moved);
            change(next);
          }}
        />
      )}
    />
  );
}
