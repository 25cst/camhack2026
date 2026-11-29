import { CodeIcon, DiagramIcon, NetworkIcon } from '../components/icons'
import type { TabSpec } from '../components/PanelHeader'

// Panel tabs shared by the problem and playground workspaces.

export const codeTab: TabSpec<'code'> = { id: 'code', label: 'Code', icon: CodeIcon, iconClass: 'text-green-s' }
export const networkTab: TabSpec<'network'> = { id: 'network', label: 'Network', icon: NetworkIcon, iconClass: 'text-blue-s' }
export const diagramTab: TabSpec<'diagram'> = { id: 'diagram', label: 'Diagram', icon: DiagramIcon, iconClass: 'text-green-s' }
