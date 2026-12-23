import { Select as SelectPrimitive } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

export interface EndfieldSelectOption {
  value: string
  label: string
  display?: ReactNode
  icon?: ReactNode
  disabled?: boolean
}

interface EndfieldSelectProps {
  id?: string
  ariaLabel?: string
  value: string
  onValueChange: (value: string) => void
  options: EndfieldSelectOption[]
  placeholder?: string
  disabled?: boolean
  mono?: boolean
  className?: string
  triggerClassName?: string
}

export function EndfieldSelect({
  id,
  ariaLabel,
  value,
  onValueChange,
  options,
  placeholder,
  disabled,
  mono,
  className = '',
  triggerClassName = '',
}: EndfieldSelectProps) {
  const selected = options.find((opt) => opt.value === value)

  return (
    <SelectPrimitive.Root
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(String(next))
      }}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={`ef-input flex w-full cursor-pointer items-center justify-between gap-2 text-left select-none disabled:cursor-not-allowed disabled:opacity-50 ${
          mono ? 'ef-mono' : ''
        } ${triggerClassName} ${className}`}
      >
        <span className='flex min-w-0 flex-1 items-center gap-2 truncate'>
          {selected?.icon}
          <span className={`truncate ${!selected && placeholder ? 'text-[var(--ef-ink-3)]' : ''}`}>
            {selected ? (selected.display ?? selected.label) : (placeholder ?? '')}
          </span>
        </span>
        <SelectPrimitive.Icon className='shrink-0 text-[var(--ef-ink-2)] transition-transform duration-150 data-[popup-open]:rotate-180'>
          <ChevronDown className='size-3.5 transition-transform duration-150' />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          sideOffset={4}
          align='start'
          alignItemWithTrigger={false}
          className='z-[140] outline-none'
        >
          <SelectPrimitive.Popup
            className={`max-h-64 min-w-[var(--anchor-width)] origin-[var(--transform-origin)] overflow-y-auto border border-[var(--ef-rule-strong)] bg-[var(--ef-panel)] p-1 text-xs text-[var(--ef-ink)] shadow-2xl outline-none transition-[opacity,transform] duration-150 ease-out data-[ending-style]:-translate-y-1 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 ${
              mono ? 'ef-mono' : ''
            }`}
          >
            <SelectPrimitive.List className='space-y-0.5'>
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                  className='flex cursor-pointer items-center justify-between gap-2 px-2.5 py-2 text-xs outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-[var(--ef-signal)] data-[highlighted]:font-bold data-[highlighted]:text-[var(--ef-on-signal)] data-[selected]:font-bold'
                >
                  <span className='flex min-w-0 items-center gap-2 truncate'>
                    {opt.icon}
                    <SelectPrimitive.ItemText className='truncate'>
                      {opt.display ?? opt.label}
                    </SelectPrimitive.ItemText>
                  </span>
                  <SelectPrimitive.ItemIndicator className='shrink-0'>
                    <Check className='size-3.5' />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
