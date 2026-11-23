import { Button, Content, Flex } from '@patternfly/react-core';
import type { ReviewWarning } from '../types';
import { useCollapsiblePanel, WorkspaceCard } from './CollapsiblePanel';

interface ReviewPanelProps {
  warnings: ReviewWarning[];
  onClose: () => void;
  onSelectChapter: (chapterId: string) => void;
  onSelectBlock: (blockId: string) => void;
}

export function ReviewPanel({
  warnings,
  onClose,
  onSelectChapter,
  onSelectBlock,
}: ReviewPanelProps) {
  const { open, toggle } = useCollapsiblePanel(true);

  return (
    <WorkspaceCard
      title="Review"
      ariaLabel="Review warnings"
      open={open}
      onToggle={toggle}
      className="review-panel"
      component="aside"
      showActionsWhenCollapsed
      actions={
        <Button type="button" variant="link" isInline onClick={onClose}>
          Close
        </Button>
      }
    >
      {warnings.length === 0 ? (
        <Content component="p" className="muted">
          No soft-lock warnings. Craft selections look clean.
        </Content>
      ) : (
        <ul className="review-list">
          {warnings.map((warning, index) => (
            <li key={`${warning.code}-${index}`}>
              <Content component="p">{warning.message}</Content>
              <Flex spaceItems={{ default: 'spaceItemsSm' }}>
                {warning.chapter_id ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onSelectChapter(warning.chapter_id!)}
                  >
                    Open chapter
                  </Button>
                ) : null}
                {warning.block_id ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onSelectBlock(warning.block_id!)}
                  >
                    Open block
                  </Button>
                ) : null}
              </Flex>
              <span className="muted">{warning.code}</span>
            </li>
          ))}
        </ul>
      )}
    </WorkspaceCard>
  );
}
