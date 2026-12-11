import type { MouseEvent } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button, Card, CardBody, Content, Flex, Progress, Slider } from '@patternfly/react-core';
import ArrowLeftIcon from '@patternfly/react-icons/dist/esm/icons/arrow-left-icon';
import ArrowRightIcon from '@patternfly/react-icons/dist/esm/icons/arrow-right-icon';
import {
  BLOCK_TYPE_LABELS,
  EMPTY_WRITING_TEXTURE,
  PACING_DEVICES,
  POINT_OF_VIEWS,
  SUSPENSE_MECHANISMS,
  TIMESCALES,
  WRITING_TEXTURE_BUDGET,
  WRITING_TEXTURE_TECHNIQUES,
  orderedChapters,
  writingTextureTotal,
  type Chapter,
  type NarrativePointOfView,
  type PacingDevice,
  type StoryBlock,
  type StoryProject,
  type SuspenseMechanism,
  type Timescale,
  type WritingTexture,
  type WritingTextureTechnique,
} from '../types';
import {
  settingSequenceInChapter,
} from '../chapterBlocks';
import { useCollapsiblePanel, WorkspaceCard } from './CollapsiblePanel';
import { AreaField, CheckField, DESCRIPTION_ROWS, DeviceChecks, SelectField, TextField } from './pfFields';

/** Clone-select value that copies the block into every chapter except its own. */
export const CLONE_ALL_OTHER_CHAPTERS = '__all_other_chapters__';

function placementId(chapterId: string, blockId: string): string {
  return `placement:${chapterId}:${blockId}`;
}

export function ChapterMembershipFields({
  block,
  chapters,
  onSetChapters,
}: {
  block: StoryBlock;
  chapters: Chapter[];
  onSetChapters: (blockId: string, chapterIds: string[]) => void;
}) {
  const title = block.title || 'Untitled';
  const selectedIds = chapters
    .filter((chapter) => chapter.block_ids.includes(block.id))
    .map((chapter) => chapter.id);

  return (
    <fieldset
      className="multi-select"
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => event.stopPropagation()}
    >
      <legend>Chapters</legend>
      <p className="muted">Checked chapters share this block’s state.</p>
      {chapters.map((chapter) => {
        const checked = selectedIds.includes(chapter.id);
        const locked = checked && selectedIds.length === 1;
        return (
          <CheckField
            key={chapter.id}
            label={chapter.title}
            isChecked={checked}
            isDisabled={locked}
            inputAriaLabel={
              locked
                ? `Keep ${title} in ${chapter.title}`
                : checked
                  ? `Remove ${title} from ${chapter.title}`
                  : `Attach ${title} to ${chapter.title}`
            }
            onChange={(next) => {
              const chapterIds = chapters
                .filter((item) => (item.id === chapter.id ? next : selectedIds.includes(item.id)))
                .map((item) => item.id);
              if (chapterIds.length === 0) return;
              onSetChapters(block.id, chapterIds);
            }}
          />
        );
      })}
    </fieldset>
  );
}

interface ChapterWorkspaceProps {
  project: StoryProject;
  selectedChapterId: string | null;
  selectedBlockId: string | null;
  onSelectChapter: (chapterId: string) => void;
  onSelectBlock: (blockId: string) => void;
  onMoveChapter: (chapterId: string, direction: -1 | 1) => void;
  onUpdateChapter: (chapterId: string, patch: Record<string, unknown>) => void;
  onDeleteChapter: (chapterId: string) => void;
  onMoveBlock: (blockId: string, targetChapterId: string, sourceChapterId: string) => void;
  onCloneBlock: (blockId: string, targetChapterId: string) => void;
  onSetBlockChapters: (blockId: string, chapterIds: string[]) => void;
  onDeleteBlock: (blockId: string) => void;
  onSetSettingSequence: (chapterId: string, blockId: string, sequence: number) => void;
  defaultOpen?: boolean;
}

export function ChapterWorkspace({
  project,
  selectedChapterId,
  selectedBlockId,
  onSelectChapter,
  onSelectBlock,
  onMoveChapter,
  onUpdateChapter,
  onDeleteChapter,
  onMoveBlock,
  onCloneBlock,
  onSetBlockChapters,
  onDeleteBlock,
  onSetSettingSequence,
  defaultOpen = false,
}: ChapterWorkspaceProps) {
  const chapters = orderedChapters(project);
  const selected =
    chapters.find((chapter) => chapter.id === selectedChapterId) ?? null;
  const selectedIndex = selected ? chapters.indexOf(selected) : -1;
  const { open, toggle } = useCollapsiblePanel(defaultOpen);

  return (
    <WorkspaceCard
      title="Chapter workspace"
      ariaLabel="Chapter workspace"
      open={open}
      onToggle={toggle}
      className="workspace"
    >
      {chapters.length === 0 ? (
        <EmptyCopy>Create a chapter to place story blocks.</EmptyCopy>
      ) : selected == null ? (
        <EmptyCopy>Select a chapter on the timeline to edit it here.</EmptyCopy>
      ) : (
        <div className="chapter-columns">
          <ChapterColumn
            key={selected.id}
            chapter={selected}
            index={selectedIndex}
            total={chapters.length}
            blocks={selected.block_ids
              .map((id) => project.blocks[id])
              .filter((block): block is StoryBlock => Boolean(block))}
            links={project.block_links}
            allBlocks={project.blocks}
            selected
            selectedBlockId={selectedBlockId}
            chapters={chapters}
            onSelectChapter={onSelectChapter}
            onSelectBlock={onSelectBlock}
            onMoveChapter={onMoveChapter}
            onUpdateChapter={onUpdateChapter}
            onDeleteChapter={onDeleteChapter}
            onMoveBlock={onMoveBlock}
            onCloneBlock={onCloneBlock}
            onSetBlockChapters={onSetBlockChapters}
            onDeleteBlock={onDeleteBlock}
            onSetSettingSequence={onSetSettingSequence}
          />
        </div>
      )}
    </WorkspaceCard>
  );
}

function EmptyCopy({ children }: { children: string }) {
  return <Content component="p" className="muted">{children}</Content>;
}

function ChapterColumn({
  chapter,
  index,
  total,
  blocks,
  links,
  allBlocks,
  selected,
  selectedBlockId,
  chapters,
  onSelectChapter,
  onSelectBlock,
  onMoveChapter,
  onUpdateChapter,
  onDeleteChapter,
  onMoveBlock,
  onCloneBlock,
  onSetBlockChapters,
  onDeleteBlock,
  onSetSettingSequence,
}: {
  chapter: Chapter;
  index: number;
  total: number;
  blocks: StoryBlock[];
  links: StoryProject['block_links'];
  allBlocks: StoryProject['blocks'];
  selected: boolean;
  selectedBlockId: string | null;
  chapters: Chapter[];
  onSelectChapter: (chapterId: string) => void;
  onSelectBlock: (blockId: string) => void;
  onMoveChapter: (chapterId: string, direction: -1 | 1) => void;
  onUpdateChapter: (chapterId: string, patch: Record<string, unknown>) => void;
  onDeleteChapter: (chapterId: string) => void;
  onMoveBlock: (blockId: string, targetChapterId: string, sourceChapterId: string) => void;
  onCloneBlock: (blockId: string, targetChapterId: string) => void;
  onSetBlockChapters: (blockId: string, chapterIds: string[]) => void;
  onDeleteBlock: (blockId: string) => void;
  onSetSettingSequence: (chapterId: string, blockId: string, sequence: number) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `chapter:${chapter.id}`,
    data: { kind: 'chapter', chapterId: chapter.id },
  });

  const stop = (event: MouseEvent) => event.stopPropagation();

  return (
    <Card
      component="article"
      ref={setNodeRef}
      isCompact
      className={`chapter-column${selected ? ' selected' : ''}${isOver ? ' drop-target' : ''}`}
      onClick={() => onSelectChapter(chapter.id)}
    >
      <CardBody>
      <Flex className="chapter-toolbar" spaceItems={{ default: 'spaceItemsXs' }}>
        <Button
          type="button"
          variant="plain"
          icon={<ArrowLeftIcon />}
          isDisabled={index === 0}
          aria-label={`Move ${chapter.title} left`}
          onClick={(event) => {
            event.stopPropagation();
            onMoveChapter(chapter.id, -1);
          }}
        />
        <Button
          type="button"
          variant="plain"
          icon={<ArrowRightIcon />}
          isDisabled={index === total - 1}
          aria-label={`Move ${chapter.title} right`}
          onClick={(event) => {
            event.stopPropagation();
            onMoveChapter(chapter.id, 1);
          }}
        />
        <Button
          type="button"
          variant="link"
          isDanger
          isInline
          aria-label={`Delete ${chapter.title}`}
          onClick={(event) => {
            event.stopPropagation();
            onDeleteChapter(chapter.id);
          }}
        >
          Delete
        </Button>
      </Flex>

      <TextField
        label="Title"
        defaultValue={chapter.title}
        key={`${chapter.id}-title-${chapter.title}`}
        onBlur={(event) => {
          if (event.target.value !== chapter.title) {
            onUpdateChapter(chapter.id, { title: event.target.value });
          }
        }}
        onClick={stop}
      />
      <TextField
        label="Subtitle"
        defaultValue={chapter.subtitle ?? ''}
        key={`${chapter.id}-subtitle-${chapter.subtitle ?? ''}`}
        onBlur={(event) => {
          const next = event.target.value || null;
          if (next !== chapter.subtitle) {
            onUpdateChapter(chapter.id, { subtitle: next });
          }
        }}
        onClick={stop}
      />
      <AreaField
        label="Description"
        fieldClassName="description-field"
        defaultValue={chapter.description}
        key={`${chapter.id}-description-${chapter.description}`}
        rows={DESCRIPTION_ROWS}
        onBlur={(event) => {
          if (event.target.value !== chapter.description) {
            onUpdateChapter(chapter.id, { description: event.target.value });
          }
        }}
        onClick={stop}
      />
      <SelectField
        label="Timescale"
        value={chapter.timescale}
        onChange={(_event, value) =>
          onUpdateChapter(chapter.id, { timescale: value as Timescale })
        }
        onClick={stop}
      >
        {TIMESCALES.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="POV override"
        aria-label={`POV override for ${chapter.title}`}
        value={chapter.point_of_view_override ?? ''}
        onChange={(_event, value) =>
          onUpdateChapter(chapter.id, {
            point_of_view_override: value ? (value as NarrativePointOfView) : null,
          })
        }
        onClick={stop}
      >
        <option value="">Use project default</option>
        {POINT_OF_VIEWS.map((value) => (
          <option key={value} value={value}>
            {value.replace(/_/g, ' ')}
          </option>
        ))}
      </SelectField>
      <DeviceChecks
        legend="Pacing devices"
        devices={PACING_DEVICES}
        selected={chapter.pacing_devices ?? []}
        onToggle={(value) => {
          const device = value as PacingDevice;
          const current = chapter.pacing_devices ?? [];
          const next = current.includes(device)
            ? current.filter((item) => item !== device)
            : [...current, device];
          onUpdateChapter(chapter.id, { pacing_devices: next });
        }}
        customLabel="Custom pacing device"
        customAriaLabel={`Custom pacing for ${chapter.title}`}
        customPlaceholder="Add custom and press Enter"
        customItems={chapter.pacing_devices_custom ?? []}
        onAddCustom={(value) => {
          const current = chapter.pacing_devices_custom ?? [];
          if (current.includes(value)) return;
          onUpdateChapter(chapter.id, { pacing_devices_custom: [...current, value] });
        }}
        onRemoveCustom={(item) =>
          onUpdateChapter(chapter.id, {
            pacing_devices_custom: (chapter.pacing_devices_custom ?? []).filter(
              (entry) => entry !== item,
            ),
          })
        }
        onClick={stop}
      />
      {(chapter.pacing_devices ?? []).includes('syntactic_pacing') ? (
        <TextField
          label="Syntactic pacing notes"
          aria-label={`Syntactic pacing notes for ${chapter.title}`}
          defaultValue={chapter.syntactic_pacing_notes ?? ''}
          key={`${chapter.id}-syn-${chapter.syntactic_pacing_notes ?? ''}`}
          onBlur={(event) => {
            if (event.target.value !== (chapter.syntactic_pacing_notes ?? '')) {
              onUpdateChapter(chapter.id, { syntactic_pacing_notes: event.target.value });
            }
          }}
          onClick={stop}
        />
      ) : null}
      <DeviceChecks
        legend="Suspense mechanisms"
        devices={SUSPENSE_MECHANISMS}
        selected={chapter.suspense_mechanisms ?? []}
        onToggle={(value) => {
          const device = value as SuspenseMechanism;
          const current = chapter.suspense_mechanisms ?? [];
          const next = current.includes(device)
            ? current.filter((item) => item !== device)
            : [...current, device];
          onUpdateChapter(chapter.id, { suspense_mechanisms: next });
        }}
        customLabel="Custom suspense"
        customAriaLabel={`Custom suspense for ${chapter.title}`}
        customPlaceholder="Add custom mechanism and press Enter"
        customItems={chapter.suspense_custom ?? []}
        onAddCustom={(value) => {
          const current = chapter.suspense_custom ?? [];
          if (current.includes(value)) return;
          onUpdateChapter(chapter.id, { suspense_custom: [...current, value] });
        }}
        onRemoveCustom={(item) =>
          onUpdateChapter(chapter.id, {
            suspense_custom: (chapter.suspense_custom ?? []).filter((entry) => entry !== item),
          })
        }
        onClick={stop}
      />
      <WritingTexturePanel chapter={chapter} onUpdateChapter={onUpdateChapter} />
      <AreaField
        label="Continuity summary"
        defaultValue={chapter.continuity_summary}
        key={`${chapter.id}-continuity-${chapter.continuity_summary}`}
        rows={3}
        onBlur={(event) => {
          if (event.target.value !== chapter.continuity_summary) {
            onUpdateChapter(chapter.id, { continuity_summary: event.target.value });
          }
        }}
        onClick={stop}
      />
      <AreaField
        label="Draft prose"
        defaultValue={chapter.draft_prose}
        key={`${chapter.id}-draft-${chapter.draft_prose}`}
        rows={5}
        onBlur={(event) => {
          if (event.target.value !== chapter.draft_prose) {
            onUpdateChapter(chapter.id, { draft_prose: event.target.value });
          }
        }}
        onClick={stop}
      />

      <SortableContext
        items={blocks.map((b) => placementId(chapter.id, b.id))}
        strategy={verticalListSortingStrategy}
      >
        <ul className="block-list">
          {blocks.map((block) => (
            <SortableBlockCard
              key={block.id}
              block={block}
              selected={selectedBlockId === block.id}
              links={links}
              allBlocks={allBlocks}
              chapters={chapters}
              currentChapterId={chapter.id}
              chapter={chapter}
              onSelect={onSelectBlock}
              onMoveBlock={onMoveBlock}
              onCloneBlock={onCloneBlock}
              onSetBlockChapters={onSetBlockChapters}
              onDeleteBlock={onDeleteBlock}
              onSetSettingSequence={onSetSettingSequence}
            />
          ))}
        </ul>
      </SortableContext>
      </CardBody>
    </Card>
  );
}

function SortableBlockCard({
  block,
  selected,
  links,
  allBlocks,
  chapters,
  currentChapterId,
  chapter,
  onSelect,
  onMoveBlock,
  onCloneBlock,
  onSetBlockChapters,
  onDeleteBlock,
  onSetSettingSequence,
}: {
  block: StoryBlock;
  selected: boolean;
  links: StoryProject['block_links'];
  allBlocks: StoryProject['blocks'];
  chapters: Chapter[];
  currentChapterId: string;
  chapter: Chapter;
  onSelect: (blockId: string) => void;
  onMoveBlock: (blockId: string, targetChapterId: string, sourceChapterId: string) => void;
  onCloneBlock: (blockId: string, targetChapterId: string) => void;
  onSetBlockChapters: (blockId: string, chapterIds: string[]) => void;
  onDeleteBlock: (blockId: string) => void;
  onSetSettingSequence: (chapterId: string, blockId: string, sequence: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: placementId(currentChapterId, block.id),
    data: { kind: 'block', blockId: block.id, chapterId: currentChapterId },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const related = links.filter(
    (link) => link.source_block_id === block.id || link.target_block_id === block.id,
  );
  const settingSequence =
    block.block_type === 'setting'
      ? settingSequenceInChapter(chapter, allBlocks, block.id)
      : 0;
  const settingCount =
    block.block_type === 'setting'
      ? chapter.block_ids.filter((id) => allBlocks[id]?.block_type === 'setting').length
      : 0;

  return (
    <Card
      component="li"
      ref={setNodeRef}
      style={style}
      isCompact
      className={`block-card${selected ? ' selected' : ''}${isDragging ? ' dragging' : ''}`}
    >
      <CardBody>
      <Button
        type="button"
        variant="plain"
        className="block-select"
        onClick={(event) => {
          event.stopPropagation();
          onSelect(block.id);
        }}
      >
        <span className="muted">{BLOCK_TYPE_LABELS[block.block_type]}</span>
        <strong>{block.title || 'Untitled'}</strong>
      </Button>
      {block.block_type === 'setting' ? (
        <TextField
          fieldClassName="setting-sequence"
          label="Sequence"
          type="number"
          min={1}
          max={Math.max(settingCount, 1)}
          value={settingSequence || 1}
          aria-label={`Setting sequence for ${block.title || 'Untitled'}`}
          onClick={(event) => event.stopPropagation()}
          onChange={(_event, value) => {
            const next = Number(value);
            if (!Number.isFinite(next)) return;
            onSetSettingSequence(chapter.id, block.id, next);
          }}
        />
      ) : null}
      <Flex className="block-actions" flexWrap={{ default: 'wrap' }} spaceItems={{ default: 'spaceItemsSm' }} alignItems={{ default: 'alignItemsFlexEnd' }}>
        <Button type="button" variant="control" className="handle" {...attributes} {...listeners}>
          Drag
        </Button>
        <SelectField
          label="Move to"
          aria-label={`Move ${block.title} to chapter`}
          value={currentChapterId}
          onClick={(event) => event.stopPropagation()}
          onChange={(_event, target) => {
            if (target !== currentChapterId) {
              onMoveBlock(block.id, target, currentChapterId);
            }
          }}
        >
          {chapters.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Clone to"
          aria-label={`Clone ${block.title} to chapter`}
          value=""
          onClick={(event) => event.stopPropagation()}
          onChange={(_event, target) => {
            if (target) onCloneBlock(block.id, target);
          }}
        >
          <option value="" disabled>
            Choose chapter…
          </option>
          {chapters.some((item) => item.id !== currentChapterId) ? (
            <option value={CLONE_ALL_OTHER_CHAPTERS}>All other chapters</option>
          ) : null}
          {chapters.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </SelectField>
        <ChapterMembershipFields
          block={block}
          chapters={chapters}
          onSetChapters={onSetBlockChapters}
        />
        <Button
          type="button"
          variant="danger"
          aria-label={
            chapters.filter((item) => item.block_ids.includes(block.id)).length > 1
              ? `Remove ${block.title || 'block'} from this chapter`
              : `Delete ${block.title || 'block'}`
          }
          onClick={(event) => {
            event.stopPropagation();
            const attached = chapters
              .filter((item) => item.block_ids.includes(block.id))
              .map((item) => item.id);
            if (attached.length > 1) {
              onSetBlockChapters(
                block.id,
                attached.filter((id) => id !== currentChapterId),
              );
              return;
            }
            onDeleteBlock(block.id);
          }}
        >
          {chapters.filter((item) => item.block_ids.includes(block.id)).length > 1
            ? 'Remove'
            : 'Delete'}
        </Button>
      </Flex>
      {related.length > 0 ? (
        <ul className="link-list">
          {related.map((link) => {
            const otherId =
              link.source_block_id === block.id
                ? link.target_block_id
                : link.source_block_id;
            const other = allBlocks[otherId];
            return (
              <li key={link.id}>
                Linked to {other?.title ?? otherId}
                {link.description ? ` — ${link.description}` : ''}
              </li>
            );
          })}
        </ul>
      ) : null}
      </CardBody>
    </Card>
  );
}

function WritingTexturePanel({
  chapter,
  onUpdateChapter,
}: {
  chapter: Chapter;
  onUpdateChapter: (chapterId: string, patch: Record<string, unknown>) => void;
}) {
  const texture: WritingTexture = {
    ...EMPTY_WRITING_TEXTURE,
    ...(chapter.writing_texture ?? {}),
  };
  const used = writingTextureTotal(texture);
  const remaining = WRITING_TEXTURE_BUDGET - used;

  function setTechnique(technique: WritingTextureTechnique, rawValue: number) {
    const current = texture[technique] ?? 0;
    const capped = Math.max(0, Math.min(WRITING_TEXTURE_BUDGET, Math.round(rawValue)));
    const maxAllowed = current + remaining;
    const nextValue = Math.min(capped, maxAllowed);
    if (nextValue === current) return;
    onUpdateChapter(chapter.id, {
      writing_texture: { ...texture, [technique]: nextValue },
    });
  }

  return (
    <div className="writing-texture" onClick={(event) => event.stopPropagation()}>
      <Content component="h3">Writing Texture</Content>
      <Content component="p" className="muted">
        Density of advanced emotional-impact techniques for a ~3000–4000 word chapter.
        Assign up to {WRITING_TEXTURE_BUDGET} points total to constrain later prose agents.
      </Content>
      <div className={remaining === 0 ? 'writing-texture-budget spent' : 'writing-texture-budget'} aria-live="polite">
        <strong>
          {used} / {WRITING_TEXTURE_BUDGET}
        </strong>{' '}
        <span className="muted">
          {remaining === 0 ? 'budget fully assigned' : `${remaining} points remaining`}
        </span>
      </div>
      <Progress
        value={used}
        min={0}
        max={WRITING_TEXTURE_BUDGET}
        size="sm"
        measureLocation="none"
        aria-label="Writing texture budget"
        variant={remaining === 0 ? 'danger' : undefined}
      />
      {WRITING_TEXTURE_TECHNIQUES.map((technique) => {
        const value = texture[technique.value] ?? 0;
        const maxForSlider = Math.max(1, Math.min(WRITING_TEXTURE_BUDGET, value + remaining));
        return (
          <div key={technique.value} className="texture-scale-row">
            <span className="texture-scale-label">{technique.label}</span>
            <Slider
              min={0}
              max={maxForSlider}
              step={1}
              value={value}
              inputValue={value}
              isInputVisible
              isInputLive
              inputAriaLabel={`${technique.label} for ${chapter.title}`}
              thumbAriaLabel={`${technique.label} slider for ${chapter.title}`}
              onChange={(_event, sliderValue, inputValue) =>
                setTechnique(technique.value, inputValue ?? sliderValue)
              }
            />
          </div>
        );
      })}
    </div>
  );
}
