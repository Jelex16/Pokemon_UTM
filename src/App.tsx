import { useState, useEffect } from 'react'
import PokemonIntro from './components/PokemonIntro'
import MainMenu from './components/MainMenu'
import NameSelection from './components/NameSelection'
import GameScene from './components/GameScene'
import CityMap from './components/CityMap'
import Pokedex from './components/Pokedex'
import type { GameScene as GameSceneType, GameData } from './types/GameState'
import './App.css'

function App() {
  const [currentScene, setCurrentScene] = useState<GameSceneType>('intro')
  const [gameData, setGameData] = useState<GameData>({
    playerName: '',
    hasStarted: false,
    hasPokedex: false
  })

  // Cargar datos guardados
  useEffect(() => {
    const savedData = localStorage.getItem('pokemonGameData')
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData)
        setGameData(parsed)
      } catch (e) {
        console.error('Error loading save data:', e)
      }
    }
  }, [])

  // Guardar datos
  const saveGameData = (data: GameData) => {
    setGameData(data)
    localStorage.setItem('pokemonGameData', JSON.stringify(data))
  }

  const handleIntroComplete = () => {
    setCurrentScene('mainMenu')
  }

  const handleNewGame = () => {
    setCurrentScene('nameSelection')
  }

  const handleContinue = () => {
    if (gameData.hasStarted) {
      setCurrentScene('pokedex')
    }
  }

  const handleNameSelected = (name: string) => {
    saveGameData({ ...gameData, playerName: name })
    setCurrentScene('gameStart')
  }

  const handleGameSceneComplete = () => {
    saveGameData({ ...gameData, hasStarted: true })
    setCurrentScene('pokedex')
  }

  const handleExitToCity = () => {
    saveGameData({ ...gameData, hasStarted: true })
    setCurrentScene('cityMap')
  }

  const handleOpenPokedex = (currentPos?: { x: number; y: number }) => {
    if (currentPos) {
      saveGameData({ ...gameData, cityPosition: currentPos })
    }
    setCurrentScene('pokedex')
  }

  const handlePokedexObtained = () => {
    saveGameData({ ...gameData, hasPokedex: true })
  }

  const renderScene = () => {
    switch (currentScene) {
      case 'intro':
        return <PokemonIntro onComplete={handleIntroComplete} />
      case 'mainMenu':
        return (
          <MainMenu
            onNewGame={handleNewGame}
            onContinue={handleContinue}
            hasSave={gameData.hasStarted}
          />
        )
      case 'nameSelection':
        return <NameSelection onNameSelected={handleNameSelected} />
      case 'gameStart':
        return (
          <GameScene
            playerName={gameData.playerName}
            onSceneComplete={handleGameSceneComplete}
            onExitToCity={handleExitToCity}
            onOpenPokedex={() => handleOpenPokedex()}
            hasPokedex={gameData.hasPokedex}
            onPokedexObtained={handlePokedexObtained}
          />
        )
      case 'cityMap':
        return (
          <CityMap
            playerName={gameData.playerName}
            hasPokedex={gameData.hasPokedex}
            onOpenPokedex={handleOpenPokedex}
            initialPosition={gameData.cityPosition}
          />
        )
      case 'pokedex':
        return <Pokedex onClose={() => setCurrentScene(gameData.hasPokedex ? 'cityMap' : 'gameStart')} />
      default:
        return <PokemonIntro onComplete={handleIntroComplete} />
    }
  }

  return <>{renderScene()}</>
}

export default App
