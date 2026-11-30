import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardTitle,
  Content,
  EmptyState,
  EmptyStateBody,
  Flex,
  FlexItem,
  Form,
  Label,
  Masthead,
  MastheadBrand,
  MastheadContent,
  MastheadMain,
  Page,
  PageSection,
  Title,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
} from '@patternfly/react-core';
import { api, type ProjectSummary } from './api';
import { BlockBins } from './components/BlockBins';
import { BlockEditor } from './components/BlockEditor';
import { ChapterWorkspace, CLONE_ALL_OTHER_CHAPTERS } from './components/ChapterWorkspace';
import { DeleteProjectDialog } from './components/DeleteProjectDialog';
import { PlotPanel } from './components/PlotPanel';
import { ReviewPanel } from './components/ReviewPanel';
import { SubplotPanel } from './components/SubplotPanel';
import { Timeline } from './components/Timeline';
import { useCollapsiblePanel, WorkspaceCard } from './components/CollapsiblePanel';
import { DeviceChecks, SelectField, TextField } from './components/pfFields';
import { useProjectWorkspace } from './hooks/useProjectWorkspace';
import {
  POINT_OF_VIEWS,
  STRUCTURAL_DEVICES,
  orderedChapters,
  type NarrativePointOfView,
  type ReviewWarning,
  type StructuralDevice,
} from './types';
import { findChapterForBlock, reorderSettingSequence } from './chapterBlocks';
import './App.css';

function ExportLink({ href, children }: { href: string; children: string }) {
  const linkProps = {
    variant: 'link' as const,
    component: 'a',
    href,
    download: '',
  };
  return <Button {...(linkProps as ComponentProps<typeof Button>)}>{children}</Button>;
}

export default function App() {
  const {
    project,
    projects,
    lastProjectId,
    ui,
    setUi,
    createProject,
    deleteProject,
    openProject,
    closeProject,
    reload,
    mutate,
  } = useProjectWorkspace();
  const [projectName, setProjectName] = useState('Nutcracker');
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterSubtitle, setChapterSubtitle] = useState('');
  const [subplotName, setSubplotName] = useState('');
  const [plotName, setPlotName] = useState('');
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [reviewWarnings, setReviewWarnings] = useState<ReviewWarning[]>([]);
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const controlsPanel = useCollapsiblePanel(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const selectedBlock = useMemo(() => {
    if (!project || !ui.selectedBlockId) return null;
    return project.blocks[ui.selectedBlockId] ?? null;
  }, [project, ui.selectedBlockId]);
  const selectedBlockWindowRef = useRef<HTMLDivElement>(null);
  const selectedSubplotWindowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedBlock) return;
    selectedBlockWindowRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedBlock?.id]);

  const selectedSubplot = useMemo(() => {
    if (!project || !ui.selectedSubplotId) return null;
    return project.subplots.find((item) => item.id === ui.selectedSubplotId) ?? null;
  }, [project, ui.selectedSubplotId]);

  useEffect(() => {
    if (!selectedSubplot) return;
    selectedSubplotWindowRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedSubplot?.id]);

  const subplotCharacters = useMemo(() => {
    if (!project) return [];
    return Object.values(project.blocks)
      .filter((block) => block.block_type === 'character')
      .map((block) => ({ id: block.id, title: block.title }))
      .sort((left, right) => left.title.localeCompare(right.title));
  }, [project]);

  const selectedPlot = useMemo(() => {
    if (!project || !ui.selectedPlotId) return null;
    return project.plots.find((item) => item.id === ui.selectedPlotId) ?? null;
  }, [project, ui.selectedPlotId]);

  async function handleCreateProject(event: FormEvent) {
    event.preventDefault();
    await createProject(projectName.trim() || 'Untitled Story');
  }

  async function handleAddChapter(event: FormEvent) {
    event.preventDefault();
    if (!project || !chapterTitle.trim()) return;
    await mutate((id) =>
      api.createChapter(id, {
        title: chapterTitle.trim(),
        subtitle: chapterSubtitle.trim() || null,
      }),
    );
    setChapterTitle('');
    setChapterSubtitle('');
  }

  async function handleAddSubplot(event: FormEvent) {
    event.preventDefault();
    if (!project || !subplotName.trim()) return;
    const chapterIds = orderedChapters(project).map((chapter) => chapter.id);
    const previousIds = new Set(project.subplots.map((subplot) => subplot.id));
    const next = await mutate((id) =>
      api.createSubplot(id, {
        name: subplotName.trim(),
        chapter_ids: chapterIds,
      }),
    );
    setSubplotName('');
    if (next) {
      const created = next.subplots.find((subplot) => !previousIds.has(subplot.id));
      if (created) {
        setUi((prev) => ({ ...prev, selectedSubplotId: created.id }));
      }
    }
  }

  async function handleAddPlot(event: FormEvent) {
    event.preventDefault();
    if (!project || !plotName.trim()) return;
    const chapterIds = orderedChapters(project).map((chapter) => chapter.id);
    const previousIds = new Set(project.plots.map((plot) => plot.id));
    const next = await mutate((id) =>
      api.createPlot(id, {
        name: plotName.trim(),
        chapter_ids: chapterIds,
      }),
    );
    setPlotName('');
    if (next) {
      const created = next.plots.find((plot) => !previousIds.has(plot.id));
      if (created) {
        setUi((prev) => ({ ...prev, selectedPlotId: created.id }));
      }
    }
  }

  async function openReview() {
    if (!project) return;
    try {
      const result = await api.getReview(project.id);
      setReviewWarnings(result.warnings);
      setUi((prev) => ({ ...prev, showReview: true }));
    } catch (err) {
      setUi((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Could not load review',
      }));
    }
  }

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current;
    if (data?.kind === 'template') {
      setActiveDragLabel('Template');
    } else if (data?.kind === 'block') {
      setActiveDragLabel('Block');
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveDragLabel(null);
    if (!project) return;
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;
    const overChapterId =
      overData?.kind === 'chapter'
        ? String(overData.chapterId)
        : overData?.kind === 'block'
          ? String(overData.chapterId)
          : String(over.id).startsWith('chapter:')
            ? String(over.id).slice('chapter:'.length)
            : null;

    if (activeData?.kind === 'template' && overChapterId) {
      await mutate((id) =>
        api.createBlock(id, overChapterId, { template_id: String(activeData.templateId) }),
      );
      return;
    }

    if (activeData?.kind === 'block' && overChapterId) {
      const blockId = String(activeData.blockId);
      const sourceChapterId = String(activeData.chapterId);
      if (sourceChapterId !== overChapterId) {
        await mutate((id) =>
          api.moveBlock(id, {
            block_id: blockId,
            target_chapter_id: overChapterId,
            source_chapter_id: sourceChapterId,
          }),
        );
        return;
      }

      // Same-chapter reorder via sortable drop target.
      if (overData?.kind === 'block') {
        const chapter = project.chapters.find((item) => item.id === sourceChapterId);
        if (!chapter) return;
        const ids = [...chapter.block_ids];
        const from = ids.indexOf(blockId);
        const to = ids.indexOf(String(overData.blockId));
        if (from < 0 || to < 0 || from === to) return;
        ids.splice(from, 1);
        ids.splice(to, 0, blockId);
        await mutate((id) => api.reorderBlocks(id, sourceChapterId, ids));
      }
    }
  }

  async function moveChapter(chapterId: string, direction: -1 | 1) {
    if (!project) return;
    const chapters = orderedChapters(project);
    const index = chapters.findIndex((chapter) => chapter.id === chapterId);
    const swapWith = index + direction;
    if (index < 0 || swapWith < 0 || swapWith >= chapters.length) return;
    const next = [...chapters];
    const temp = next[index];
    next[index] = next[swapWith];
    next[swapWith] = temp;
    await mutate((id) => api.reorderChapters(id, next.map((chapter) => chapter.id)));
  }

  const homeMasthead = (
    <Masthead display={{ default: 'stack', lg: 'inline' }}>
      <MastheadMain>
        <MastheadBrand>
          <div className="brand-lockup">
            <p className="eyebrow">Story Development Environment</p>
            <Title headingLevel="h1" size="2xl">
              ShadowSpeakerSDE
            </Title>
          </div>
        </MastheadBrand>
      </MastheadMain>
    </Masthead>
  );

  if (ui.bootstrapping) {
    return (
      <Page masthead={homeMasthead}>
        <PageSection>
          <EmptyState>
            <EmptyStateBody>Loading saved projects…</EmptyStateBody>
          </EmptyState>
        </PageSection>
      </Page>
    );
  }

  if (!project) {
    return (
      <Page masthead={homeMasthead}>
        <PageSection className="workspace-stack" isFilled={false}>
          <Content component="p">
            Design chapters, plots, and structured story blocks locally — then export
            context for future writing agents.
          </Content>
          <Card isCompact>
            <CardTitle component="h2">Saved projects</CardTitle>
            <CardBody>
              {projects.length === 0 ? (
                <EmptyState variant="sm">
                  <EmptyStateBody>
                    No saved projects yet. Create one below — it will be stored locally under{' '}
                    <code>backend/data/projects/</code> and appear here after reload.
                  </EmptyStateBody>
                </EmptyState>
              ) : (
                <Flex
                  direction={{ default: 'column' }}
                  spaceItems={{ default: 'spaceItemsSm' }}
                  aria-label="Saved projects"
                >
                  {projects.map((item) => {
                    const isLast = item.id === lastProjectId;
                    return (
                      <Flex
                        key={item.id}
                        justifyContent={{ default: 'justifyContentSpaceBetween' }}
                        alignItems={{ default: 'alignItemsCenter' }}
                        spaceItems={{ default: 'spaceItemsMd' }}
                      >
                        <FlexItem grow={{ default: 'grow' }}>
                          <Button
                            type="button"
                            variant="link"
                            isInline
                            isDisabled={ui.busy}
                            onClick={() => void openProject(item.id)}
                          >
                            {item.name}
                            {isLast ? (
                              <Label color="blue" isCompact>
                                Recent
                              </Label>
                            ) : null}
                          </Button>
                          <div className="muted project-id">{item.id}</div>
                        </FlexItem>
                        <FlexItem>
                          <Button
                            type="button"
                            variant="link"
                            isDanger
                            isInline
                            isDisabled={ui.busy}
                            aria-label={`Delete ${item.name}`}
                            onClick={() => setPendingDelete(item)}
                          >
                            Delete
                          </Button>
                        </FlexItem>
                      </Flex>
                    );
                  })}
                </Flex>
              )}
            </CardBody>
          </Card>
          <Card isCompact>
            <CardBody>
              <Form onSubmit={handleCreateProject}>
                <TextField
                  label="Project name"
                  value={projectName}
                  onChange={(_event, value) => setProjectName(value)}
                  autoFocus
                />
                <Button type="submit" variant="primary" isDisabled={ui.busy}>
                  Create story project
                </Button>
                {ui.error ? <Alert variant="danger" isInline title={ui.error} /> : null}
              </Form>
            </CardBody>
          </Card>
          {pendingDelete ? (
            <DeleteProjectDialog
              project={pendingDelete}
              busy={ui.busy}
              onCancel={() => setPendingDelete(null)}
              onConfirm={async () => {
                const ok = await deleteProject(pendingDelete.id);
                if (ok) setPendingDelete(null);
              }}
            />
          ) : null}
        </PageSection>
      </Page>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <Page
        masthead={
          <Masthead display={{ default: 'stack', lg: 'inline' }}>
            <MastheadMain>
              <MastheadBrand>
                <div className="brand-lockup">
                  <p className="eyebrow">ShadowSpeakerSDE</p>
                  <Title headingLevel="h1" size="xl">
                    {project.name}
                  </Title>
                </div>
              </MastheadBrand>
            </MastheadMain>
            <MastheadContent>
              <Toolbar>
                <ToolbarContent>
                  <ToolbarItem>
                    <Button type="button" variant="secondary" onClick={() => void closeProject()} isDisabled={ui.busy}>
                      Projects
                    </Button>
                  </ToolbarItem>
                  <ToolbarItem>
                    <Button type="button" variant="secondary" onClick={() => void openReview()} isDisabled={ui.busy}>
                      Review
                    </Button>
                  </ToolbarItem>
                  <ToolbarItem>
                    <Button type="button" variant="secondary" onClick={() => void reload()} isDisabled={ui.busy}>
                      Reload
                    </Button>
                  </ToolbarItem>
                  <ToolbarItem>
                    <ExportLink href={api.exportUrl(project.id, 'json')}>Export JSON</ExportLink>
                  </ToolbarItem>
                  <ToolbarItem>
                    <ExportLink href={api.exportUrl(project.id, 'markdown')}>Export Markdown</ExportLink>
                  </ToolbarItem>
                  <ToolbarItem>
                    <ExportLink href={api.exportUrl(project.id, 'writing-style')}>
                      Export writing style
                    </ExportLink>
                  </ToolbarItem>
                  <ToolbarItem>
                    <ExportLink href={api.exportUrl(project.id, 'agent-pack')}>Export agent pack</ExportLink>
                  </ToolbarItem>
                </ToolbarContent>
              </Toolbar>
            </MastheadContent>
          </Masthead>
        }
      >
        <PageSection className="workspace-stack" isFilled={false}>
        {ui.error ? <Alert variant="danger" isInline title={ui.error} /> : null}

        <WorkspaceCard
          title="Story controls"
          ariaLabel="Story controls"
          open={controlsPanel.open}
          onToggle={controlsPanel.toggle}
          className="controls-row"
        >
          <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsMd' }}>
          <Form onSubmit={handleAddChapter}>
            <Flex flexWrap={{ default: 'wrap' }} spaceItems={{ default: 'spaceItemsSm' }} alignItems={{ default: 'alignItemsFlexEnd' }}>
              <FlexItem grow={{ default: 'grow' }}>
                <TextField
                  label="Chapter title"
                  aria-label="Chapter title"
                  placeholder="Chapter title"
                  value={chapterTitle}
                  onChange={(_event, value) => setChapterTitle(value)}
                />
              </FlexItem>
              <FlexItem grow={{ default: 'grow' }}>
                <TextField
                  label="Chapter subtitle"
                  aria-label="Chapter subtitle"
                  placeholder="Optional subtitle"
                  value={chapterSubtitle}
                  onChange={(_event, value) => setChapterSubtitle(value)}
                />
              </FlexItem>
              <FlexItem>
                <Button type="submit" variant="primary">Add chapter</Button>
              </FlexItem>
            </Flex>
          </Form>
          <Form onSubmit={handleAddSubplot}>
            <Flex flexWrap={{ default: 'wrap' }} spaceItems={{ default: 'spaceItemsSm' }} alignItems={{ default: 'alignItemsFlexEnd' }}>
              <FlexItem grow={{ default: 'grow' }}>
                <TextField
                  label="Subplot name"
                  aria-label="Subplot name"
                  placeholder="Subplot name"
                  value={subplotName}
                  onChange={(_event, value) => setSubplotName(value)}
                />
              </FlexItem>
              <FlexItem>
                <Button type="submit" variant="primary">Add subplot across chapters</Button>
              </FlexItem>
            </Flex>
          </Form>
          <Form onSubmit={handleAddPlot}>
            <Flex flexWrap={{ default: 'wrap' }} spaceItems={{ default: 'spaceItemsSm' }} alignItems={{ default: 'alignItemsFlexEnd' }}>
              <FlexItem grow={{ default: 'grow' }}>
                <TextField
                  label="Plot name"
                  aria-label="Plot name"
                  placeholder="Plot name"
                  value={plotName}
                  onChange={(_event, value) => setPlotName(value)}
                />
              </FlexItem>
              <FlexItem>
                <Button type="submit" variant="primary">Add plot</Button>
              </FlexItem>
            </Flex>
          </Form>
          {project.plots.length > 0 ? (
            <SelectField
              label="Open plot"
              aria-label="Open plot"
              value={ui.selectedPlotId ?? ''}
              onChange={(_event, value) =>
                setUi((prev) => ({
                  ...prev,
                  selectedPlotId: value || null,
                }))
              }
            >
              <option value="">Select plot…</option>
              {project.plots.map((plot) => (
                <option key={plot.id} value={plot.id}>
                  {plot.name}
                </option>
              ))}
            </SelectField>
          ) : null}
          <SelectField
            label="Default POV"
            value={project.narrative_defaults.point_of_view}
            onChange={(_event, value) => {
              void mutate((id) =>
                api.updateDefaults(id, { point_of_view: value as NarrativePointOfView }),
              );
            }}
          >
            {POINT_OF_VIEWS.map((value) => (
              <option key={value} value={value}>
                {value.replace(/_/g, ' ')}
              </option>
            ))}
          </SelectField>
          <DeviceChecks
            className="structural-devices"
            legend="Structural devices"
            devices={STRUCTURAL_DEVICES}
            selected={project.narrative_defaults.structural_devices ?? []}
            onToggle={(value) => {
              const device = value as StructuralDevice;
              const current = project.narrative_defaults.structural_devices ?? [];
              const next = current.includes(device)
                ? current.filter((item) => item !== device)
                : [...current, device];
              void mutate((id) =>
                api.updateDefaults(id, { structural_devices: next }),
              );
            }}
            customLabel="Custom structural device"
            customAriaLabel="Custom structural device"
            customPlaceholder="Add custom and press Enter"
            customItems={project.narrative_defaults.structural_devices_custom ?? []}
            onAddCustom={(value) => {
              const current = project.narrative_defaults.structural_devices_custom ?? [];
              if (current.includes(value)) return;
              void mutate((id) =>
                api.updateDefaults(id, {
                  structural_devices_custom: [...current, value],
                }),
              );
            }}
            onRemoveCustom={(item) =>
              void mutate((id) =>
                api.updateDefaults(id, {
                  structural_devices_custom: (
                    project.narrative_defaults.structural_devices_custom ?? []
                  ).filter((entry) => entry !== item),
                }),
              )
            }
          />
          <TextField
            label="Writing style material"
            defaultValue={project.writing_style_material}
            key={`style-${project.writing_style_material}`}
            onBlur={(event) => {
              const value = event.target.value;
              if (value !== project.writing_style_material) {
                void mutate((id) =>
                  api.updateDefaults(id, { writing_style_material: value }),
                );
              }
            }}
          />
          </Flex>
        </WorkspaceCard>

        <Timeline
          project={project}
          selectedChapterId={ui.selectedChapterId}
          selectedSubplotId={ui.selectedSubplotId}
          selectedBlockId={ui.selectedBlockId}
          onSelectChapter={(chapterId) =>
            setUi((prev) => ({ ...prev, selectedChapterId: chapterId }))
          }
          onSelectSubplot={(subplotId) =>
            setUi((prev) => ({ ...prev, selectedSubplotId: subplotId }))
          }
          onSelectBlock={(blockId) =>
            setUi((prev) => ({ ...prev, selectedBlockId: blockId }))
          }
          onMoveChapter={(chapterId, direction) => void moveChapter(chapterId, direction)}
          onAddSlots={(count = 1) =>
            void mutate((id) => api.addTimelineSlots(id, count))
          }
          onRenameSlot={(slotId, name) =>
            void mutate((id) => api.patchTimelineSlot(id, slotId, { name }))
          }
          onPaintCoverage={(slotId, chapterIds) =>
            void mutate((id) => api.paintTimelineSlot(id, slotId, chapterIds))
          }
          onSetBlockChapters={(blockId, chapterIds) =>
            void mutate((id) =>
              api.setBlockChapters(id, { block_id: blockId, chapter_ids: chapterIds }),
            )
          }
        />

        {selectedBlock ? (
          <div className="selected-block-window" ref={selectedBlockWindowRef}>
            <BlockEditor
              key={selectedBlock.id}
              block={selectedBlock}
              project={project}
              linkHint={
                ui.linkSourceBlockId
                  ? ui.linkSourceBlockId === selectedBlock.id
                    ? 'Select a different block to complete the link.'
                    : 'Saving a link to the previously marked block…'
                  : null
              }
              onClose={() =>
                setUi((prev) => ({
                  ...prev,
                  selectedBlockId: null,
                  linkSourceBlockId: null,
                }))
              }
              onStartLink={() => {
                setUi((prev) => ({ ...prev, linkSourceBlockId: selectedBlock.id }));
              }}
              activeChapterId={ui.selectedChapterId}
              onSetChapters={(blockId, chapterIds) =>
                void mutate((id) =>
                  api.setBlockChapters(id, { block_id: blockId, chapter_ids: chapterIds }),
                )
              }
              onSave={(patch) => mutate((id) => api.patchBlock(id, selectedBlock.id, patch))}
              onSaveAsTemplate={() => {
                void mutate((id) => api.saveBlockAsTemplate(id, selectedBlock.id));
              }}
              onDelete={() =>
                void mutate((id) => api.deleteBlock(id, selectedBlock.id))
              }
              onSetSettingSequence={(blockId, sequence) => {
                const chapter =
                  project.chapters.find(
                    (item) =>
                      item.id === ui.selectedChapterId && item.block_ids.includes(blockId),
                  ) ?? findChapterForBlock(project, blockId);
                if (!chapter) return;
                const nextIds = reorderSettingSequence(
                  chapter,
                  project.blocks,
                  blockId,
                  sequence,
                );
                if (!nextIds || nextIds.join() === chapter.block_ids.join()) return;
                void mutate((id) => api.reorderBlocks(id, chapter.id, nextIds));
              }}
            />
          </div>
        ) : null}

        {selectedSubplot ? (
          <div className="selected-subplot-window" ref={selectedSubplotWindowRef}>
            <SubplotPanel
              key={selectedSubplot.id}
              subplot={selectedSubplot}
              characters={subplotCharacters}
              onClose={() => setUi((prev) => ({ ...prev, selectedSubplotId: null }))}
              onSave={(patch) => {
                void mutate((id) => api.patchSubplot(id, selectedSubplot.id, patch));
              }}
              onAddPhase={() => {
                void mutate((id) => api.addSubplotPhase(id, selectedSubplot.id));
              }}
            />
          </div>
        ) : null}

        <div className="main-grid">
          <ChapterWorkspace
            project={project}
            selectedChapterId={ui.selectedChapterId}
            selectedBlockId={ui.selectedBlockId}
            onSelectChapter={(chapterId) =>
              setUi((prev) => ({ ...prev, selectedChapterId: chapterId }))
            }
            onSelectBlock={(blockId) => {
              void (async () => {
                if (ui.linkSourceBlockId && ui.linkSourceBlockId !== blockId) {
                  const source = ui.linkSourceBlockId;
                  await mutate((id) =>
                    api.createLink(id, {
                      source_block_id: source,
                      target_block_id: blockId,
                    }),
                  );
                  setUi((prev) => ({
                    ...prev,
                    selectedBlockId: blockId,
                    linkSourceBlockId: null,
                  }));
                  return;
                }
                setUi((prev) => ({ ...prev, selectedBlockId: blockId }));
              })();
            }}
            onMoveChapter={(chapterId, direction) => void moveChapter(chapterId, direction)}
            onUpdateChapter={(chapterId, patch) =>
              void mutate((id) => api.patchChapter(id, chapterId, patch))
            }
            onDeleteChapter={(chapterId) =>
              void mutate((id) => api.deleteChapter(id, chapterId))
            }
            onMoveBlock={(blockId, targetChapterId, sourceChapterId) =>
              void mutate((id) =>
                api.moveBlock(id, {
                  block_id: blockId,
                  target_chapter_id: targetChapterId,
                  source_chapter_id: sourceChapterId,
                }),
              )
            }
            onSetBlockChapters={(blockId, chapterIds) =>
              void mutate((id) =>
                api.setBlockChapters(id, { block_id: blockId, chapter_ids: chapterIds }),
              )
            }
            onCloneBlock={(blockId, targetChapterId) =>
              void mutate((id) =>
                api.cloneBlock(
                  id,
                  targetChapterId === CLONE_ALL_OTHER_CHAPTERS
                    ? { block_id: blockId, all_other_chapters: true }
                    : { block_id: blockId, target_chapter_id: targetChapterId },
                ),
              )
            }
            onDeleteBlock={(blockId) => {
              void (async () => {
                await mutate((id) => api.deleteBlock(id, blockId));
                setUi((prev) => ({
                  ...prev,
                  selectedBlockId: prev.selectedBlockId === blockId ? null : prev.selectedBlockId,
                  linkSourceBlockId:
                    prev.linkSourceBlockId === blockId ? null : prev.linkSourceBlockId,
                }));
              })();
            }}
            onSetSettingSequence={(chapterId, blockId, sequence) => {
              const chapter = project.chapters.find((item) => item.id === chapterId);
              if (!chapter) return;
              const nextIds = reorderSettingSequence(
                chapter,
                project.blocks,
                blockId,
                sequence,
              );
              if (!nextIds || nextIds.join() === chapter.block_ids.join()) return;
              void mutate((id) => api.reorderBlocks(id, chapterId, nextIds));
            }}
          />

          <BlockBins
            templates={project.block_templates}
            selectedChapterId={ui.selectedChapterId}
            onAddToSelectedChapter={(templateId) => {
              if (!ui.selectedChapterId) return;
              void mutate((id) =>
                api.createBlock(id, ui.selectedChapterId!, { template_id: templateId }),
              );
            }}
          />

          {selectedPlot ? (
            <PlotPanel
              key={selectedPlot.id}
              plot={selectedPlot}
              onClose={() => setUi((prev) => ({ ...prev, selectedPlotId: null }))}
              onSave={(patch) => {
                void mutate((id) => api.patchPlot(id, selectedPlot.id, patch));
              }}
            />
          ) : null}

          {ui.showReview ? (
            <ReviewPanel
              warnings={reviewWarnings}
              onClose={() => setUi((prev) => ({ ...prev, showReview: false }))}
              onSelectChapter={(chapterId) =>
                setUi((prev) => ({
                  ...prev,
                  selectedChapterId: chapterId,
                  showReview: false,
                }))
              }
              onSelectBlock={(blockId) =>
                setUi((prev) => ({
                  ...prev,
                  selectedBlockId: blockId,
                  showReview: false,
                }))
              }
            />
          ) : null}
        </div>
        </PageSection>
      </Page>
      <DragOverlay>{activeDragLabel ? <Label color="blue">{activeDragLabel}</Label> : null}</DragOverlay>
    </DndContext>
  );
}
