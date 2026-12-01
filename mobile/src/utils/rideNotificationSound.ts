import { createAudioPlayer } from 'expo-audio';

const player = createAudioPlayer(require('../assets/ride-confirmed.wav'));
let hasPlayed = false;

export const playRideNotificationSound = async (): Promise<void> => {
  if (hasPlayed) await player.seekTo(0);
  player.play();
  hasPlayed = true;
};
