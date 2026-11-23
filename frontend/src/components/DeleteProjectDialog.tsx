import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  Button,
  Form,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from '@patternfly/react-core';
import type { ProjectSummary } from '../api';
import { TextField } from './pfFields';

interface DeleteProjectDialogProps {
  project: ProjectSummary;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export function DeleteProjectDialog({
  project,
  busy = false,
  onCancel,
  onConfirm,
}: DeleteProjectDialogProps) {
  const titleId = useId();
  const formId = useId();
  const [typedName, setTypedName] = useState('');
  const matches = typedName === project.name;

  useEffect(() => {
    setTypedName('');
  }, [project.id, project.name]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!matches || busy) return;
    await onConfirm();
  }

  return (
    <Modal variant="small" isOpen aria-labelledby={titleId} onClose={onCancel}>
      <ModalHeader title="Delete project" labelId={titleId} titleIconVariant="warning" />
      <ModalBody>
        <p>
          This permanently removes <strong>{project.name}</strong> and all of its chapters,
          blocks, and timeline data from disk. This cannot be undone.
        </p>
        <Form id={formId} onSubmit={(event) => void handleSubmit(event)}>
          <TextField
            label={
              <>
                Type <strong>{project.name}</strong> to confirm
              </>
            }
            aria-label={`Type ${project.name} to confirm`}
            value={typedName}
            onChange={(_event, value) => setTypedName(value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              if (!matches || busy) return;
              void onConfirm();
            }}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            isDisabled={busy}
          />
        </Form>
      </ModalBody>
      <ModalFooter>
        <Button
          type="button"
          variant="danger"
          isDisabled={!matches || busy}
          onClick={() => void onConfirm()}
        >
          Delete project
        </Button>
        <Button type="button" variant="link" onClick={onCancel} isDisabled={busy}>
          Cancel
        </Button>
      </ModalFooter>
    </Modal>
  );
}
