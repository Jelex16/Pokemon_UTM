import { useState, useEffect, useCallback } from 'react';
import './NameSelection.css';

interface NameSelectionProps {
  onNameSelected: (name: string) => void;
}

export default function NameSelection({ onNameSelected }: NameSelectionProps) {
  const [playerName, setPlayerName] = useState('');
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setShowCursor((prev) => !prev);
    }, 500);
    return () => clearInterval(interval);
  }, []);

  const handleKeyPress = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Enter' && playerName.trim().length > 0) {
      onNameSelected(playerName.trim());
    } else if (e.key === 'Backspace') {
      setPlayerName((prev) => prev.slice(0, -1));
    } else if (e.key.length === 1 && /[a-zA-Z0-9]/.test(e.key) && playerName.length < 10) {
      setPlayerName((prev) => prev + e.key.toUpperCase());
    }
  }, [playerName, onNameSelected]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyPress);
    return () => {
      window.removeEventListener('keydown', handleKeyPress);
    };
  }, [handleKeyPress]);

  return (
    <div className="name-selection">
      <div className="name-container">
        <div className="name-prompt">
          <p className="prompt-text">¿Cuál es tu nombre?</p>
        </div>
        <div className="name-input-container">
          <div className="name-input">
            <span className="name-value">{playerName}</span>
            {showCursor && <span className="cursor">_</span>}
          </div>
        </div>
        {playerName.trim().length > 0 && (
          <div className="name-confirm">
            <p>Presiona ENTER para confirmar</p>
          </div>
        )}
      </div>
    </div>
  );
}
