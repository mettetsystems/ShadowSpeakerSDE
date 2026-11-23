import { useDraggable } from '@dnd-kit/core';
import { Button, Card, CardBody, Content, Flex, FlexItem } from '@patternfly/react-core';
import { BLOCK_TYPE_LABELS, type BlockTemplate, type BlockType } from '../types';
import { useCollapsiblePanel, WorkspaceCard } from './CollapsiblePanel';

interface BlockBinsProps {
  templates: BlockTemplate[];
  onAddToSelectedChapter: (templateId: string) => void;
  selectedChapterId: string | null;
  defaultOpen?: boolean;
}

export function BlockBins({
  templates,
  onAddToSelectedChapter,
  selectedChapterId,
  defaultOpen = true,
}: BlockBinsProps) {
  const { open, toggle } = useCollapsiblePanel(defaultOpen);

  return (
    <WorkspaceCard
      title="Block bins"
      ariaLabel="Block bins"
      open={open}
      onToggle={toggle}
      className="block-bins"
      component="aside"
    >
      <Content component="p" className="muted">
        Drag a template into a chapter, or use Add with a chapter selected.
      </Content>
      <ul className="bin-list">
        {templates.map((template) => (
          <BinItem
            key={template.id}
            template={template}
            disabled={!selectedChapterId}
            onAdd={() => onAddToSelectedChapter(template.id)}
          />
        ))}
      </ul>
      <section className="local-store">
        <h3>Local Block Store</h3>
        <Content component="p" className="muted">
          Project templates only. Remote marketplace APIs are intentionally not
          wired in this MVP.
        </Content>
        <ul>
          {templates.map((template) => (
            <li key={`store-${template.id}`}>
              {template.name}{' '}
              <span className="muted">
                ({BLOCK_TYPE_LABELS[template.block_type as BlockType]})
              </span>
            </li>
          ))}
        </ul>
      </section>
    </WorkspaceCard>
  );
}

function BinItem({
  template,
  onAdd,
  disabled,
}: {
  template: BlockTemplate;
  onAdd: () => void;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `template:${template.id}`,
    data: { kind: 'template', templateId: template.id },
  });

  return (
    <Card
      component="li"
      ref={setNodeRef}
      isCompact
      className={isDragging ? 'dragging' : undefined}
      {...listeners}
      {...attributes}
    >
      <CardBody>
        <Flex
          justifyContent={{ default: 'justifyContentSpaceBetween' }}
          alignItems={{ default: 'alignItemsCenter' }}
          spaceItems={{ default: 'spaceItemsSm' }}
        >
          <FlexItem>
            <strong>{template.name}</strong>
            <div className="muted">{BLOCK_TYPE_LABELS[template.block_type as BlockType]}</div>
          </FlexItem>
          <FlexItem>
            <Button type="button" variant="primary" isDisabled={disabled} onClick={onAdd}>
              Add
            </Button>
          </FlexItem>
        </Flex>
      </CardBody>
    </Card>
  );
}
