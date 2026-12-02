import * as RadixTabs from '@radix-ui/react-tabs'
import { cn } from '../../lib/utils'

/**
 * tabs: Array<{ value, label, icon?, badge?, disabled? }>
 * size: 'md' (default) | 'lg' (taller triggers, used on Analytics)
 *
 * <Tabs tabs={[...]} defaultValue="tab1">
 *   <TabsContent value="tab1">…</TabsContent>
 * </Tabs>
 */
export function Tabs({
  tabs = [],
  defaultValue,
  value,
  onValueChange,
  size = 'md',
  className,
  children,
  ...rest
}) {
  return (
    <RadixTabs.Root
      defaultValue={defaultValue ?? tabs[0]?.value}
      value={value}
      onValueChange={onValueChange}
      {...rest}
    >
      <RadixTabs.List
        className={cn(
          'flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-border-default bg-white p-1 shadow-card scrollbar-hide',
          className
        )}
        aria-label="Tabs"
      >
        {tabs.map((tab) => (
          <RadixTabs.Trigger
            key={tab.value}
            value={tab.value}
            disabled={tab.disabled}
            className={cn(
              'group flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg',
              size === 'lg' ? 'px-5 py-2.5 text-sm font-semibold' : 'px-4 py-1.5 text-sm font-medium',
              'transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500',
              'data-[state=active]:bg-primary-600 data-[state=active]:text-white data-[state=active]:shadow-sm',
              'data-[state=inactive]:text-text-secondary',
              'data-[state=inactive]:hover:bg-slate-50 data-[state=inactive]:hover:text-text-primary',
              'disabled:cursor-not-allowed disabled:opacity-40',
              size === 'lg' && 'data-[state=inactive]:text-text-primary'
            )}
          >
            {tab.icon && <tab.icon size={16} aria-hidden="true" className="shrink-0" />}
            {tab.label}
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5',
                  'text-[11px] font-semibold',
                  'bg-gray-100 text-gray-600',
                  'group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white'
                )}
              >
                {tab.badge}
              </span>
            )}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {children}
    </RadixTabs.Root>
  )
}

export const TabsContent = RadixTabs.Content
