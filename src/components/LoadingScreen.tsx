import React from 'react';
import { CinematicIntro } from './CinematicIntro';

interface LoadingScreenProps {
  onEnterGame: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onEnterGame }) => {
  return <CinematicIntro onEnterGame={onEnterGame} />;
};
