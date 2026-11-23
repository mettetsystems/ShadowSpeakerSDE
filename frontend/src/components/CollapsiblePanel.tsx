import { useState, type ReactNode } from 'react';
import { Button, Card, CardBody, CardHeader, CardTitle } from '@patternfly/react-core';

export function useCollapsiblePanel(defaultOpen: boolean) {
  const [open, setOpen] = useState(defaultOpen);
  return {
    open,
    setOpen,
    toggle: () => setOpen((current) => !current),
  };
}

interface CollapsiblePanelHeaderProps {
  title: string;
  open: boolean;
  onToggle: () => void;
  /** Extra actions shown while expanded (and optionally while collapsed). */
  actions?: ReactNode;
  showActionsWhenCollapsed?: boolean;
}

export function CollapsiblePanelHeader({
  title,
  open,
  onToggle,
  actions,
  showActionsWhenCollapsed = false,
}: CollapsiblePanelHeaderProps) {
  const label = open ? `Collapse ${title}` : `Expand ${title}`;
  return (
    <CardHeader
      actions={{
        hasNoOffset: true,
        actions: (
          <>
            {open || showActionsWhenCollapsed ? actions : null}
            <Button
              type="button"
              variant="link"
              isInline
              aria-expanded={open}
              aria-label={label}
              onClick={onToggle}
            >
              {open ? 'Collapse' : 'Expand'}
            </Button>
          </>
        ),
      }}
    >
      <CardTitle component="h2">{title}</CardTitle>
    </CardHeader>
  );
}

interface WorkspaceCardProps {
  title: string;
  ariaLabel: string;
  open: boolean;
  onToggle: () => void;
  actions?: ReactNode;
  showActionsWhenCollapsed?: boolean;
  component?: 'section' | 'aside' | 'article';
  className?: string;
  /** Keep children mounted while collapsed so in-progress form values survive. */
  mountBody?: boolean;
  children: ReactNode;
}

export function WorkspaceCard({
  title,
  ariaLabel,
  open,
  onToggle,
  actions,
  showActionsWhenCollapsed = false,
  component = 'section',
  className,
  mountBody = false,
  children,
}: WorkspaceCardProps) {
  const showBody = open || mountBody;
  return (
    <Card component={component} isCompact aria-label={ariaLabel} className={className}>
      <CollapsiblePanelHeader
        title={title}
        open={open}
        onToggle={onToggle}
        actions={actions}
        showActionsWhenCollapsed={showActionsWhenCollapsed}
      />
      {showBody ? <CardBody hidden={!open}>{children}</CardBody> : null}
    </Card>
  );
}

interface CollapsiblePanelProps {
  title: string;
  className: string;
  ariaLabel: string;
  defaultOpen?: boolean;
  as?: 'section' | 'aside';
  headerActions?: ReactNode;
  showActionsWhenCollapsed?: boolean;
  children: ReactNode;
}

/** Shell for always-present workspace panels with collapse/expand chrome. */
export function CollapsiblePanel({
  title,
  className,
  ariaLabel,
  defaultOpen = false,
  as = 'section',
  headerActions,
  showActionsWhenCollapsed = false,
  children,
}: CollapsiblePanelProps) {
  const { open, toggle } = useCollapsiblePanel(defaultOpen);
  return (
    <WorkspaceCard
      title={title}
      ariaLabel={ariaLabel}
      open={open}
      onToggle={toggle}
      actions={headerActions}
      showActionsWhenCollapsed={showActionsWhenCollapsed}
      component={as}
      className={`${className}${open ? '' : ' panel-collapsed'}`}
    >
      {children}
    </WorkspaceCard>
  );
}
