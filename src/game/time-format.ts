/** The game, rankings, share text and cards all use elapsed seconds to two decimals. */
export function formatTime(milliseconds: number): string {
  return (milliseconds / 1000).toFixed(2).padStart(5, "0");
}
