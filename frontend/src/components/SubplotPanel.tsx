import { useRef } from 'react';
import { Button, Flex, Form } from '@patternfly/react-core';
import type { Subplot } from '../types';
import { PLOT_ARCHETYPES, plotArchetypeOptionLabel } from '../plotArchetypes';
import { usePanelAutosave } from '../hooks/usePanelAutosave';
import { useCollapsiblePanel, WorkspaceCard } from './CollapsiblePanel';
import { AreaField, CheckField, DESCRIPTION_ROWS, SelectField, TextField } from './pfFields';

const MAX_PHASES = 10;

export type SubplotPatch = {
  name?: string;
  description?: string;
  phases?: { id: string; description: string }[];
  plot_archetype?: string;
  delta?: string;
  inciting_incident?: string;
  macguffin?: string;
  plot_twist?: string;
  deus_ex_machina?: string;
  character_ids?: string[];
  setup?: string;
  rising_tension?: string;
  turning_point?: string;
  resolution?: string;
};

export interface SubplotCharacterOption {
  id: string;
  title: string;
}

interface SubplotPanelProps {
  subplot: Subplot;
  characters?: SubplotCharacterOption[];
  onClose: () => void;
  onSave: (patch: SubplotPatch) => void;
  onAddPhase: () => void;
}

function sameIds(left: string[], right: string[]) {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

function collectSubplotPatch(
  form: HTMLFormElement,
  subplot: Subplot,
): SubplotPatch | null {
  const data = new FormData(form);
  const get = (name: string) => String(data.get(name) ?? '');
  const patch: SubplotPatch = {};

  const name = get('name').trim();
  if (name && name !== subplot.name) patch.name = name;

  const description = get('description');
  if (description !== subplot.description) patch.description = description;

  const plotArchetype = get('plot_archetype');
  if (plotArchetype !== (subplot.plot_archetype ?? '')) {
    patch.plot_archetype = plotArchetype;
  }

  const delta = get('delta');
  if (delta !== (subplot.delta ?? '')) patch.delta = delta;

  const inciting = get('inciting_incident');
  if (inciting !== (subplot.inciting_incident ?? '')) {
    patch.inciting_incident = inciting;
  }

  const macguffin = get('macguffin');
  if (macguffin !== (subplot.macguffin ?? '')) patch.macguffin = macguffin;

  const plotTwist = get('plot_twist');
  if (plotTwist !== (subplot.plot_twist ?? '')) patch.plot_twist = plotTwist;

  const deus = get('deus_ex_machina');
  if (deus !== (subplot.deus_ex_machina ?? '')) patch.deus_ex_machina = deus;

  const characterIds = data.getAll('character_ids').map(String);
  if (!sameIds(characterIds, subplot.character_ids ?? [])) {
    patch.character_ids = characterIds;
  }

  const setup = get('setup');
  if (setup !== (subplot.setup ?? '')) patch.setup = setup;

  const rising = get('rising_tension');
  if (rising !== (subplot.rising_tension ?? '')) patch.rising_tension = rising;

  const turning = get('turning_point');
  if (turning !== (subplot.turning_point ?? '')) patch.turning_point = turning;

  const resolution = get('resolution');
  if (resolution !== (subplot.resolution ?? '')) patch.resolution = resolution;

  const phases: { id: string; description: string }[] = [];
  for (const phase of subplot.phases ?? []) {
    const next = get(`phase_${phase.id}`);
    if (next !== phase.description) {
      phases.push({ id: phase.id, description: next });
    }
  }
  if (phases.length > 0) patch.phases = phases;

  return Object.keys(patch).length > 0 ? patch : null;
}

export function SubplotPanel({
  subplot,
  characters = [],
  onClose,
  onSave,
  onAddPhase,
}: SubplotPanelProps) {
  const phases = subplot.phases ?? [];
  const atCap = phases.length >= MAX_PHASES;
  const { open, toggle } = useCollapsiblePanel(true);
  const formRef = useRef<HTMLFormElement>(null);
  const subplotRef = useRef(subplot);
  subplotRef.current = subplot;
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const { markDirty, flushIfDirty } = usePanelAutosave(() => {
    const form = formRef.current;
    if (!form) return;
    const patch = collectSubplotPatch(form, subplotRef.current);
    if (patch) onSaveRef.current(patch);
  });

  function handleClose() {
    flushIfDirty();
    onClose();
  }

  return (
    <WorkspaceCard
      title={subplot.name ? `Subplot: ${subplot.name}` : 'Subplot'}
      ariaLabel="Subplot editor"
      open={open}
      onToggle={toggle}
      className="subplot-panel"
      component="aside"
      mountBody
      showActionsWhenCollapsed
      actions={
        <Button type="button" variant="link" isInline onClick={handleClose}>
          Close
        </Button>
      }
    >
      <Form
        ref={formRef}
        className="stack"
        onInput={markDirty}
        onChange={markDirty}
        onSubmit={(event) => event.preventDefault()}
      >
        <TextField
          label="Name"
          name="name"
          aria-label="Subplot name"
          key={`name-${subplot.id}`}
          defaultValue={subplot.name}
          onBlur={(event) => {
            const value = event.target.value.trim();
            if (value && value !== subplot.name) {
              onSave({ name: value });
            }
          }}
        />
        <fieldset
          className="multi-select"
          onChange={(event) => {
            const target = event.target;
            if (!(target instanceof HTMLInputElement) || target.name !== 'character_ids') return;
            const current = subplot.character_ids ?? [];
            const ids = target.checked
              ? current.includes(target.value)
                ? current
                : [...current, target.value]
              : current.filter((id) => id !== target.value);
            if (!sameIds(ids, current)) onSave({ character_ids: ids });
          }}
        >
          <legend>Characters</legend>
          {characters.length === 0 ? (
            <p className="muted">Add a Character block to choose who takes part in this subplot.</p>
          ) : (
            characters.map((character) => (
              <CheckField
                key={`${subplot.id}-${character.id}`}
                label={character.title || character.id}
                name="character_ids"
                value={character.id}
                defaultChecked={(subplot.character_ids ?? []).includes(character.id)}
              />
            ))
          )}
        </fieldset>
        <AreaField
          label="Setup"
          name="setup"
          aria-label="Setup"
          key={`setup-${subplot.id}`}
          defaultValue={subplot.setup ?? ''}
          rows={3}
          onBlur={(event) => {
            if (event.target.value !== (subplot.setup ?? '')) {
              onSave({ setup: event.target.value });
            }
          }}
        />
        <AreaField
          label="Rising tension / complications"
          name="rising_tension"
          aria-label="Rising tension / complications"
          key={`rising-${subplot.id}`}
          defaultValue={subplot.rising_tension ?? ''}
          rows={3}
          onBlur={(event) => {
            if (event.target.value !== (subplot.rising_tension ?? '')) {
              onSave({ rising_tension: event.target.value });
            }
          }}
        />
        <AreaField
          label="Turning point or climax"
          name="turning_point"
          aria-label="Turning point or climax"
          key={`turning-${subplot.id}`}
          defaultValue={subplot.turning_point ?? ''}
          rows={3}
          onBlur={(event) => {
            if (event.target.value !== (subplot.turning_point ?? '')) {
              onSave({ turning_point: event.target.value });
            }
          }}
        />
        <AreaField
          label="Resolution"
          name="resolution"
          aria-label="Resolution"
          key={`resolution-${subplot.id}`}
          defaultValue={subplot.resolution ?? ''}
          rows={3}
          placeholder="How this connects back to the main story"
          onBlur={(event) => {
            if (event.target.value !== (subplot.resolution ?? '')) {
              onSave({ resolution: event.target.value });
            }
          }}
        />
        <p className="muted">The resolution connects this subplot back to the main story.</p>
        <AreaField
          label="Description"
          name="description"
          aria-label="Subplot description"
          fieldClassName="description-field"
          key={`desc-${subplot.id}`}
          defaultValue={subplot.description}
          rows={DESCRIPTION_ROWS}
          onBlur={(event) => {
            if (event.target.value !== subplot.description) {
              onSave({ description: event.target.value });
            }
          }}
        />

        <div className="subplot-archetype-row">
          <SelectField
            label="Plot archetype"
            name="plot_archetype"
            aria-label="Plot archetype"
            key={`arch-${subplot.id}`}
            defaultValue={subplot.plot_archetype ?? ''}
            onChange={(_event, value) => {
              if (value !== (subplot.plot_archetype ?? '')) {
                onSave({ plot_archetype: value });
              }
            }}
          >
            <option value="">Select an archetype…</option>
            {PLOT_ARCHETYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {plotArchetypeOptionLabel(item)}
              </option>
            ))}
          </SelectField>
          <AreaField
            label="Delta"
            name="delta"
            aria-label="Delta"
            key={`delta-${subplot.id}`}
            defaultValue={subplot.delta ?? ''}
            rows={3}
            placeholder="How this plot diverges from the template…"
            onBlur={(event) => {
              if (event.target.value !== (subplot.delta ?? '')) {
                onSave({ delta: event.target.value });
              }
            }}
          />
        </div>

        <AreaField
          label="Inciting Incident"
          name="inciting_incident"
          aria-label="Inciting Incident"
          key={`ii-${subplot.id}`}
          defaultValue={subplot.inciting_incident ?? ''}
          rows={2}
          onBlur={(event) => {
            if (event.target.value !== (subplot.inciting_incident ?? '')) {
              onSave({ inciting_incident: event.target.value });
            }
          }}
        />
        <AreaField
          label="MacGuffin"
          name="macguffin"
          aria-label="MacGuffin"
          key={`mac-${subplot.id}`}
          defaultValue={subplot.macguffin ?? ''}
          rows={2}
          onBlur={(event) => {
            if (event.target.value !== (subplot.macguffin ?? '')) {
              onSave({ macguffin: event.target.value });
            }
          }}
        />
        <AreaField
          label="Plot Twist (Peripeteia)"
          name="plot_twist"
          aria-label="Plot Twist (Peripeteia)"
          key={`twist-${subplot.id}`}
          defaultValue={subplot.plot_twist ?? ''}
          rows={2}
          onBlur={(event) => {
            if (event.target.value !== (subplot.plot_twist ?? '')) {
              onSave({ plot_twist: event.target.value });
            }
          }}
        />
        <AreaField
          label="Deus ex Machina"
          name="deus_ex_machina"
          aria-label="Deus ex Machina"
          key={`deus-${subplot.id}`}
          defaultValue={subplot.deus_ex_machina ?? ''}
          rows={2}
          onBlur={(event) => {
            if (event.target.value !== (subplot.deus_ex_machina ?? '')) {
              onSave({ deus_ex_machina: event.target.value });
            }
          }}
        />

        <div className="subplot-phases">
          <Flex justifyContent={{ default: 'justifyContentSpaceBetween' }}>
            <h3>Phases</h3>
            <span className="muted">
              {phases.length} / {MAX_PHASES}
            </span>
          </Flex>
          {phases.map((phase, index) => (
            <TextField
              key={phase.id}
              label={`Phase ${index + 1}`}
              name={`phase_${phase.id}`}
              aria-label={`Phase ${index + 1} description`}
              defaultValue={phase.description}
              placeholder="Short description…"
              onBlur={(event) => {
                if (event.target.value !== phase.description) {
                  onSave({
                    phases: [{ id: phase.id, description: event.target.value }],
                  });
                }
              }}
            />
          ))}
          <Button type="button" variant="secondary" isDisabled={atCap} onClick={onAddPhase} aria-label="Add phase">
            + Add phase
          </Button>
        </div>
      </Form>
    </WorkspaceCard>
  );
}
