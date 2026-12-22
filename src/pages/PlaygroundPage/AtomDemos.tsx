import { useRef, useState } from 'react'
import { Avatar } from '../../components/atoms/Avatar'
import { Badge } from '../../components/atoms/Badge'
import { Button } from '../../components/atoms/Button'
import { Chip } from '../../components/atoms/Chip'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '../../components/atoms/Command'
import { Dialog } from '../../components/atoms/Dialog'
import { Divider } from '../../components/atoms/Divider'
import { Icon, type IconName } from '../../components/atoms/Icon'
import { IconButton } from '../../components/atoms/IconButton'
import { Input } from '../../components/atoms/Input'
import { Link } from '../../components/atoms/Link'
import { Popover } from '../../components/atoms/Popover'
import { Sheet } from '../../components/atoms/Sheet'
import { Skeleton } from '../../components/atoms/Skeleton'
import { Spinner } from '../../components/atoms/Spinner'
import { Surface } from '../../components/atoms/Surface'
import { Switch } from '../../components/atoms/Switch'
import { Text } from '../../components/atoms/Text'
import { PlaceholderText, Readout, Variant } from './DemoParts'

const ICON_NAMES: IconName[] = [
  'clock',
  'pin',
  'users',
  'calendar',
  'chevron-left',
  'chevron-right',
  'chevron-down',
  'close',
  'user',
  'inbox',
  'search',
  'alert',
  'comment',
]

export function ButtonDemo() {
  return (
    <>
      <Variant label="variant=default">
        <Button>Default</Button>
        <Button disabled>Disabled</Button>
        <Button>
          <Icon name="calendar" />
          With icon
        </Button>
      </Variant>
      <Variant label="variant=ghost">
        <Button variant="ghost">Today</Button>
        <Button variant="ghost" disabled>
          Disabled
        </Button>
      </Variant>
    </>
  )
}

export function IconButtonDemo() {
  return (
    <>
      <Variant label="size=md variant=default">
        <IconButton label="Previous week">
          <Icon name="chevron-left" />
        </IconButton>
        <IconButton label="Next week">
          <Icon name="chevron-right" />
        </IconButton>
        <IconButton label="Close" disabled>
          <Icon name="close" />
        </IconButton>
      </Variant>
      <Variant label="size=md variant=ghost">
        <IconButton label="Search" variant="ghost">
          <Icon name="search" />
        </IconButton>
      </Variant>
      <Variant label="size=sm (28px, 44px hit area)">
        <IconButton label="Clear (default)" size="sm">
          <Icon name="close" size={14} />
        </IconButton>
        <IconButton label="Clear (ghost)" size="sm" variant="ghost">
          <Icon name="close" size={14} />
        </IconButton>
        {/* In context: the prototype's `.filter-chip` (built for real in group 6). */}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft py-[3px] pr-[3px] pl-3 text-[13px] font-semibold text-accent">
          Job #2402
          <IconButton label="Clear filter" size="sm" variant="ghost">
            <Icon name="close" size={14} />
          </IconButton>
        </span>
      </Variant>
    </>
  )
}

export function IconDemo() {
  return (
    <>
      <Variant label="all names (size 16, decorative)">
        {ICON_NAMES.map((name) => (
          <span key={name} className="inline-flex items-center gap-1.5 text-muted">
            <Icon name={name} />
            <span className="font-mono text-xs">{name}</span>
          </span>
        ))}
      </Variant>
      <Variant label="sizes 16 / 20 / 24">
        <Icon name="calendar" size={16} />
        <Icon name="calendar" size={20} />
        <Icon name="calendar" size={24} />
      </Variant>
      <Variant label='label="Warning" (role=img), colored by text color'>
        <Icon name="alert" label="Warning" className="text-absence" />
        <Icon name="clock" label="Start time" className="text-accent" />
      </Variant>
    </>
  )
}

export function TextDemo() {
  return (
    <>
      <Variant label="variant=title (default h2)">
        <Text variant="title">Wednesday, Dec 2</Text>
      </Variant>
      <Variant label="variant=body">
        <Text>Body text at 14px in the main text color.</Text>
      </Variant>
      <Variant label="variant=caption">
        <Text variant="caption">Absences</Text>
      </Variant>
      <Variant label="variant=muted">
        <Text variant="muted">Secondary text at 13px in the muted color.</Text>
      </Variant>
      <Variant label='as="span" inside a row'>
        <Text as="span" variant="title">
          Title
        </Text>
        <Text as="span" variant="muted">
          muted span
        </Text>
      </Variant>
    </>
  )
}

export function ChipDemo() {
  return (
    <>
      <Variant label="default">
        <Chip>2402</Chip>
        <Chip>2415</Chip>
        <Chip>2421</Chip>
      </Variant>
      <Variant label="highlighted">
        <Chip highlighted>2402</Chip>
      </Variant>
    </>
  )
}

export function BadgeDemo() {
  return (
    <Variant label="tone=neutral / today / absence / supervisor">
      <Badge>Labor</Badge>
      <Badge tone="today">Today</Badge>
      <Badge tone="absence">2 off</Badge>
      <Badge tone="supervisor">Supervisor</Badge>
      <Badge tone="absence">
        <Icon name="alert" size={12} />
        With icon
      </Badge>
    </Variant>
  )
}

export function SurfaceDemo() {
  return (
    <>
      <Variant label="level=1 / 2 / 3 (bordered)">
        {([1, 2, 3] as const).map((level) => (
          <Surface key={level} level={level} bordered className="p-4">
            level {level}
          </Surface>
        ))}
      </Variant>
      <Variant label="no border / dashed">
        <Surface className="p-4">level 1, no border</Surface>
        <Surface dashed className="p-4 text-faint">
          dashed
        </Surface>
      </Variant>
    </>
  )
}

export function DividerDemo() {
  return (
    <>
      <Variant label="horizontal">
        <div className="flex w-full flex-col gap-2">
          <span>Above</span>
          <Divider />
          <span>Below</span>
        </div>
      </Variant>
      <Variant label="vertical (in a flex row)">
        <div className="flex h-8 items-center gap-3">
          <span>Left</span>
          <Divider orientation="vertical" />
          <span>Right</span>
        </div>
      </Variant>
    </>
  )
}

export function InputDemo() {
  const [value, setValue] = useState('')
  return (
    <>
      <Variant label="boxed (default)">
        <div className="w-full max-w-sm">
          <Input
            aria-label="Boxed input"
            placeholder="Type something"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
      </Variant>
      <Variant label="boxed, disabled">
        <div className="w-full max-w-sm">
          <Input aria-label="Disabled input" placeholder="Disabled" disabled />
        </div>
      </Variant>
      <Variant label="bare, inside a field container with focus-within (as SearchField in group 6)">
        <label className="flex h-11 w-full max-w-sm items-center gap-2 rounded-xl border border-border bg-surface px-3 text-faint focus-within:border-accent md:h-10">
          <Icon name="search" />
          <Input bare aria-label="Bare input" placeholder="Search job or employee" />
        </label>
      </Variant>
      <Readout>value: {JSON.stringify(value)}</Readout>
    </>
  )
}

export function LinkDemo() {
  return (
    <>
      <Variant label="internal (plain <a>)">
        <Link href="#atoms-link">Internal link</Link>
      </Variant>
      <Variant label='external (target="_blank", rel="noopener noreferrer")'>
        <Link href="https://example.com" external>
          <Icon name="pin" />
          External link
        </Link>
      </Variant>
    </>
  )
}

export function SkeletonDemo() {
  return (
    <Variant label="sized via className">
      <div className="flex w-full max-w-sm flex-col gap-2">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-[68px] w-full rounded-card" />
        <Skeleton className="h-[68px] w-full rounded-card" />
      </div>
      <Skeleton className="size-[30px] rounded-full" />
    </Variant>
  )
}

export function SpinnerDemo() {
  return (
    <>
      <Variant label='default (label "Loading", size 20)'>
        <Spinner />
      </Variant>
      <Variant label='size=28, label="Loading schedule"'>
        <Spinner size={28} label="Loading schedule" className="text-accent" />
      </Variant>
    </>
  )
}

export function AvatarDemo() {
  return (
    <>
      <Variant label='name="Austin Brandt" / "Ana" / "maria del carmen lopez"'>
        <Avatar name="Austin Brandt" />
        <Avatar name="Ana" />
        <Avatar name="maria del carmen lopez" />
      </Variant>
      <Variant label="highlighted">
        <Avatar name="Austin Brandt" highlighted />
      </Variant>
      <Variant label="no name (user icon) / no name highlighted">
        <Avatar />
        <Avatar highlighted />
      </Variant>
    </>
  )
}

export function SheetDemo() {
  const [open, setOpen] = useState(false)
  const [hiddenOpen, setHiddenOpen] = useState(false)
  return (
    <>
      <Variant label="visible title + description; on close, focus returns to this button">
        <Button onClick={() => setOpen(true)}>Open sheet</Button>
        <Readout>open: {String(open)}</Readout>
      </Variant>
      <Variant label="hideTitle (content brings its own heading)">
        <Button onClick={() => setHiddenOpen(true)}>Open sheet (hidden title)</Button>
        <Readout>open: {String(hiddenOpen)}</Readout>
      </Variant>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Sheet title"
        description="Drag down, tap outside or press Escape to close."
      >
        <div className="flex flex-col gap-4 px-4 pb-4">
          <PlaceholderText paragraphs={6} />
          <Button onClick={() => setOpen(false)}>Close from content</Button>
        </div>
      </Sheet>
      <Sheet open={hiddenOpen} onOpenChange={setHiddenOpen} title="Sheet with hidden title" hideTitle>
        <div className="flex flex-col gap-4 px-4 pt-2 pb-4">
          <Text variant="title">Heading rendered by the content</Text>
          <PlaceholderText paragraphs={2} />
        </div>
      </Sheet>
    </>
  )
}

export function DialogDemo() {
  const [modalOpen, setModalOpen] = useState(false)
  const [sideOpen, setSideOpen] = useState(false)
  const [redirectOpen, setRedirectOpen] = useState(false)
  const focusTargetRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Variant label="variant=modal (centered picker); on close, focus returns to this button">
        <Button onClick={() => setModalOpen(true)}>Open modal dialog</Button>
        <Readout>open: {String(modalOpen)}</Readout>
      </Variant>
      <Variant label="variant=side (right panel); on close, focus returns to this button">
        <Button onClick={() => setSideOpen(true)}>Open side dialog</Button>
        <Readout>open: {String(sideOpen)}</Readout>
      </Variant>
      <Variant label="returnFocusRef: on close, focus goes to the target button instead">
        <Button onClick={() => setRedirectOpen(true)}>Open dialog (returnFocusRef)</Button>
        <Button variant="ghost" ref={focusTargetRef}>
          Focus target
        </Button>
        <Readout>open: {String(redirectOpen)}</Readout>
      </Variant>
      <Dialog
        variant="modal"
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Modal dialog"
        description="Escape, the overlay or the close button closes it."
      >
        <div className="flex flex-col gap-3 px-[18px] pb-[18px]">
          <Input aria-label="Example field" placeholder="Focus lands here first" />
          <PlaceholderText paragraphs={2} />
          <div className="flex justify-end">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Dialog>
      <Dialog variant="side" open={sideOpen} onOpenChange={setSideOpen} title="Side dialog">
        <div className="p-4">
          <PlaceholderText paragraphs={8} />
        </div>
      </Dialog>
      <Dialog
        variant="modal"
        open={redirectOpen}
        onOpenChange={setRedirectOpen}
        title="Dialog with returnFocusRef"
        description="Close it and the focus ring lands on “Focus target”."
        returnFocusRef={focusTargetRef}
      >
        <div className="flex justify-end px-[18px] pb-[18px]">
          <Button variant="ghost" onClick={() => setRedirectOpen(false)}>
            Done
          </Button>
        </div>
      </Dialog>
    </>
  )
}

const POPOVER_SHORT = 'Dumpster arrives at 10 AM.'
const POPOVER_LONG = Array.from(
  { length: 8 },
  (_, index) =>
    `Line ${index + 1}. Bring the long ladder and the tile saw; the client asked to keep the driveway clear until noon.`,
).join('\n')

export function PopoverDemo() {
  const [behindClicks, setBehindClicks] = useState(0)
  return (
    <>
      <Variant label="element behind (above the triggers, popovers open below them): open one, then tap here; it only closes the popover and the count stays">
        <Button onClick={() => setBehindClicks((count) => count + 1)}>Behind button</Button>
        <Readout>clicks: {behindClicks}</Readout>
      </Variant>
      <Variant label="short text">
        <Popover label="Short popover" trigger={<Button variant="ghost">Short</Button>}>
          <p className="m-0">{POPOVER_SHORT}</p>
        </Popover>
      </Variant>
      <Variant label="long text (scrolls inside, max 15rem tall)">
        <Popover label="Long popover" trigger={<Button variant="ghost">Long</Button>}>
          <p className="m-0 whitespace-pre-line">{POPOVER_LONG}</p>
        </Popover>
      </Variant>
      <Variant label="trigger at the right edge (stays 12px inside the viewport)">
        <div className="flex w-full justify-end">
          <Popover
            label="Right edge popover"
            trigger={
              <IconButton label="Open popover at the right edge" size="sm" variant="ghost" className="text-accent">
                <Icon name="comment" />
              </IconButton>
            }
          >
            <p className="m-0 whitespace-pre-line">{POPOVER_LONG}</p>
          </Popover>
        </div>
      </Variant>
    </>
  )
}

export function SwitchDemo() {
  const [allNames, setAllNames] = useState(true)
  const [other, setOther] = useState(false)
  const [toggles, setToggles] = useState(0)
  return (
    <>
      <Readout>
        "All names": {allNames ? 'on' : 'off'} | second switch: {other ? 'on' : 'off'} | toggles: {toggles}. Tab to a
        switch, then Space or Enter toggles it.
      </Readout>
      <Variant label="on (starts on), in a summary line like the day view's">
        <div className="flex w-full max-w-[313px] items-center justify-between gap-2 rounded-lg border border-dashed border-border px-2 py-1 text-[13px] font-semibold text-muted">
          <span>3 jobs</span>
          <Switch
            label="All names"
            checked={allNames}
            onCheckedChange={(checked) => {
              setAllNames(checked)
              setToggles((count) => count + 1)
            }}
          />
        </div>
      </Variant>
      <Variant label="off (starts off), on white">
        <div className="rounded-lg bg-surface px-3 py-3">
          <Switch
            label="All names"
            checked={other}
            onCheckedChange={(checked) => {
              setOther(checked)
              setToggles((count) => count + 1)
            }}
          />
        </div>
      </Variant>
    </>
  )
}

const FRUITS = ['Apple', 'Banana', 'Cherry', 'Grape', 'Mango']
const COLORS = ['Red', 'Green', 'Blue', 'Yellow']

export function CommandDemo() {
  const [selected, setSelected] = useState<string | null>(null)
  return (
    <>
      <div className="w-full max-w-sm">
        <Command label="Fruits and colors">
          <CommandInput placeholder="Type to filter, then use ↑ ↓ and Enter" />
          <CommandList>
            <CommandEmpty>No matches</CommandEmpty>
            <CommandGroup heading="Fruits">
              {FRUITS.map((fruit) => (
                <CommandItem key={fruit} value={fruit} onSelect={setSelected}>
                  {fruit}
                </CommandItem>
              ))}
              <CommandItem value="Durian" disabled onSelect={setSelected}>
                Durian
                <Badge>disabled</Badge>
              </CommandItem>
            </CommandGroup>
            <CommandGroup heading="Colors">
              {COLORS.map((color) => (
                <CommandItem key={color} value={color} onSelect={setSelected}>
                  {color}
                  <Badge>color</Badge>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </div>
      <Readout>selected: {selected ?? '(none)'}</Readout>
    </>
  )
}
