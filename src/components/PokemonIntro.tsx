import { useState, useEffect, useCallback } from 'react';
import './PokemonIntro.css';

interface PokemonIntroProps {
  onComplete: () => void;
}

export default function PokemonIntro({ onComplete }: PokemonIntroProps) {
  const [stage, setStage] = useState<'logo' | 'title' | 'complete'>('logo');
  const [showPressStart, setShowPressStart] = useState(false);

  useEffect(() => {
    // Animación del logo
    const logoTimer = setTimeout(() => {
      setStage('title');
    }, 2000);

    // Mostrar "Presiona START" después del título
    const titleTimer = setTimeout(() => {
      setShowPressStart(true);
    }, 4000);

    return () => {
      clearTimeout(logoTimer);
      clearTimeout(titleTimer);
    };
  }, []);

  const handleKeyPress = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (stage === 'title' && showPressStart) {
        setStage('complete');
        setTimeout(() => {
          onComplete();
        }, 500);
      }
    }
  }, [stage, showPressStart, onComplete]);

  useEffect(() => {
    if (showPressStart) {
      window.addEventListener('keydown', handleKeyPress);
      return () => {
        window.removeEventListener('keydown', handleKeyPress);
      };
    }
  }, [showPressStart, handleKeyPress]);

  return (
    <div className="pokemon-intro" tabIndex={0}>
      <div className="intro-container">
        {stage === 'logo' && (
          <div className="logo-screen">
            <div className="game-freak-logo">GAME FREAK</div>
          </div>
        )}

        {stage === 'title' && (
          <div className="title-screen">
            <div className="pokemon-logo">
              <div className="pokemon-text">POKéMON</div>
            </div>
            {showPressStart && (
              <div className="press-start">
                <span className="blink">Presiona ENTER para continuar</span>
              </div>
            )}
          </div>
        )}

        {stage === 'complete' && (
          <div className="fade-out"></div>
        )}
      </div>
    </div>
  );
}
