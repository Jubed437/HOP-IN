export const swapRoute = <T>(origin: T, destination: T): [T, T] => [
  destination,
  origin,
];
