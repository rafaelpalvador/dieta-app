import { BarChart3, Camera, Home, MessageCircle, Settings } from 'lucide-react'
import type { NavTab } from '../types/diet'

interface BottomNavProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
  onOpenCamera: () => void
}

export function BottomNav({ activeTab, onSelectTab, onOpenCamera }: BottomNavProps) {
  return (
    <div className="bottom-nav-wrap">
      <nav className="bottom-nav" aria-label="Navegação principal">
        <button
          type="button"
          id="nav-hoje"
          className={`nav-item ${activeTab === 'hoje' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('hoje')}
          aria-current={activeTab === 'hoje' ? 'page' : undefined}
        >
          <Home size={20} />
          <span>Hoje</span>
        </button>

        <button
          type="button"
          id="nav-semana"
          className={`nav-item ${activeTab === 'semana' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('semana')}
          aria-current={activeTab === 'semana' ? 'page' : undefined}
        >
          <BarChart3 size={20} />
          <span>Semana</span>
        </button>

        <div className="camera-fab-slot">
          <button
            type="button"
            id="nav-camera-fab"
            className="camera-fab"
            onClick={onOpenCamera}
            aria-label="Fotografar prato"
          >
            <Camera size={25} />
          </button>
        </div>

        <button
          type="button"
          id="nav-assistente"
          className={`nav-item ${activeTab === 'assistente' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('assistente')}
          aria-current={activeTab === 'assistente' ? 'page' : undefined}
        >
          <MessageCircle size={20} />
          <span>Assistente</span>
        </button>

        <button
          type="button"
          id="nav-ajustes"
          className={`nav-item ${activeTab === 'ajustes' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('ajustes')}
          aria-current={activeTab === 'ajustes' ? 'page' : undefined}
        >
          <Settings size={20} />
          <span>Ajustes</span>
        </button>
      </nav>
    </div>
  )
}
