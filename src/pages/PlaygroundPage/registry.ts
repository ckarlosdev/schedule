/*
 * The playground's table of contents: one entry per Atomic Design level, one demo per component.
 * Each later group adds its level here (Molecules, Organisms, Layouts) with demos in its own
 * `<Level>Demos.tsx` file. Kept in a .ts file so the demo files export only components (fast refresh).
 */
import {
  AvatarDemo,
  BadgeDemo,
  ButtonDemo,
  ChipDemo,
  CommandDemo,
  DialogDemo,
  DividerDemo,
  IconButtonDemo,
  IconDemo,
  InputDemo,
  LinkDemo,
  PopoverDemo,
  SheetDemo,
  SkeletonDemo,
  SpinnerDemo,
  SurfaceDemo,
  SwitchDemo,
  TextDemo,
} from './AtomDemos'
import { AppShellDemo, DrillDownLayoutDemo, SplitPanelLayoutDemo } from './LayoutDemos'
import {
  AbsenceItemDemo,
  CommentIndicatorDemo,
  CrewMemberDemo,
  CrewSummaryDemo,
  DateLabelDemo,
  DayNavigatorDemo,
  DayTileDemo,
  EmptyStateDemo,
  ErrorStateDemo,
  FilterChipDemo,
  InfoRowDemo,
  MapLinkDemo,
  SearchFieldDemo,
  SegmentedControlDemo,
  WeekNavigatorDemo,
} from './MoleculeDemos'
import {
  AbsenceListDemo,
  AppHeaderDemo,
  DayAgendaDemo,
  DayColumnDemo,
  DayPickerDemo,
  DayRowDemo,
  EmployeePickerDemo,
  IdentityMenuDemo,
  JobCardDemo,
  JobDetailDemo,
  ScheduleSearchDemo,
  WeekGridDemo,
  WeekListDemo,
} from './OrganismDemos'
import type { DemoLevel } from './types'

const atoms: DemoLevel = {
  id: 'atoms',
  title: 'Atoms',
  demos: [
    { id: 'button', title: 'Button', note: 'Prototype .btn / .btn-ghost', Component: ButtonDemo },
    {
      id: 'icon-button',
      title: 'IconButton',
      note: 'Prototype .icon-btn and .filter-chip .icon-btn',
      Component: IconButtonDemo,
    },
    { id: 'icon', title: 'Icon', note: 'Prototype ICON map + search + alert', Component: IconDemo },
    { id: 'text', title: 'Text', Component: TextDemo },
    { id: 'chip', title: 'Chip', note: 'Prototype .chip / .chip.is-me', Component: ChipDemo },
    { id: 'badge', title: 'Badge', note: 'Prototype .badge*', Component: BadgeDemo },
    { id: 'surface', title: 'Surface', Component: SurfaceDemo },
    { id: 'divider', title: 'Divider', Component: DividerDemo },
    { id: 'input', title: 'Input', note: 'Prototype .input / .search-field', Component: InputDemo },
    { id: 'link', title: 'Link', note: 'Prototype .link', Component: LinkDemo },
    { id: 'skeleton', title: 'Skeleton', Component: SkeletonDemo },
    { id: 'spinner', title: 'Spinner', Component: SpinnerDemo },
    { id: 'avatar', title: 'Avatar', note: 'Prototype .avatar / .avatar.is-me', Component: AvatarDemo },
    {
      id: 'sheet',
      title: 'Sheet',
      note: 'Prototype .detail below 768px (Vaul). Best checked in phone emulation.',
      Component: SheetDemo,
    },
    {
      id: 'dialog',
      title: 'Dialog',
      note: 'Prototype .picker (modal) and .detail from 768px (side)',
      Component: DialogDemo,
    },
    { id: 'command', title: 'Command', note: 'Prototype .suggest / .sg-*', Component: CommandDemo },
    {
      id: 'popover',
      title: 'Popover',
      note: 'No prototype rule (Radix Popover, modal). Check at 375px: stays on screen, long text scrolls, outside tap and Escape close it.',
      Component: PopoverDemo,
    },
    {
      id: 'switch',
      title: 'Switch',
      note: 'No prototype rule ("All names" on the phone day view). Check at 375px: both states read clearly, Space and Enter toggle it.',
      Component: SwitchDemo,
    },
  ],
}

const molecules: DemoLevel = {
  id: 'molecules',
  title: 'Molecules',
  demos: [
    {
      id: 'date-label',
      title: 'DateLabel',
      note: 'Prototype .date-label / .date-label.row / .is-today',
      Component: DateLabelDemo,
    },
    { id: 'info-row', title: 'InfoRow', note: 'Prototype .info-row / .info-row.lg', Component: InfoRowDemo },
    {
      id: 'empty-state',
      title: 'EmptyState',
      note: 'Prototype .empty-state / .empty-inline',
      Component: EmptyStateDemo,
    },
    {
      id: 'error-state',
      title: 'ErrorState',
      note: 'No prototype rule: .empty-state style with the absence color',
      Component: ErrorStateDemo,
    },
    {
      id: 'week-navigator',
      title: 'WeekNavigator',
      note: 'Prototype .week-nav',
      Component: WeekNavigatorDemo,
    },
    {
      id: 'day-navigator',
      title: 'DayNavigator',
      note: 'Header row of the phone day view (no prototype rule). Check at 320px and 375px.',
      Component: DayNavigatorDemo,
    },
    {
      id: 'day-tile',
      title: 'DayTile',
      note: 'One date in the day picker (no prototype rule). Check at 320px and 375px: label and date read clearly, today in teal.',
      Component: DayTileDemo,
    },
    {
      id: 'segmented-control',
      title: 'SegmentedControl',
      note: 'Prototype .seg (38px buttons on phones, 34px from 768px)',
      Component: SegmentedControlDemo,
    },
    { id: 'search-field', title: 'SearchField', note: 'Prototype .search-field', Component: SearchFieldDemo },
    { id: 'filter-chip', title: 'FilterChip', note: 'Prototype .filter-chip', Component: FilterChipDemo },
    {
      id: 'crew-member',
      title: 'CrewMember',
      note: 'Prototype .crew-member (detail) / .crew-list li (compact); row has no prototype rule (expanded JobCard). Check row at 375px: long name and title share one line.',
      Component: CrewMemberDemo,
    },
    {
      id: 'crew-summary',
      title: 'CrewSummary',
      note: 'Prototype .crew-sum / .no-crew',
      Component: CrewSummaryDemo,
    },
    {
      id: 'absence-item',
      title: 'AbsenceItem',
      note: 'Prototype .absence / .absence.compact / .absence.is-me',
      Component: AbsenceItemDemo,
    },
    { id: 'map-link', title: 'MapLink', note: 'Prototype .info-row.lg.map-link', Component: MapLinkDemo },
    {
      id: 'comment-indicator',
      title: 'CommentIndicator',
      note: 'No prototype rule. Pulses; with "prefers-reduced-motion: reduce" emulated it stays red and still.',
      Component: CommentIndicatorDemo,
    },
  ],
}

const organisms: DemoLevel = {
  id: 'organisms',
  title: 'Organisms',
  demos: [
    {
      id: 'job-card',
      title: 'JobCard',
      note: 'Prototype .job-card / .job-card.full / .selected / .is-unknown',
      Component: JobCardDemo,
    },
    {
      id: 'absence-list',
      title: 'AbsenceList',
      note: 'Prototype .section-title + .abs-list / .col-abs',
      Component: AbsenceListDemo,
    },
    {
      id: 'job-detail',
      title: 'JobDetail',
      note: 'Prototype .detail-head / .detail-body (content of the Sheet or side Dialog)',
      Component: JobDetailDemo,
    },
    {
      id: 'day-row',
      title: 'DayRow',
      note: 'Prototype .day-row / .day-row.is-today. Check at 360px.',
      Component: DayRowDemo,
    },
    {
      id: 'week-list',
      title: 'WeekList',
      note: 'Prototype .week-list. Swipe left/right (touch only) changes the week.',
      Component: WeekListDemo,
    },
    {
      id: 'day-agenda',
      title: 'DayAgenda',
      note: 'Prototype .agenda / .agenda-head / .cards. Swipe left/right (touch only) changes the day.',
      Component: DayAgendaDemo,
    },
    {
      id: 'day-column',
      title: 'DayColumn',
      note: 'Prototype .day-col / .is-today / .col-head / .col-body / .col-abs',
      Component: DayColumnDemo,
    },
    {
      id: 'week-grid',
      title: 'WeekGrid',
      note: 'Prototype .week-grid. Check at 768px and 1280px.',
      Component: WeekGridDemo,
    },
    {
      id: 'schedule-search',
      title: 'ScheduleSearch',
      note: 'Prototype .search / .suggest / .sg-*. Fixture catalogs.',
      Component: ScheduleSearchDemo,
    },
    {
      id: 'employee-picker',
      title: 'EmployeePicker',
      note: 'Prototype .picker / .picker-head / .picker-list / .picker-foot. Fixture catalog.',
      Component: EmployeePickerDemo,
    },
    {
      id: 'day-picker',
      title: 'DayPicker',
      note:
        'No prototype rule. Check at 320px and 375px with touch emulation: three tiles, only the center one sharp (the effect follows a swipe), arrows move one date and disable at Nov 23 / Jan 18, a tap on a side tile selects it, Today recenters, Tab centers each tile. Emulate reduced motion: changes are instant.',
      Component: DayPickerDemo,
    },
    {
      id: 'identity-menu',
      title: 'IdentityMenu',
      note: 'Prototype .identity, plus a disclosure panel with Change / Clear',
      Component: IdentityMenuDemo,
    },
    {
      id: 'app-header',
      title: 'AppHeader',
      note:
        'Prototype .app-header layout with the HM Brandt logo. Check at 360px, 768px and 1280px; with "Day open" (phones only in the app), at 320px and 375px.',
      Component: AppHeaderDemo,
    },
  ],
}

const layouts: DemoLevel = {
  id: 'layouts',
  title: 'Layouts',
  demos: [
    {
      id: 'app-shell',
      title: 'AppShell',
      note: 'Prototype .app / .app-header (sticky) / .main. Check sticky header at 360px in device emulation.',
      Component: AppShellDemo,
    },
    {
      id: 'drill-down-layout',
      title: 'DrillDownLayout',
      note: 'Prototype .drill + .backdrop + .detail below 768px (Sheet). Check at 360px: drag down, Close, overlay and Escape close it.',
      Component: DrillDownLayoutDemo,
    },
    {
      id: 'split-panel-layout',
      title: 'SplitPanelLayout',
      note: 'Prototype .drill + .backdrop + .detail from 768px (side Dialog). Check at 1280px: Escape, Close and overlay close it.',
      Component: SplitPanelLayoutDemo,
    },
  ],
}

export const LEVELS: DemoLevel[] = [atoms, molecules, organisms, layouts]
