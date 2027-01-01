import {
  BarChart3,
  ClipboardCheck,
  Home,
  PlayCircle,
  Search,
} from 'lucide-react';
import { PageId } from '../types';

interface BottomNavProps {
  activePage: PageId;
  onNavigate: (page: PageId, sectionId?: string) => void;
}

const BOTTOM_NAV_ITEMS: {
  id: PageId;
  label: string;
  Icon: typeof Home;
}[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'learning', label: 'Materi', Icon: PlayCircle },
  { id: 'exploration', label: 'Lab', Icon: BarChart3 },
  { id: 'mission', label: 'Misi', Icon: Search },
  { id: 'quiz', label: 'Kuis', Icon: ClipboardCheck },
];

export function BottomNav({ activePage, onNavigate }: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi bawah"
      className="no-print fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#C2D6EA]"
    >
      <div className="max-w-md mx-auto px-2 py-1.5 grid grid-cols-5 gap-1">
        {BOTTOM_NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center py-1 rounded-[8px] transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#D4E7FA] text-[#1B5E9A]'
                  : 'text-[#455870] hover:bg-[#EAF3FC] hover:text-[#132338]'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="text-[12px] leading-[16px] tracking-[0.25px] font-semibold mt-0.5">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
