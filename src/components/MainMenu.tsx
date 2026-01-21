import { useState, useEffect, useCallback } from 'react';
import './MainMenu.css';

interface MainMenuProps {
  onNewGame: () => void;
  onContinue: () => void;
  hasSave: boolean;
}

export default function MainMenu({ onNewGame, onContinue, hasSave }: MainMenuProps) {
  const [selectedOption, setSelectedOption] = useState(0);
  const options = [
    { id: 'new', label: 'NUEVA PARTIDA', enabled: true },
    { id: 'continue', label: 'CONTINUAR', enabled: hasSave }
  ];

  const handleKeyPress = useCallback((e: KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      setSelectedOption((prev) => (prev > 0 ? prev - 1 : options.length - 1));
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      setSelectedOption((prev) => (prev < options.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'Enter' || e.key === ' ') {
      const option = options[selectedOption];
      if (option.enabled) {
        if (option.id === 'new') {
          onNewGame();
        } else if (option.id === 'continue') {
          onContinue();
        }
      }
    }
  }, [selectedOption, options, onNewGame, onContinue]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyPress);
    return () => {
      window.removeEventListener('keydown', handleKeyPress);
    };
  }, [handleKeyPress]);

  return (
    <div className="main-menu">
      <div className="menu-container">
        <div className="menu-logo">
          <div className="pokemon-text-menu">POKéMON</div>
        </div>
        <div className="menu-options">
          {options.map((option, index) => (
            <div
              key={option.id}
              className={`menu-option ${selectedOption === index ? 'selected' : ''} ${!option.enabled ? 'disabled' : ''}`}
            >
              {option.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
