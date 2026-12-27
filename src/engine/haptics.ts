export function triggerHaptic(pattern: 'tap' | 'correct' | 'incorrect' | 'complete', enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }

  try {
    switch (pattern) {
      case 'tap':
        navigator.vibrate(10);
        break;
      case 'correct':
        navigator.vibrate([12, 35, 18]);
        break;
      case 'incorrect':
        navigator.vibrate(38);
        break;
      case 'complete':
        navigator.vibrate([14, 30, 14, 30, 26]);
        break;
    }
  } catch {
    // Ignore unsupported environments
  }
}
