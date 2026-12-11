import { useId, useState, type ReactNode } from 'react';
import {
  Checkbox,
  FormFieldGroup,
  FormFieldGroupHeader,
  FormGroup,
  FormSelect,
  Label,
  Radio,
  TextArea,
  TextInput,
  type TextAreaProps,
  type TextInputProps,
} from '@patternfly/react-core';

export function TextField({
  label,
  fieldClassName,
  ...props
}: Omit<TextInputProps, 'label'> & { label: ReactNode; fieldClassName?: string }) {
  const id = useId();
  const ariaLabel = props['aria-label'] ?? (typeof label === 'string' ? label : undefined);
  return (
    <FormGroup className={fieldClassName} label={label} fieldId={id}>
      <TextInput {...props} id={id} aria-label={ariaLabel} />
    </FormGroup>
  );
}

/** Visible lines for story description fields, especially chapters and subplots. */
export const DESCRIPTION_ROWS = 10;

export function AreaField({
  label,
  fieldClassName,
  ...props
}: Omit<TextAreaProps, 'label'> & { label: ReactNode; fieldClassName?: string }) {
  const id = useId();
  const ariaLabel = props['aria-label'] ?? (typeof label === 'string' ? label : undefined);
  return (
    <FormGroup className={fieldClassName} label={label} fieldId={id}>
      <TextArea {...props} id={id} aria-label={ariaLabel} />
    </FormGroup>
  );
}

export function SelectField({
  label,
  fieldClassName,
  value,
  defaultValue,
  onChange,
  onClick,
  children,
  name,
  isDisabled,
  'aria-label': ariaLabelProp,
}: {
  label?: ReactNode;
  fieldClassName?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (event: React.FormEvent<HTMLSelectElement>, value: string) => void;
  onClick?: React.MouseEventHandler<HTMLSelectElement>;
  children: ReactNode;
  name?: string;
  isDisabled?: boolean;
  'aria-label'?: string;
}) {
  const id = useId();
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? '');
  const current = value !== undefined ? value : uncontrolled;
  const ariaLabel = ariaLabelProp ?? (typeof label === 'string' ? label : undefined);
  const select = (
    <FormSelect
      id={id}
      name={name}
      value={current}
      isDisabled={isDisabled}
      aria-label={ariaLabel}
      onClick={onClick}
      onChange={(event, next) => {
        if (value === undefined) setUncontrolled(next);
        onChange?.(event, next);
      }}
    >
      {children}
    </FormSelect>
  );
  if (label == null) return select;
  return (
    <FormGroup className={fieldClassName} label={label} fieldId={id}>
      {select}
    </FormGroup>
  );
}

export function CheckField({
  label,
  name,
  value,
  isChecked,
  defaultChecked,
  onChange,
  inputAriaLabel,
  isDisabled,
}: {
  label: ReactNode;
  name?: string;
  value?: string;
  isChecked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  inputAriaLabel?: string;
  isDisabled?: boolean;
}) {
  const id = useId();
  return (
    <Checkbox
      id={id}
      name={name}
      value={value}
      label={label}
      aria-label={inputAriaLabel}
      isDisabled={isDisabled}
      {...(typeof isChecked === 'boolean' ? { isChecked } : {})}
      {...(typeof defaultChecked === 'boolean' ? { defaultChecked } : {})}
      {...(onChange ? { onChange: (_event: React.FormEvent<HTMLInputElement>, checked: boolean) => onChange(checked) } : {})}
    />
  );
}

export function RadioChoice({
  name,
  label,
  isChecked,
  onChange,
}: {
  name: string;
  label: string;
  isChecked: boolean;
  onChange: () => void;
}) {
  const id = useId();
  return (
    <Radio id={id} name={name} label={label} isChecked={isChecked} onChange={() => onChange()} />
  );
}

export function RemovableLabels({
  items,
  onRemove,
}: {
  items: string[];
  onRemove: (item: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="chip-list">
      {items.map((item) => (
        <Label
          key={item}
          color="blue"
          isCompact
          onClose={() => onRemove(item)}
          closeBtnAriaLabel={`Remove ${item}`}
        >
          {item}
        </Label>
      ))}
    </div>
  );
}

export function DeviceChecks({
  legend,
  devices,
  selected,
  onToggle,
  customLabel,
  customAriaLabel,
  customPlaceholder,
  customItems,
  onAddCustom,
  onRemoveCustom,
  className,
  onClick,
}: {
  legend: string;
  devices: { value: string; label: string }[];
  selected: readonly string[];
  onToggle: (value: string) => void;
  customLabel: string;
  customAriaLabel: string;
  customPlaceholder: string;
  customItems: readonly string[];
  onAddCustom: (value: string) => void;
  onRemoveCustom: (value: string) => void;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
}) {
  const titleId = useId();
  return (
    <FormFieldGroup
      className={className}
      onClick={onClick}
      header={
        <FormFieldGroupHeader titleText={{ text: legend, id: titleId }} />
      }
    >
      {devices.map((device) => (
        <CheckField
          key={device.value}
          label={device.label}
          isChecked={selected.includes(device.value)}
          onChange={() => onToggle(device.value)}
        />
      ))}
      <TextField
        label={customLabel}
        aria-label={customAriaLabel}
        placeholder={customPlaceholder}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          const value = event.currentTarget.value.trim();
          if (!value) return;
          onAddCustom(value);
          event.currentTarget.value = '';
        }}
      />
      <RemovableLabels items={[...customItems]} onRemove={onRemoveCustom} />
    </FormFieldGroup>
  );
}
