import { useState, useEffect } from 'react';
import './Pokedex.css';
import profesorSvg from '../assets/profesor.svg';

interface Pokemon {
  id: number;
  name: string;
  sprite: string;
  types: string[];
  height: number;
  weight: number;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
}

interface PokedexProps {
  onClose?: () => void;
}

export default function Pokedex({ onClose }: PokedexProps) {
  const [pokemonList, setPokemonList] = useState<Pokemon[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPokemon, setSelectedPokemon] = useState<Pokemon | null>(null);
  const [searchNumber, setSearchNumber] = useState('');
  const [isOpening, setIsOpening] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    fetchPokemon();
    setIsOpening(true);
    setTimeout(() => setIsOpening(false), 600);
  }, []);

  const fetchPokemon = async () => {
    try {
      setLoading(true);
      const pokemonData: Pokemon[] = [];
      
      // Obtener los primeros 151 Pokémon (Generación 1)
      for (let i = 1; i <= 151; i++) {
        const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${i}`);
        const data = await response.json();
        
        pokemonData.push({
          id: data.id,
          name: data.name,
          sprite: data.sprites.front_default,
          types: data.types.map((type: any) => type.type.name),
          height: data.height,
          weight: data.weight,
          hp: data.stats[0].base_stat,
          attack: data.stats[1].base_stat,
          defense: data.stats[2].base_stat,
          speed: data.stats[5].base_stat
        });
      }
      
      setPokemonList(pokemonData);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching Pokémon:', error);
      setLoading(false);
    }
  };

  const handleNumberInput = (num: string) => {
    if (searchNumber.length < 3) {
      setSearchNumber(searchNumber + num);
    }
  };

  const handleSearch = () => {
    const num = parseInt(searchNumber);
    if (num >= 1 && num <= 151) {
      const pokemon = pokemonList.find(p => p.id === num);
      if (pokemon) {
        setSelectedPokemon(pokemon);
        setSearchNumber('');
      }
    }
  };

  const handleClear = () => {
    setSearchNumber('');
    setSelectedPokemon(null);
  };

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      if (onClose) {
        onClose();
      }
    }, 600);
  };

  const currentPokemon = selectedPokemon || (searchNumber ? pokemonList.find(p => p.id === parseInt(searchNumber)) : null);

  const getTypeColor = (type: string) => {
    const typeColors: { [key: string]: string } = {
      normal: '#A8A878',
      fire: '#F08030',
      water: '#6890F0',
      electric: '#F8D030',
      grass: '#78C850',
      ice: '#98D8D8',
      fighting: '#C03028',
      poison: '#A040A0',
      ground: '#E0C068',
      flying: '#A890F0',
      psychic: '#F85888',
      bug: '#A8B820',
      rock: '#B8A038',
      ghost: '#705898',
      dragon: '#7038F8',
      dark: '#705848',
      steel: '#B8B8D0',
      fairy: '#EE99AC'
    };
    return typeColors[type] || '#68A090';
  };

  const getTypeImage = (type: string): string => {
    const typeMap: { [key: string]: string } = {
      normal: 'Tipo_normal',
      fire: 'Tipo_fuego',
      water: 'Tipo_agua',
      electric: 'Tipo_electrico',
      grass: 'Tipo_planta',
      ice: 'Tipo_hielo',
      fighting: 'Tipo_lucha',
      poison: 'Tipo_veneno',
      ground: 'Tipo_tierra',
      flying: 'Tipo_volador',
      psychic: 'Tipo_psiquico',
      bug: 'Tipo_bicho',
      rock: 'Tipo_roca',
      ghost: 'Tipo_fantasma',
      dragon: 'Tipo_dragon',
      dark: 'Tipo_siniestro',
      steel: 'Tipo_acero',
      fairy: 'Tipo_hada'
    };
    const typeName = typeMap[type] || 'Tipo_desconocido';
    // Usar import.meta.url para rutas dinámicas en Vite
    try {
      return new URL(`../assets/tipos/${typeName}.png`, import.meta.url).href;
    } catch {
      // Fallback si falla la importación dinámica
      return `/src/assets/tipos/${typeName}.png`;
    }
  };

  return (
    <div className={`pokedex-wrapper ${isClosing ? 'closing' : ''}`}>
      <div className={`pokedex-device ${isOpening ? 'opening' : isClosing ? 'closing' : 'open'}`}>
        {/* Botón de cerrar */}
        <button className="close-pokedex" onClick={handleClose}>✕</button>

        {/* Panel Izquierdo */}
        <div className="pokedex-panel left-panel">
          {/* Bordes redondeados */}
          <div className="round-bordure round-bordure-left"></div>
          <div className="round-bordure round-bordure-left-2"></div>

          {/* Parte Superior */}
          <div className="panel-top">
            <div className="big-blue-light-background">
              <div className="big-blue-light"></div>
              <div className="big-blue-light-glint"></div>
            </div>
            <div className="status-lights">
              <div className="light red"></div>
              <div className="light yellow"></div>
              <div className="light green"></div>
            </div>
          </div>

          {/* Pantalla */}
          <div className="screen-container">
            <div className="screen-dots">
              <div className="dot"></div>
              <div className="dot"></div>
            </div>
            <div className="main-screen">
              {loading ? (
                <div className="loading-screen">Cargando...</div>
              ) : currentPokemon ? (
                <div className="pokemon-screen">
                  <div className="pokemon-logo">POKéMON</div>
                  <img 
                    src={currentPokemon.sprite} 
                    alt={currentPokemon.name}
                    className="pokemon-image"
                  />
                </div>
              ) : (
                <div className="default-screen">
                  <div className="pokemon-logo">POKéMON</div>
                  <img 
                    src={profesorSvg} 
                    alt="Profesor Oak"
                    className="professor-image"
                  />
                </div>
              )}
            </div>
            <div className="screen-controls">
              <div className="dot"></div>
              <div className="menu-icon">☰</div>
            </div>
          </div>

          {/* Controles Inferiores */}
          <div className="panel-controls">
            <div className="control-bars">
              <div className="bar red"></div>
              <div className="bar blue"></div>
            </div>
            <div className="control-group">
              <button className="gray-button"></button>
              <div className="info-display">
                <div className="info-line">
                  <span>Altura:</span>
                  <span>{currentPokemon ? `${(currentPokemon.height / 10).toFixed(1)} m` : '---'}</span>
                </div>
                <div className="info-line">
                  <span>Peso:</span>
                  <span>{currentPokemon ? `${(currentPokemon.weight / 10).toFixed(1)} kg` : '---'}</span>
                </div>
              </div>
              <div className="d-pad">
                <div className="d-pad-up">▲</div>
                <div className="d-pad-middle">
                  <div className="d-pad-left">◄</div>
                  <div className="d-pad-center"></div>
                  <div className="d-pad-right">►</div>
                </div>
                <div className="d-pad-down">▼</div>
              </div>
            </div>
          </div>
        </div>

        {/* Bisagra */}
        <div className="pokedex-hinge">
          <div className="hinge hinge1"></div>
          <div className="hinge hinge2"></div>
          <div className="hinge hinge3"></div>
        </div>

        {/* Panel Derecho */}
        <div className="pokedex-panel right-panel">
          {/* Bordes redondeados */}
          <div className="round-bordure round-bordure-right"></div>

          {/* Display Superior */}
          <div className="stats-display">
            <div className="stat-row">
              <span>Número:</span>
              <span>{currentPokemon ? `#${String(currentPokemon.id).padStart(3, '0')}` : '---'}</span>
            </div>
            <div className="stat-row">
              <span>Nombre:</span>
              <span>{currentPokemon ? currentPokemon.name.toUpperCase() : '---'}</span>
            </div>
            <div className="stat-row stat-left">
              <span>Hp:</span>
              <span>{currentPokemon ? currentPokemon.hp : '---'}</span>
            </div>
            <div className="stat-row stat-right">
              <span>Ataque:</span>
              <span>{currentPokemon ? currentPokemon.attack : '---'}</span>
            </div>
            <div className="stat-row stat-left">
              <span>Defensa:</span>
              <span>{currentPokemon ? currentPokemon.defense : '---'}</span>
            </div>
            <div className="stat-row stat-right">
              <span>Velocidad:</span>
              <span>{currentPokemon ? currentPokemon.speed : '---'}</span>
            </div>
          </div>

          {/* Teclado Numérico */}
          <div className="number-pad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(num => (
              <button
                key={num}
                className="number-button"
                onClick={() => handleNumberInput(num.toString())}
              >
                {num}
              </button>
            ))}
          </div>

          {/* Controles Inferiores */}
          <div className="panel-bottom">
            <div className="bottom-bars">
              <div className="bar black"></div>
              <div className="bar black"></div>
            </div>
            <div className="action-buttons">
              <button className="action-button buscar" onClick={handleSearch}>
                Buscar
              </button>
              <button className="action-button agregar" onClick={handleClear}>
                Agregar
              </button>
              <div className="yellow-light"></div>
            </div>
            {/* Slots para tipos */}
            <div className="type-slots">
              <div 
                className="type-slot"
                style={{ 
                  backgroundColor: currentPokemon && currentPokemon.types[0] 
                    ? getTypeColor(currentPokemon.types[0]) 
                    : '#808080' 
                }}
              >
                {currentPokemon && currentPokemon.types[0] ? (
                  <img 
                    src={getTypeImage(currentPokemon.types[0])} 
                    alt={currentPokemon.types[0]}
                    className="type-image"
                  />
                ) : null}
              </div>
              <div 
                className="type-slot"
                style={{ 
                  backgroundColor: currentPokemon && currentPokemon.types[1] 
                    ? getTypeColor(currentPokemon.types[1]) 
                    : '#808080' 
                }}
              >
                {currentPokemon && currentPokemon.types[1] ? (
                  <img 
                    src={getTypeImage(currentPokemon.types[1])} 
                    alt={currentPokemon.types[1]}
                    className="type-image"
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
